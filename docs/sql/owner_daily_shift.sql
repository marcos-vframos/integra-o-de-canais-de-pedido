-- Additive change. No orders, credentials or financial closings are modified.
create table if not exists app_private.owner_shift_config (
 tenant_id uuid primary key references public.tenants(id),
 starts_on date not null,
 enabled boolean not null default true
);
alter table app_private.owner_shift_config enable row level security;
revoke all on app_private.owner_shift_config from public,anon,authenticated;

create table if not exists public.owner_shift_archives (
 tenant_id uuid not null references public.tenants(id),
 day date not null,
 captured_at timestamptz not null default now(),
 mode text not null check(mode in ('automatic','reconstructed')),
 payload jsonb not null,
 primary key(tenant_id,day)
);
alter table public.owner_shift_archives enable row level security;
revoke all on public.owner_shift_archives from public,anon,authenticated;
grant select on public.owner_shift_archives to authenticated;
create policy owner_shift_read on public.owner_shift_archives for select to authenticated
 using (app_private.is_control_owner(tenant_id));

-- Invoker: cron runs as postgres. No definer bypass or browser writes.
create or replace function app_private.archive_owner_shifts() returns integer
language plpgsql security invoker set search_path='' as $$
declare v_count integer;
begin
 insert into public.owner_shift_archives(tenant_id,day,mode,payload)
 select c.tenant_id,d.day::date,
  case when now()<=bounds.finish+interval '2 minutes' then 'automatic' else 'reconstructed' end,
  jsonb_build_object('version',1,'orders',coalesce((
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
revoke all on function app_private.archive_owner_shifts() from public,anon,authenticated;

create or replace function public.owner_shift_history(p_tenant uuid,p_limit integer default 15)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null or not app_private.is_control_owner(p_tenant) then
  raise exception 'Acesso exclusivo do proprietário com PIN desbloqueado.' using errcode='42501';
 end if;
 return coalesce((select jsonb_agg(to_jsonb(a) order by a.day desc) from (
  select day,captured_at,mode,payload from public.owner_shift_archives where tenant_id=p_tenant order by day desc limit greatest(1,least(coalesce(p_limit,15),120))
 )a),'[]'::jsonb);
end $$;
revoke all on function public.owner_shift_history(uuid,integer) from public,anon;
grant execute on function public.owner_shift_history(uuid,integer) to authenticated;

-- Checks every minute; closes only windows whose 03:00 boundary has passed.
-- Missing jobs are caught up idempotently, with late reconstructions labeled.
select cron.schedule('owner-shift-archive-v1','* * * * *','select app_private.archive_owner_shifts()');
