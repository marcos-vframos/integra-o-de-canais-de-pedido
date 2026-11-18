-- Private purpose-specific pseudonym key. Never export names, phone numbers or addresses.
create table if not exists app_private.nexo_identity_keys(
 tenant_id uuid primary key, secret bytea not null default extensions.gen_random_bytes(32)
);
alter table app_private.nexo_identity_keys enable row level security;
revoke all on app_private.nexo_identity_keys from public,anon,authenticated,service_role;
create or replace function app_private.nexo_customer_key(p_tenant uuid,p_customer uuid,p_phone text)
returns text language plpgsql security definer set search_path='' as $$
declare normalized text; identity_value text; k bytea;
begin
 normalized:=regexp_replace(coalesce(p_phone,''),'[^0-9]','','g');
 if length(normalized)=13 and left(normalized,2)='55' then normalized:=substring(normalized from 3); end if;
 identity_value:=case when length(normalized) in (10,11) then 'phone:'||normalized when p_customer is not null then 'customer:'||p_customer::text else null end;
 if identity_value is null then return null; end if;
 insert into app_private.nexo_identity_keys(tenant_id) values(p_tenant) on conflict do nothing;
 select secret into k from app_private.nexo_identity_keys where tenant_id=p_tenant;
 return 'cx1-'||encode(extensions.hmac(convert_to(p_tenant::text||':'||identity_value,'UTF8'),k,'sha256'),'hex');
end $$;
revoke all on function app_private.nexo_customer_key(uuid,uuid,text) from public,anon,authenticated,service_role;
