-- Only daily counters: no visitor, session, IP, user agent, URL or event log columns.
create table app_private.public_metric_config(
 tenant_id uuid primary key references public.tenants(id),
 allowed_origin text not null check(allowed_origin ~ '^https://[a-z0-9.-]+$'),
 enabled boolean not null default true,
 started_at timestamptz not null default now(),
 revision integer not null default 1
);
create table app_private.public_metric_daily(
 tenant_id uuid not null references public.tenants(id),
 day date not null,
 page text not null check(page in ('landing','menu')),
 event text not null check(event in ('page_view','menu_view','menu_click','order_start')),
 count bigint not null default 0 check(count between 0 and 1000000),
 primary key(tenant_id,day,page,event)
);
alter table app_private.public_metric_config enable row level security;
alter table app_private.public_metric_daily enable row level security;
revoke all on app_private.public_metric_config,app_private.public_metric_daily from public,anon,authenticated;
create function app_private.public_metric_status(p_tenant uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('enabled',exists(select 1 from app_private.public_metric_config c join public.tenants t on t.id=c.tenant_id where c.tenant_id=p_tenant and c.enabled and lower(t.status)='active'));
$$;
create function public.public_metric_status(p_tenant uuid) returns jsonb language sql stable security invoker set search_path='' as $$ select app_private.public_metric_status(p_tenant); $$;
create function app_private.record_public_metric(p_tenant uuid,p_page text,p_event text) returns boolean
language plpgsql security definer set search_path='' as $$
declare origin text:=coalesce(nullif(current_setting('request.headers',true),'')::jsonb->>'origin','');
begin
 if p_page is null or p_page not in ('landing','menu') or p_event is null or p_event not in ('page_view','menu_view','menu_click','order_start') then raise exception 'Métrica inválida' using errcode='22023';end if;
 if not exists(select 1 from app_private.public_metric_config c join public.tenants t on t.id=c.tenant_id where c.tenant_id=p_tenant and c.enabled and c.allowed_origin=origin and lower(t.status)='active') then return false;end if;
 insert into app_private.public_metric_daily(tenant_id,day,page,event,count) values(p_tenant,(now() at time zone 'America/Sao_Paulo')::date,p_page,p_event,1)
 on conflict(tenant_id,day,page,event) do update set count=least(1000000,public_metric_daily.count+1);
 return true;
end $$;
create function public.record_public_metric(p_tenant uuid,p_page text,p_event text) returns boolean language sql security invoker set search_path='' as $$ select app_private.record_public_metric(p_tenant,p_page,p_event); $$;
revoke all on function app_private.public_metric_status(uuid),public.public_metric_status(uuid),app_private.record_public_metric(uuid,text,text),public.record_public_metric(uuid,text,text) from public;
grant execute on function app_private.public_metric_status(uuid),public.public_metric_status(uuid),app_private.record_public_metric(uuid,text,text),public.record_public_metric(uuid,text,text) to anon,authenticated;
create function app_private.owner_public_metrics(p_tenant uuid,p_days integer,p_enabled boolean,p_expected integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare config app_private.public_metric_config;
begin
 if auth.uid() is null or not app_private.is_control_owner(p_tenant) then raise exception 'Acesso exclusivo do proprietário com PIN.' using errcode='42501';end if;
 select * into config from app_private.public_metric_config where tenant_id=p_tenant for update;
 if p_days is null or p_days not in (1,7,30) then raise exception 'Período inválido' using errcode='22023';end if;
 if p_enabled is not null then
  if config.tenant_id is null then raise exception 'Medição ainda não configurada.' using errcode='22023';end if;
  if p_expected is distinct from config.revision then raise exception 'Configuração alterada em outra aba. Atualize as medições.' using errcode='40001';end if;
  update app_private.public_metric_config set enabled=p_enabled,revision=revision+1 where tenant_id=p_tenant returning * into config;
 end if;
 return jsonb_build_object('enabled',coalesce(config.enabled,false),'startedAt',config.started_at,'revision',coalesce(config.revision,0),'updatedAt',now(),'series',coalesce((select jsonb_agg(to_jsonb(d) order by d.day,d.page,d.event) from (select day,page,event,count from app_private.public_metric_daily where tenant_id=p_tenant and day>=(now() at time zone 'America/Sao_Paulo')::date-(p_days-1) order by day,page,event)d),'[]'::jsonb));
end $$;
create function public.owner_public_metrics(p_tenant uuid,p_days integer default 7,p_enabled boolean default null,p_expected integer default null) returns jsonb language sql security invoker set search_path='' as $$ select app_private.owner_public_metrics(p_tenant,p_days,p_enabled,p_expected); $$;
revoke all on function app_private.owner_public_metrics(uuid,integer,boolean,integer),public.owner_public_metrics(uuid,integer,boolean,integer) from public,anon;
grant execute on function app_private.owner_public_metrics(uuid,integer,boolean,integer),public.owner_public_metrics(uuid,integer,boolean,integer) to authenticated;
-- Opt in only this named project; other tenants stay unconfigured.
insert into app_private.public_metric_config(tenant_id,allowed_origin) values('8c0d61b8-7cf9-44e0-9e17-96832f3848b6','https://loyolaslanchespinda.vercel.app');
update app_private.clarity_configuration set enabled=false,updated_at=clock_timestamp() where tenant_id='8c0d61b8-7cf9-44e0-9e17-96832f3848b6';
-- Legacy clients cannot reactivate Clarity for a tenant migrated to counters.
do $migration$
declare definition text;
begin
 definition:=pg_get_functiondef('app_private.save_clarity_configuration(uuid,boolean,text,timestamptz)'::regprocedure);
 if strpos(definition,'select updated_at into current_updated')=0 then raise exception 'Unexpected legacy Clarity settings definition';end if;
 definition:=replace(definition,'select updated_at into current_updated', 'if p_enabled and exists(select 1 from app_private.public_metric_config where tenant_id=p_tenant) then raise exception ''Clarity substituído por métricas agregadas.'' using errcode=''22023'';end if; select updated_at into current_updated');
 execute definition;
end $migration$;
