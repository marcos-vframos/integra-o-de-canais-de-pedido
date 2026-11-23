alter table public.tenant_memberships add column if not exists expires_at timestamptz;
create or replace function app_private.is_tenant_staff(_tenant_id uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.tenant_memberships m where m.tenant_id=_tenant_id and m.user_id=(select auth.uid()) and m.active and (m.expires_at is null or m.expires_at>statement_timestamp())); $$;
create or replace function app_private.is_tenant_editor(_tenant_id uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.tenant_memberships m where m.tenant_id=_tenant_id and m.user_id=(select auth.uid()) and m.active and m.role in ('owner','manager') and (m.expires_at is null or m.expires_at>statement_timestamp())); $$;
create or replace function app_private.is_control_owner(p_tenant uuid) returns boolean language sql stable security definer set search_path='' as $$ select auth.uid() is not null and exists(select 1 from public.tenant_memberships m where m.tenant_id=p_tenant and m.user_id=(select auth.uid()) and m.active and m.role='owner' and (m.expires_at is null or m.expires_at>statement_timestamp())); $$;
alter policy tenant_memberships_own on public.tenant_memberships using (user_id=(select auth.uid()) and (expires_at is null or expires_at>statement_timestamp()));
select cron.schedule('expire-temporary-gestor-access','* * * * *',$job$update public.tenant_memberships set active=false where active and expires_at<=now();$job$);
do $$ declare d text; begin
 d:=pg_get_functiondef('app_private.manage_store_operation(uuid,text,uuid,jsonb)'::regprocedure);
 if position('and m.active;' in d)>0 then
  execute replace(d,'and m.active;','and m.active and (m.expires_at is null or m.expires_at>statement_timestamp());');
 end if;
end $$;
