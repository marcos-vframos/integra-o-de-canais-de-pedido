begin;
create table if not exists app_private.clarity_configuration(tenant_id uuid primary key,project_id text not null check(project_id ~ '^[a-z0-9]{6,32}$'),enabled boolean not null default false,updated_at timestamptz not null default now(),updated_by uuid);
alter table app_private.clarity_configuration enable row level security;
revoke all on app_private.clarity_configuration from public,anon,authenticated;
create or replace function app_private.clarity_status(p_tenant uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce((select jsonb_build_object('enabled',enabled,'projectId',project_id,'updatedAt',updated_at) from app_private.clarity_configuration where tenant_id=p_tenant),jsonb_build_object('enabled',false,'projectId','zjor4kqw2z'));
$$;
revoke all on function app_private.clarity_status(uuid) from public;
grant execute on function app_private.clarity_status(uuid) to anon,authenticated;
create or replace function public.clarity_status(p_tenant uuid) returns jsonb language sql stable security invoker set search_path='' as $$select app_private.clarity_status(p_tenant);$$;
revoke all on function public.clarity_status(uuid) from public;
grant execute on function public.clarity_status(uuid) to anon,authenticated;
create or replace function app_private.save_clarity_configuration(p_tenant uuid,p_enabled boolean,p_project_id text,p_expected timestamptz) returns jsonb language plpgsql security definer set search_path='' as $$
declare current_updated timestamptz;
begin
 if auth.uid() is null or not app_private.is_control_owner(p_tenant) then raise exception 'Acesso exclusivo do proprietário' using errcode='42501'; end if;
 if p_enabled is null or p_project_id is null or p_project_id !~ '^[a-z0-9]{6,32}$' then raise exception 'Configuração inválida'; end if;
 select updated_at into current_updated from app_private.clarity_configuration where tenant_id=p_tenant for update;
 if current_updated is distinct from p_expected then raise exception 'Configuração alterada em outra tela. Atualize a página.'; end if;
 insert into app_private.clarity_configuration(tenant_id,project_id,enabled,updated_by) values(p_tenant,p_project_id,p_enabled,auth.uid()) on conflict(tenant_id) do update set project_id=excluded.project_id,enabled=excluded.enabled,updated_by=excluded.updated_by,updated_at=clock_timestamp();
 return app_private.clarity_status(p_tenant);
end $$;
revoke all on function app_private.save_clarity_configuration(uuid,boolean,text,timestamptz) from public;
grant execute on function app_private.save_clarity_configuration(uuid,boolean,text,timestamptz) to authenticated;
create or replace function public.save_clarity_configuration(p_tenant uuid,p_enabled boolean,p_project_id text,p_expected timestamptz) returns jsonb language sql security invoker set search_path='' as $$ select app_private.save_clarity_configuration(p_tenant,p_enabled,p_project_id,p_expected);$$;
revoke all on function public.save_clarity_configuration(uuid,boolean,text,timestamptz) from public,anon;
grant execute on function public.save_clarity_configuration(uuid,boolean,text,timestamptz) to authenticated;
-- The public project ID supplied by the owner is intentionally visible to visitors.
insert into app_private.clarity_configuration(tenant_id,project_id,enabled) values('8c0d61b8-7cf9-44e0-9e17-96832f3848b6','zjor4kqw2z',true) on conflict(tenant_id) do nothing;
commit;
