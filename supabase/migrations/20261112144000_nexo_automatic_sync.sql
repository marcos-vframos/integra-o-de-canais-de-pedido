create table public.nexo_sync_config (
 tenant_id uuid primary key references public.tenants(id),
 token_secret uuid,
 bootstrap boolean not null default true,
 remote_connection_id text not null,
 enabled boolean not null default false,
 checkpoint bigint not null default 0,
 last_reconciliation jsonb,
 last_error text
);
create table public.nexo_sync_outbox (
 id bigint generated always as identity primary key,
 tenant_id uuid not null references public.tenants(id),
 order_id uuid not null,
 snapshot jsonb not null,
 created_at timestamptz not null default now()
);
create index nexo_sync_outbox_tenant_cursor on public.nexo_sync_outbox(tenant_id,id);
alter table public.nexo_sync_config enable row level security;
alter table public.nexo_sync_outbox enable row level security;
revoke all on public.nexo_sync_config,public.nexo_sync_outbox from public,anon,authenticated;
grant select,insert,update on public.nexo_sync_config,public.nexo_sync_outbox to service_role;
grant usage,select on sequence public.nexo_sync_outbox_id_seq to service_role;

create function app_private.nexo_capture_order() returns trigger language plpgsql security definer set search_path='' as $$
declare row_data public.orders;
begin
 row_data:=case when tg_op='DELETE' then old else new end;
 if exists(select 1 from public.nexo_sync_config where tenant_id=row_data.tenant_id and enabled) then
  insert into public.nexo_sync_outbox(tenant_id,order_id,snapshot)
  values(row_data.tenant_id,row_data.id,jsonb_build_object(
   'id',row_data.id,'items',row_data.items,'subtotal',row_data.subtotal,
   'discount',row_data.discount,'delivery_fee',row_data.delivery_fee,'total',row_data.total,
   'status',case when tg_op='DELETE' then 'cancelado' else row_data.status end,
   'origin',row_data.origin,'delivery_type',row_data.delivery_type,
   'created_at',row_data.created_at,'updated_at',clock_timestamp(),
   'integration_test',coalesce((row_data.payment_details->>'integrationTest')::boolean,false)
  ));
 end if;
 return case when tg_op='DELETE' then old else new end;
end $$;
revoke all on function app_private.nexo_capture_order() from public,anon,authenticated;
create trigger nexo_capture_order after insert or update or delete on public.orders
for each row execute function app_private.nexo_capture_order();

create function public.nexo_worker_context(p_secret text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare expected text;
begin
 if coalesce(auth.jwt()->>'role','')<>'service_role' then raise exception 'Forbidden'; end if;
 select decrypted_secret into expected from vault.decrypted_secrets where name='nexo_worker_key';
 if expected is null or p_secret is distinct from expected then raise exception 'Forbidden'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('tenant_id',c.tenant_id,'checkpoint',c.checkpoint,
  'token',s.decrypted_secret,'bootstrap',c.bootstrap,'connection_id',c.remote_connection_id)) from public.nexo_sync_config c left join vault.decrypted_secrets s on s.id=c.token_secret
  where c.enabled),'[]'::jsonb);
end $$;
revoke all on function public.nexo_worker_context(text) from public,anon,authenticated;
grant execute on function public.nexo_worker_context(text) to service_role;

create function public.nexo_disconnect_sync(p_tenant uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if coalesce(auth.jwt()->>'role','')<>'service_role' then raise exception 'Forbidden'; end if;
 delete from vault.secrets where id in(select token_secret from public.nexo_sync_config where tenant_id=p_tenant);
 update public.nexo_sync_config set enabled=false,bootstrap=false,token_secret=null where tenant_id=p_tenant;
end $$;
revoke all on function public.nexo_disconnect_sync(uuid) from public,anon,authenticated;
grant execute on function public.nexo_disconnect_sync(uuid) to service_role;
create function public.nexo_source_totals(p_tenant uuid,p_checkpoint bigint) returns jsonb
language sql security invoker set search_path='' as $$
with latest as (
 select distinct on(order_id) snapshot from public.nexo_sync_outbox
 where tenant_id=p_tenant and id<=p_checkpoint order by order_id,id desc
), sale as (
 select snapshot,not coalesce((snapshot->>'integration_test')::boolean,false)
 and coalesce(snapshot->>'status','') !~* '(cancel|recus|rejeit)' as include from latest
)
select jsonb_build_object('orders',count(*),
 'gross_cents',coalesce(sum(round((snapshot->>'subtotal')::numeric*100)) filter(where include),0),
 'net_cents',coalesce(sum(round(((snapshot->>'subtotal')::numeric-(snapshot->>'discount')::numeric)*100)) filter(where include),0),
 'units',coalesce(sum((select sum((i->>'qty')::int) from jsonb_array_elements(snapshot->'items') i)) filter(where include),0))
from sale;
$$;
revoke all on function public.nexo_source_totals(uuid,bigint) from public,anon,authenticated;
grant execute on function public.nexo_source_totals(uuid,bigint) to service_role;
