create table app_private.owner_shift_budgets (
 tenant_id uuid not null references public.tenants(id),
 day date not null,
 data jsonb not null,
 revision integer not null default 1 check(revision>0),
 updated_by uuid not null,
 updated_at timestamptz not null default now(),
 primary key(tenant_id,day)
);
alter table app_private.owner_shift_budgets enable row level security;
revoke all on app_private.owner_shift_budgets from public,anon,authenticated;

create or replace function app_private.valid_shift_budget(p_data jsonb) returns boolean
language plpgsql immutable security invoker set search_path='' as $$
declare v jsonb; k text; s jsonb; n numeric;
begin
 if p_data is null or jsonb_typeof(p_data) is distinct from 'object' then return false; end if;
 if (p_data-array['roles','supplies','expectedProfit'])<>'{}'::jsonb or not(p_data?'expectedProfit') then return false; end if;
 if jsonb_typeof(p_data->'roles') is distinct from 'object' or ((p_data->'roles')-array['chapeiro','atendente','motoboy','cozinha'])<>'{}'::jsonb then return false; end if;
 foreach k in array array['chapeiro','atendente','motoboy','cozinha','expectedProfit'] loop
  if k='expectedProfit' then v:=p_data->k; else v:=p_data->'roles'->k; end if;
  if v is null then return false; end if;
  if v<>'null'::jsonb then
   if jsonb_typeof(v)<>'number' then return false; end if;
   n:=v::text::numeric;if n<0 or n>1000000000 or n*100<>trunc(n*100) then return false; end if;
  end if;
 end loop;
 if jsonb_typeof(p_data->'supplies') is distinct from 'array' then return false; end if;
 if jsonb_array_length(p_data->'supplies')<5 or jsonb_array_length(p_data->'supplies')>20 then return false; end if;
 for s in select value from jsonb_array_elements(p_data->'supplies') loop
  if jsonb_typeof(s) is distinct from 'object' or (s-array['name','amount'])<>'{}'::jsonb then return false; end if;
  if jsonb_typeof(s->'name') is distinct from 'string' or length(s->>'name')>80 or not(s?'amount') then return false; end if;
  v:=s->'amount';if v<>'null'::jsonb then
   if jsonb_typeof(v)<>'number' then return false; end if;
   n:=v::text::numeric;if n<0 or n>1000000000 or n*100<>trunc(n*100) then return false; end if;
  end if;
 end loop;
 return true;
end $$;
revoke all on function app_private.valid_shift_budget(jsonb) from public,anon,authenticated;
alter table app_private.owner_shift_budgets add constraint owner_shift_budget_valid check(app_private.valid_shift_budget(data));

-- Private write API: explicit owner/PIN authorization; no direct browser writes.
create or replace function app_private.owner_shift_budget(p_tenant uuid,p_day date,p_action text,p_data jsonb,p_expected integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r app_private.owner_shift_budgets; v_now timestamp:=(now() at time zone 'America/Sao_Paulo'); v_day date;
begin
 if auth.uid() is null or not app_private.is_control_owner(p_tenant) then
  raise exception 'Acesso exclusivo do proprietário com PIN desbloqueado.' using errcode='42501';
 end if;
 if p_day is null or p_action not in ('read','save') or p_action is null then raise exception 'Ação ou turno inválido.' using errcode='22023'; end if;
 if p_action='save' then
  v_day:=v_now::date-case when v_now::time<time '03:00' then 1 else 0 end;
  if p_day<>v_day then raise exception 'Edite somente o planejamento do turno atual. O histórico encerrado é preservado.' using errcode='22023'; end if;
  if p_expected is null or p_expected<0 or not app_private.valid_shift_budget(p_data) then raise exception 'Planejamento inválido: confira valores, casas decimais e espaços de insumos.' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_tenant::text||':'||p_day::text,0));
  select * into r from app_private.owner_shift_budgets where tenant_id=p_tenant and day=p_day for update;
  if coalesce(r.revision,0)<>p_expected then raise exception 'O planejamento foi alterado em outra aba. Recarregue os valores antes de salvar.' using errcode='40001'; end if;
  insert into app_private.owner_shift_budgets(tenant_id,day,data,updated_by)
   values(p_tenant,p_day,p_data,auth.uid())
   on conflict(tenant_id,day) do update set data=excluded.data,revision=owner_shift_budgets.revision+1,updated_by=excluded.updated_by,updated_at=now()
   returning * into r;
 else
  select * into r from app_private.owner_shift_budgets where tenant_id=p_tenant and day=p_day;
 end if;
 if r.tenant_id is null then return null; end if;
 return jsonb_build_object('day',r.day,'data',r.data,'revision',r.revision,'updated_at',r.updated_at);
end $$;
revoke all on function app_private.owner_shift_budget(uuid,date,text,jsonb,integer) from public,anon;
grant execute on function app_private.owner_shift_budget(uuid,date,text,jsonb,integer) to authenticated;
create or replace function public.owner_shift_budget(p_tenant uuid,p_day date,p_action text default 'read',p_data jsonb default null,p_expected integer default 0)
returns jsonb language sql security invoker set search_path='' as $$
 select app_private.owner_shift_budget(p_tenant,p_day,p_action,p_data,p_expected);
$$;
revoke all on function public.owner_shift_budget(uuid,date,text,jsonb,integer) from public,anon;
grant execute on function public.owner_shift_budget(uuid,date,text,jsonb,integer) to authenticated;

-- Freeze the daily budget alongside the order snapshot at 03:00.
create or replace function app_private.archive_owner_shifts() returns integer
language plpgsql security invoker set search_path='' as $$
declare v_count integer;
begin
 insert into public.owner_shift_archives(tenant_id,day,mode,payload)
 select c.tenant_id,d.day::date,
  case when now()<=bounds.finish+interval '2 minutes' then 'automatic' else 'reconstructed' end,
  jsonb_build_object('version',2,'budget',(select jsonb_build_object('day',b.day,'data',b.data,'revision',b.revision,'updated_at',b.updated_at) from app_private.owner_shift_budgets b where b.tenant_id=c.tenant_id and b.day=d.day::date),'orders',coalesce((
   select jsonb_agg(jsonb_build_object(
    'id',o.id,'created',o.created_at,'status',o.status,'origin',o.origin,
    'total',o.total,'discount',o.discount,'deliveryFee',o.delivery_fee,'deliveryType',o.delivery_type,
    'paymentDetails',jsonb_build_object('integrationTest',o.payment_details->'integrationTest','analytics_economics',o.payment_details->'analytics_economics'),
    'items',coalesce((select jsonb_agg(jsonb_build_object('name','Item','qty',i->'qty','price',i->'price','analytics_cost',i->'analytics_cost')) from jsonb_array_elements(o.items) i),'[]'::jsonb)
   ) order by o.created_at,o.id)
   from public.orders o where o.tenant_id=c.tenant_id and o.created_at>=bounds.beginning and o.created_at<bounds.finish
  ),'[]'::jsonb))
 from app_private.owner_shift_config c
 join public.tenants t on t.id=c.tenant_id
 cross join lateral generate_series(c.starts_on::timestamp,((now() at time zone 'America/Sao_Paulo')::date-1)::timestamp,interval '1 day') d(day)
 cross join lateral (select (d.day+interval '17 hours') at time zone 'America/Sao_Paulo' as beginning,(d.day+interval '1 day 3 hours') at time zone 'America/Sao_Paulo' as finish) bounds
 where c.enabled and lower(t.status)='active' and bounds.finish<=now()
 and not exists(select 1 from public.owner_shift_archives a where a.tenant_id=c.tenant_id and a.day=d.day::date)
 on conflict(tenant_id,day) do nothing;
 get diagnostics v_count=row_count;
 return v_count;
end $$;
