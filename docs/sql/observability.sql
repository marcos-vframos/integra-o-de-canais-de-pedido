begin;
create table if not exists app_private.operation_metrics (
 id uuid primary key default gen_random_uuid(), tenant_id uuid not null, operator_id uuid not null,
 created_at timestamptz not null default now(), operation text not null check(operation in ('checkout','delivery')),
 outcome text not null check(outcome in ('success','failure')), duration_ms integer not null check(duration_ms between 0 and 120000),
 http_status integer not null check(http_status between 0 and 599), test_mode boolean not null
);
alter table app_private.operation_metrics enable row level security;
create index if not exists operation_metrics_tenant_time on app_private.operation_metrics(tenant_id,created_at);
create index if not exists operation_metrics_operator_time on app_private.operation_metrics(operator_id,created_at);
create or replace function app_private.record_operation_metric(p_tenant uuid,p_operation text,p_outcome text,p_duration integer,p_status integer,p_test boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not app_private.is_tenant_staff(p_tenant) then raise exception 'Acesso não autorizado' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,42));
 if (select count(*) from app_private.operation_metrics where operator_id=auth.uid() and created_at>now()-interval '1 hour')>=300 then return; end if;
 insert into app_private.operation_metrics(tenant_id,operator_id,operation,outcome,duration_ms,http_status,test_mode)
 values(p_tenant,auth.uid(),p_operation,p_outcome,p_duration,p_status,p_test or coalesce((public.store_pilot_status(p_tenant)->>'integrationTest')::boolean,true));
end $$;
revoke all on function app_private.record_operation_metric(uuid,text,text,integer,integer,boolean) from public;
grant execute on function app_private.record_operation_metric(uuid,text,text,integer,integer,boolean) to authenticated;
create or replace function public.record_operation_metric(p_tenant uuid,p_operation text,p_outcome text,p_duration integer,p_status integer,p_test boolean)
returns void language sql security invoker set search_path='' as $$ select app_private.record_operation_metric(p_tenant,p_operation,p_outcome,p_duration,p_status,p_test or coalesce((public.store_pilot_status(p_tenant)->>'integrationTest')::boolean,true)); $$;
revoke all on function public.record_operation_metric(uuid,text,text,integer,integer,boolean) from public,anon;
grant execute on function public.record_operation_metric(uuid,text,text,integer,integer,boolean) to authenticated;
create or replace function app_private.owner_operation_health(p_tenant uuid,p_days integer default 7,p_mode text default 'real')
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not app_private.is_control_owner(p_tenant) then raise exception 'Acesso exclusivo do proprietário' using errcode='42501'; end if;
 if p_days not in(1,7,30) or p_mode not in('real','test') then raise exception 'Filtro inválido'; end if;
 select jsonb_build_object('updatedAt',now(),'firstEvent',(select min(created_at) from app_private.operation_metrics where tenant_id=p_tenant),
 'series',coalesce((select jsonb_agg(to_jsonb(s)) from (
 select (created_at at time zone 'America/Sao_Paulo')::date as day,operation,count(*) as attempts,
 count(*) filter(where outcome='failure') as failures,round(avg(duration_ms)) as latency,
 percentile_disc(0.95) within group(order by duration_ms) as p95
 from app_private.operation_metrics where tenant_id=p_tenant and created_at>=now()-make_interval(days=>p_days) and test_mode=(p_mode='test')
 group by 1,2 order by 1,2) s),'[]'::jsonb)) into result;
 return result;
end $$;
revoke all on function app_private.owner_operation_health(uuid,integer,text) from public;
grant execute on function app_private.owner_operation_health(uuid,integer,text) to authenticated;
create or replace function public.owner_operation_health(p_tenant uuid,p_days integer default 7,p_mode text default 'real')
returns jsonb language sql security invoker set search_path='' as $$ select app_private.owner_operation_health(p_tenant,p_days,p_mode); $$;
revoke all on function public.owner_operation_health(uuid,integer,text) from public,anon;
grant execute on function public.owner_operation_health(uuid,integer,text) to authenticated;
select cron.schedule('operation-metrics-retention','20 6 * * *',$job$delete from app_private.operation_metrics where created_at < now()-interval '90 days'$job$);
commit;
