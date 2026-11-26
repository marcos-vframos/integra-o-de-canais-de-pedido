create table if not exists app_private.owner_pin_credentials(
 tenant_id uuid not null references public.tenants(id),user_id uuid not null references auth.users(id),
 pin_hash text not null,revision integer not null default 1,failed integer not null default 0,locked_until timestamptz,
 updated_at timestamptz not null default now(),primary key(tenant_id,user_id));
create table if not exists app_private.owner_pin_sessions(
 tenant_id uuid not null,user_id uuid not null,session_id uuid not null,revision integer not null,expires_at timestamptz not null,
 primary key(tenant_id,user_id,session_id),foreign key(tenant_id,user_id) references app_private.owner_pin_credentials(tenant_id,user_id));
alter table app_private.owner_pin_credentials enable row level security;
alter table app_private.owner_pin_sessions enable row level security;
revoke all on app_private.owner_pin_credentials,app_private.owner_pin_sessions from public,anon,authenticated;
create or replace function app_private.owner_role(p_tenant uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.tenant_memberships m where m.tenant_id=p_tenant and m.user_id=auth.uid() and m.active and m.role='owner' and (m.expires_at is null or m.expires_at>statement_timestamp()));$$;
create or replace function app_private.owner_pin_open(p_tenant uuid) returns boolean language sql stable security definer set search_path='' as $$
 select app_private.owner_role(p_tenant) and exists(select 1 from app_private.owner_pin_sessions s join app_private.owner_pin_credentials c using(tenant_id,user_id) join auth.sessions a on a.id=s.session_id and a.user_id=s.user_id where s.tenant_id=p_tenant and s.user_id=auth.uid() and s.session_id=nullif(auth.jwt()->>'session_id','')::uuid and s.revision=c.revision and s.expires_at>statement_timestamp());$$;
create or replace function app_private.owner_pin_action(p_tenant uuid,p_action text,p_pin text default '',p_new_pin text default '') returns jsonb language plpgsql security definer set search_path='' as $$
declare c app_private.owner_pin_credentials%rowtype; sid uuid:=nullif(auth.jwt()->>'session_id','')::uuid; proof timestamptz; n integer;
begin
 if not app_private.owner_role(p_tenant) or sid is null or not exists(select 1 from auth.sessions where id=sid and user_id=auth.uid()) then raise exception 'Acesso exclusivo do proprietário.' using errcode='42501';end if;
 select * into c from app_private.owner_pin_credentials where tenant_id=p_tenant and user_id=auth.uid() for update;
 if p_action='status' then return jsonb_build_object('configured',found,'unlocked',app_private.owner_pin_open(p_tenant));end if;
 if p_action='lock' then delete from app_private.owner_pin_sessions where tenant_id=p_tenant and user_id=auth.uid() and session_id=sid;return jsonb_build_object('ok',true);end if;
 if p_action='recover' then
  select max(to_timestamp((x->>'timestamp')::double precision)) into proof from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) x where x->>'method'='recovery';
  if proof is null or proof<now()-interval '10 minutes' or proof>now()+interval '30 seconds' then raise exception 'Confirme o código ou link recente enviado ao e-mail cadastrado.' using errcode='42501';end if;
  if p_new_pin!~'^[0-9]{4}$' then raise exception 'Informe um PIN de quatro dígitos.';end if;
  if c.updated_at>=proof then raise exception 'Esta confirmação já foi utilizada. Solicite outro e-mail.';end if;
  insert into app_private.owner_pin_credentials(tenant_id,user_id,pin_hash,updated_at) values(p_tenant,auth.uid(),extensions.crypt(p_new_pin,extensions.gen_salt('bf',10)),clock_timestamp()) on conflict(tenant_id,user_id) do update set pin_hash=excluded.pin_hash,revision=app_private.owner_pin_credentials.revision+1,failed=0,locked_until=null,updated_at=excluded.updated_at;
  delete from app_private.owner_pin_sessions where tenant_id=p_tenant and user_id=auth.uid();return jsonb_build_object('ok',true);
 end if;
 if c.pin_hash is null then raise exception 'PIN ainda não configurado. Use a recuperação pelo e-mail do proprietário.';end if;
 if c.locked_until>now() then return jsonb_build_object('ok',false,'error','Muitas tentativas. Aguarde 15 minutos ou recupere pelo e-mail.');end if;
 if p_pin!~'^[0-9]{4}$' or extensions.crypt(p_pin,c.pin_hash)<>c.pin_hash then
  n:=c.failed+1;update app_private.owner_pin_credentials set failed=case when n>=5 then 0 else n end,locked_until=case when n>=5 then now()+interval '15 minutes' else null end where tenant_id=p_tenant and user_id=auth.uid();
  return jsonb_build_object('ok',false,'error',case when n>=5 then 'Muitas tentativas. Aguarde 15 minutos ou recupere pelo e-mail.' else 'PIN incorreto.' end);
 end if;
 if p_action='change' then
  if p_new_pin!~'^[0-9]{4}$' then raise exception 'Informe um PIN de quatro dígitos.';end if;
  update app_private.owner_pin_credentials set pin_hash=extensions.crypt(p_new_pin,extensions.gen_salt('bf',10)),revision=revision+1,failed=0,locked_until=null,updated_at=clock_timestamp() where tenant_id=p_tenant and user_id=auth.uid();
  delete from app_private.owner_pin_sessions where tenant_id=p_tenant and user_id=auth.uid();return jsonb_build_object('ok',true);
 elsif p_action='unlock' then
  update app_private.owner_pin_credentials set failed=0,locked_until=null where tenant_id=p_tenant and user_id=auth.uid();
  insert into app_private.owner_pin_sessions values(p_tenant,auth.uid(),sid,c.revision,now()+interval '15 minutes') on conflict(tenant_id,user_id,session_id) do update set revision=excluded.revision,expires_at=excluded.expires_at;
  return jsonb_build_object('ok',true,'unlocked',true,'validUntil',now()+interval '15 minutes');
 end if;
 raise exception 'Ação inválida.';
end $$;
revoke all on function app_private.owner_role(uuid),app_private.owner_pin_open(uuid) from public,anon;
grant execute on function app_private.owner_role(uuid),app_private.owner_pin_open(uuid) to authenticated;
revoke all on function app_private.owner_pin_action(uuid,text,text,text) from public,anon;
grant execute on function app_private.owner_pin_action(uuid,text,text,text) to authenticated;

create or replace function public.owner_pin_action(p_tenant uuid,p_action text,p_pin text default '',p_new_pin text default '') returns jsonb language sql set search_path='' as $$ select app_private.owner_pin_action(p_tenant,p_action,p_pin,p_new_pin); $$;
revoke all on function public.owner_pin_action(uuid,text,text,text) from public,anon;
grant execute on function public.owner_pin_action(uuid,text,text,text) to authenticated;
