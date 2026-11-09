-- Apply only to the isolated integration test database until rollout is approved.
create table public.analytics_connections (
  tenant_id uuid primary key references public.tenants(id) on delete cascade,
  analytics_origin text,
  code_box text,
  token_box text,
  remote_connection_id text,
  last_sync_at timestamptz,
  last_counts jsonb,
  last_error text,
  lease_id uuid,
  lease_until timestamptz,
  constraint analytics_single_credential check (code_box is null or token_box is null),
  constraint analytics_token_identity check ((token_box is null) = (remote_connection_id is null)),
  constraint analytics_lease_pair check ((lease_id is null) = (lease_until is null))
);

alter table public.analytics_connections enable row level security;
revoke all on public.analytics_connections from public, anon, authenticated;
grant select, insert, update on public.analytics_connections to service_role;
