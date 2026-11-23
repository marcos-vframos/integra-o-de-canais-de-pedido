-- Owner-only, tenant-scoped logical snapshot. No auth/integration credentials.
create or replace function app_private.export_store_backup(p_tenant uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare result jsonb := '{}'::jsonb; rows_json jsonb; t text;
begin
 if auth.uid() is null or not app_private.is_control_owner(p_tenant) then
  raise exception 'Somente o proprietário pode gerar backup.' using errcode = '42501';
 end if;
 foreach t in array ARRAY['categories','menu','catalog_inventory','inventory','customers','motoboys','delivery_fees','campaigns','seasonal_campaigns','closures','orders','landing_content','landing_stories','settings','storefront_settings','control_records','operation_audit'] loop
  if t in ('settings','storefront_settings') then
   execute format('select coalesce(jsonb_agg(to_jsonb(x) order by key), ''[]''::jsonb) from public.%I x where tenant_id=$1 and key = any($2)',t) into rows_json using p_tenant, ARRAY['force_closed','force_open','integration_test_mode','is_open','store_address','store_cnpj','store_name','store_phone','theme','ticket_counter'];
  else
  execute format('select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text), ''[]''::jsonb) from public.%I x where tenant_id = $1', t) into rows_json using p_tenant;
  end if;
  result := result || jsonb_build_object(t, rows_json);
 end loop;
 return jsonb_build_object('format','loyola-operational-backup','version',1,'tenant_id',p_tenant,'created_at',statement_timestamp(),'tables',result,'excluded',jsonb_build_array('auth','tenant_memberships','integration_credentials','storage_file_contents','database_schema','nexo_database'));
end $$;
revoke all on function app_private.export_store_backup(uuid) from public, anon;
grant execute on function app_private.export_store_backup(uuid) to authenticated;
create or replace function public.export_store_backup(p_tenant uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$ select app_private.export_store_backup(p_tenant); $$;
revoke all on function public.export_store_backup(uuid) from public, anon;
grant execute on function public.export_store_backup(uuid) to authenticated;
