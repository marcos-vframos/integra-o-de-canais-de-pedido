-- Versioned daily schedules. Existing snapshots and started shifts are immutable.
alter table app_private.owner_shift_config add column revision integer not null default 0;
create table app_private.owner_shift_periods(
 tenant_id uuid not null references public.tenants(id),
 effective_day date not null,
 start_time time not null,
 end_time time not null,
 updated_by uuid not null,
 updated_at timestamptz not null default now(),
 primary key(tenant_id,effective_day),
 check(start_time<>end_time),
 check(extract(second from start_time)=0 and extract(second from end_time)=0)
);
alter table app_private.owner_shift_periods enable row level security;
revoke all on app_private.owner_shift_periods from public,anon,authenticated;
create or replace function app_private.shift_period_bounds(p_tenant uuid,p_day date)
returns table(beginning timestamptz,finish timestamptz,start_time time,end_time time)
language sql stable security invoker set search_path='' as $$
 with p as (select coalesce(v.start_time,time '17:00') as s,coalesce(v.end_time,time '03:00') as e from (select 1) seed left join lateral (select start_time,end_time from app_private.owner_shift_periods where tenant_id=p_tenant and effective_day<=p_day order by effective_day desc limit 1)v on true)
 select (p_day+s) at time zone 'America/Sao_Paulo',((p_day+case when e<s then 1 else 0 end)+e) at time zone 'America/Sao_Paulo',s,e from p;
$$;
revoke all on function app_private.shift_period_bounds(uuid,date) from public,anon,authenticated;
create or replace function app_private.current_shift_day(p_tenant uuid,p_now timestamptz default now())
returns date language plpgsql stable security invoker set search_path='' as $$
declare d date:=(p_now at time zone 'America/Sao_Paulo')::date; b record;
begin
 select * into b from app_private.shift_period_bounds(p_tenant,d-1);
 if p_now>=b.beginning and p_now<b.finish then return d-1; end if;
 select * into b from app_private.shift_period_bounds(p_tenant,d);
 return d+case when p_now>=b.finish then 1 else 0 end;
end $$;
revoke all on function app_private.current_shift_day(uuid,timestamptz) from public,anon,authenticated;
create or replace function app_private.owner_shift_period(p_tenant uuid,p_action text,p_start text,p_end text,p_expected integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare current_day date; effective date; prior record; current_bounds record; s time; e time; rev integer; starts timestamptz;
begin
 if auth.uid() is null or not app_private.is_control_owner(p_tenant) then raise exception 'Acesso exclusivo do proprietário com PIN desbloqueado.' using errcode='42501';end if;
 if p_action not in ('read','save') or p_action is null then raise exception 'Ação inválida.' using errcode='22023';end if;
 if p_action='save' then
  if p_start is null or p_end is null or p_start!~'^([01][0-9]|2[0-3]):[0-5][0-9]$' or p_end!~'^([01][0-9]|2[0-3]):[0-5][0-9]$' or p_start=p_end then raise exception 'Informe horários válidos e diferentes para início e fim.' using errcode='22023';end if;
  s:=p_start::time;e:=p_end::time;
  perform pg_advisory_xact_lock(hashtextextended('owner-period:'||p_tenant::text,0));
  select revision into rev from app_private.owner_shift_config where tenant_id=p_tenant for update;
  if p_expected is null or coalesce(rev,0)<>p_expected then raise exception 'O período foi alterado em outra aba. Consulte novamente antes de salvar.' using errcode='40001';end if;
  current_day:=app_private.current_shift_day(p_tenant);
  select * into current_bounds from app_private.shift_period_bounds(p_tenant,current_day);
  effective:=current_day+case when now()<current_bounds.beginning then 0 else 1 end;
  starts:=(effective+s) at time zone 'America/Sao_Paulo';
  if starts<=now() then raise exception 'Escolha um início futuro para o próximo turno.' using errcode='22023';end if;
  select * into prior from app_private.shift_period_bounds(p_tenant,effective-1);
  if starts<prior.finish then raise exception 'O novo período se sobrepõe ao turno anterior.' using errcode='22023';end if;
  insert into app_private.owner_shift_config(tenant_id,starts_on,revision) values(p_tenant,effective,1)
  on conflict(tenant_id) do update set revision=owner_shift_config.revision+1;
  insert into app_private.owner_shift_periods(tenant_id,effective_day,start_time,end_time,updated_by) values(p_tenant,effective,s,e,auth.uid())
  on conflict(tenant_id,effective_day) do update set start_time=excluded.start_time,end_time=excluded.end_time,updated_by=excluded.updated_by,updated_at=now();
 end if;
 return jsonb_build_object('revision',coalesce((select revision from app_private.owner_shift_config where tenant_id=p_tenant),0),'periods',coalesce((select jsonb_agg(jsonb_build_object('day',effective_day,'startTime',to_char(start_time,'HH24:MI'),'endTime',to_char(end_time,'HH24:MI')) order by effective_day) from app_private.owner_shift_periods where tenant_id=p_tenant),'[]'::jsonb));
end $$;
revoke all on function app_private.owner_shift_period(uuid,text,text,text,integer) from public,anon;
grant execute on function app_private.owner_shift_period(uuid,text,text,text,integer) to authenticated;
create or replace function public.owner_shift_period(p_tenant uuid,p_action text default 'read',p_start text default null,p_end text default null,p_expected integer default 0)
returns jsonb language sql security invoker set search_path='' as $$ select app_private.owner_shift_period(p_tenant,p_action,p_start,p_end,p_expected); $$;
revoke all on function public.owner_shift_period(uuid,text,text,text,integer) from public,anon;
grant execute on function public.owner_shift_period(uuid,text,text,text,integer) to authenticated;

-- Keep the budget editable only for the day selected by the actual schedule.
do $migration$
declare definition text;
begin
 definition:=pg_get_functiondef('app_private.owner_shift_budget(uuid,date,text,jsonb,integer)'::regprocedure);
 if strpos(definition,'v_day:=v_now::date-case when v_now::time<time ''03:00'' then 1 else 0 end;')=0 then raise exception 'Unexpected budget function definition';end if;
 definition:=replace(definition,'v_day:=v_now::date-case when v_now::time<time ''03:00'' then 1 else 0 end;','v_day:=app_private.current_shift_day(p_tenant);');
 execute definition;
end $migration$;

-- Snapshot the effective schedule with the budget and order metrics.
create or replace function app_private.archive_owner_shifts() returns integer
language plpgsql security invoker set search_path='' as $$
declare v_count integer;
begin
 insert into public.owner_shift_archives(tenant_id,day,mode,payload)
 select c.tenant_id,d.day::date,
  case when now()<=bounds.finish+interval '2 minutes' then 'automatic' else 'reconstructed' end,
  jsonb_build_object('version',3,'period',jsonb_build_object('startTime',to_char(bounds.start_time,'HH24:MI'),'endTime',to_char(bounds.end_time,'HH24:MI')),'budget',(select jsonb_build_object('day',b.day,'data',b.data,'revision',b.revision,'updated_at',b.updated_at) from app_private.owner_shift_budgets b where b.tenant_id=c.tenant_id and b.day=d.day::date),'orders',coalesce((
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
 cross join lateral generate_series(c.starts_on::timestamp,((now() at time zone 'America/Sao_Paulo')::date)::timestamp,interval '1 day') d(day)
 cross join lateral app_private.shift_period_bounds(c.tenant_id,d.day::date) bounds
 where c.enabled and lower(t.status)='active' and bounds.finish<=now()
 and not exists(select 1 from public.owner_shift_archives a where a.tenant_id=c.tenant_id and a.day=d.day::date)
 on conflict(tenant_id,day) do nothing;
 get diagnostics v_count=row_count;
 return v_count;
end $$;
