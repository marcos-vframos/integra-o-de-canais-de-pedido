-- Activate only after the application containing OwnerPinGate is published.
create or replace function app_private.is_control_owner(p_tenant uuid) returns boolean language sql stable security definer set search_path='' as $$ select app_private.owner_pin_open(p_tenant); $$;
