alter table public.motoboys add column whatsapp_phone text not null default '';
alter table public.motoboys add column whatsapp_dispatch boolean not null default false;
alter table public.motoboys add constraint motoboy_whatsapp_valid check (whatsapp_phone='' or whatsapp_phone ~ '^55[1-9][0-9]{9,10}$');
alter table public.motoboys add constraint motoboy_whatsapp_required check (not whatsapp_dispatch or whatsapp_phone<>'');
alter table public.orders add column courier_dispatch_revision bigint not null default 0;
alter table app_private.wa_outbox drop constraint wa_outbox_kind_check;
alter table app_private.wa_outbox add constraint wa_outbox_kind_check check(kind in('otp','order','birthday','courier'));

-- A revision distinguishes A→B→A without sending again for a repeated click.
create function app_private.wa_courier_revision() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then new.courier_dispatch_revision:=0;
 else new.courier_dispatch_revision:=old.courier_dispatch_revision;end if;
 if new.delivery_type='entrega' and new.motoboy_id is not null and app_private.wa_phase(new.status,new.motoboy_id)='enviado' then
  if tg_op='INSERT' then new.courier_dispatch_revision:=1;
  elsif new.motoboy_id is distinct from old.motoboy_id or old.delivery_type is distinct from 'entrega' or app_private.wa_phase(old.status,old.motoboy_id) is distinct from 'enviado' then new.courier_dispatch_revision:=old.courier_dispatch_revision+1;end if;
 end if;return new;
end$$;
create trigger wa_courier_revision before insert or update on public.orders for each row execute function app_private.wa_courier_revision();

create function app_private.wa_courier_event() returns trigger language plpgsql security definer set search_path='' as $$
declare mb public.motoboys;cfg jsonb;begin
 update app_private.wa_outbox set state='cancelled',last_error='Despacho alterado ou encerrado antes do envio'
 where tenant_id=new.tenant_id and kind='courier' and state='pending' and payload->>'orderId'=new.id::text
 and (payload->>'courierId' is distinct from new.motoboy_id::text or payload->>'revision' is distinct from new.courier_dispatch_revision::text or new.delivery_type<>'entrega' or app_private.wa_phase(new.status,new.motoboy_id)<>'enviado');
 if tg_op='UPDATE' then if new.courier_dispatch_revision=old.courier_dispatch_revision then return new;end if;end if;
 if new.delivery_type<>'entrega' or new.motoboy_id is null or app_private.wa_phase(new.status,new.motoboy_id)<>'enviado' then return new;end if;
 select * into mb from public.motoboys where id=new.motoboy_id and tenant_id=new.tenant_id and active and whatsapp_dispatch;
 if mb.id is null then return new;end if;
 select v.decrypted_secret::jsonb into cfg from app_private.wa_connections w join vault.decrypted_secrets v on v.id=w.secret_id where w.tenant_id=new.tenant_id and w.enabled;
 -- No retroactive backlog while the provider is disconnected.
 if coalesce(cfg->>'courierTemplate','')='' then return new;end if;
 insert into app_private.wa_outbox(tenant_id,kind,dedupe,phone,payload,created_at) values(new.tenant_id,'courier','courier:'||new.id||':'||new.courier_dispatch_revision,mb.whatsapp_phone,
 jsonb_build_object('orderId',new.id,'courierId',mb.id,'revision',new.courier_dispatch_revision,'name',mb.name,'ticket',new.ticket_number,'customer',new.customer_name,'contact',new.customer_phone,'address',new.customer_address,'items',new.items,'payment',new.payment,'paymentDetails',jsonb_build_object('changeFor',new.payment_details->'changeFor','changeDue',new.payment_details->'changeDue'),'total',new.total,'deliveryFee',new.delivery_fee),clock_timestamp()) on conflict(tenant_id,dedupe) do nothing;
 return new;
end$$;
create trigger wa_courier_notifications after insert or update on public.orders for each row execute function app_private.wa_courier_event();
create function app_private.wa_courier_profile_event() returns trigger language plpgsql security definer set search_path='' as $$
begin
 update app_private.wa_outbox set state='cancelled',last_error='Perfil do motoboy alterado antes do envio' where tenant_id=new.tenant_id and kind='courier' and state='pending' and payload->>'courierId'=new.id::text and (not new.active or not new.whatsapp_dispatch or phone<>new.whatsapp_phone);return new;
end$$;
create trigger wa_courier_profile after update on public.motoboys for each row execute function app_private.wa_courier_profile_event();
create or replace function app_private.wa_dispatch_order_queue() returns trigger language plpgsql security definer set search_path='' as $$
declare secret text;begin
 if new.kind not in('order','courier') then return new;end if;
 select worker_secret into secret from app_private.wa_connections where tenant_id=new.tenant_id and enabled;
 if secret is not null then perform net.http_post(url:='https://awgqpfdfsyslpqpfzoul.supabase.co/functions/v1/customer-whatsapp',headers:=jsonb_build_object('Content-Type','application/json','x-worker-secret',secret),body:=jsonb_build_object('tenantId',new.tenant_id,'action','dispatch'));end if;
 return new;exception when others then return new;end$$;
revoke all on function app_private.wa_courier_revision(),app_private.wa_courier_event(),app_private.wa_courier_profile_event() from public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.customer_whatsapp_api(p_tenant uuid, p_action text, p_data jsonb DEFAULT '{}'::jsonb, p_token text DEFAULT ''::text, p_operator uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$declare c uuid;o app_private.wa_otps;cfg jsonb;sid uuid;oid uuid;token text;result jsonb;e app_private.wa_outbox;ph text;bdate date;tracked public.orders;current_phase text;begin
 if p_action in('status','worker_config','admin_status','configure','webhook_config') then
 select decrypted_secret::jsonb into cfg from vault.decrypted_secrets where id=(select secret_id from app_private.wa_connections where tenant_id=p_tenant);
 if p_action='status' then return jsonb_build_object('ready',coalesce((select enabled from app_private.wa_connections where tenant_id=p_tenant),false),'courierReady',coalesce((select enabled from app_private.wa_connections where tenant_id=p_tenant),false) and coalesce(cfg->>'courierTemplate','')<>'');end if;
 if p_action='worker_config' then if not exists(select 1 from app_private.wa_connections where tenant_id=p_tenant and enabled and worker_secret=p_token) then raise exception 'Worker não autorizado';end if;return cfg;end if;
 if p_action='webhook_config' then return coalesce(cfg,'{}');end if;
 if not exists(select 1 from public.tenant_memberships where tenant_id=p_tenant and user_id=p_operator and active and role='owner') then raise exception 'Apenas o proprietário pode configurar o WhatsApp';end if;
 if p_action='configure' then
 cfg:=coalesce(cfg,'{}')||(p_data-'enabled');select secret_id into sid from app_private.wa_connections where tenant_id=p_tenant;
 if sid is null then sid:=vault.create_secret(cfg::text);insert into app_private.wa_connections(tenant_id,secret_id,enabled) values(p_tenant,sid,coalesce((p_data->>'enabled')::boolean,false));else perform vault.update_secret(sid,cfg::text);update app_private.wa_connections set enabled=coalesce((p_data->>'enabled')::boolean,false) where tenant_id=p_tenant;end if;end if;
 return jsonb_build_object('ready',coalesce((select enabled from app_private.wa_connections where tenant_id=p_tenant),false),'configured',cfg is not null,'phoneNumberId',cfg->>'phoneNumberId','wabaId',cfg->>'wabaId','apiVersion',cfg->>'apiVersion','otpTemplate',cfg->>'otpTemplate','orderTemplate',cfg->>'orderTemplate','birthdayTemplate',cfg->>'birthdayTemplate','courierTemplate',cfg->>'courierTemplate','verifyToken',cfg->>'verifyToken','recent',coalesce((select jsonb_agg(x) from(select kind,state,created_at,sent_at,last_error from app_private.wa_outbox where tenant_id=p_tenant order by created_at desc limit 30)x),'[]'::jsonb));end if;
 if p_action='request_otp' then
 if not exists(select 1 from app_private.wa_connections where tenant_id=p_tenant and enabled) then raise exception 'Conecte o WhatsApp da loja para enviar o código de verificação.';end if;
 ph:=app_private.wa_phone(p_data->>'phone');if ph!~'^55[1-9][0-9]{9,10}$' then raise exception 'Informe um telefone brasileiro com DDD';end if;perform pg_advisory_xact_lock(hashtextextended(p_tenant||ph,0));
 if (select count(*) from app_private.wa_otps where tenant_id=p_tenant and phone=ph and created_at>now()-interval '1 hour')>=3 or (select count(*) from app_private.wa_otps where ip_hash=p_data->>'ipHash' and created_at>now()-interval '1 hour')>=10 then raise exception 'Limite de códigos atingido. Tente novamente em uma hora.';end if;
 if exists(select 1 from app_private.wa_otps where tenant_id=p_tenant and phone=ph and created_at>now()-interval '60 seconds') then raise exception 'Aguarde 60 segundos para reenviar.';end if;
 oid:=gen_random_uuid();update app_private.wa_otps set used_at=now() where tenant_id=p_tenant and phone=ph and used_at is null;
 insert into app_private.wa_otps(id,tenant_id,phone,code_hash,ip_hash) values(oid,p_tenant,ph,encode(extensions.digest(oid||':'||(p_data->>'code'),'sha256'),'hex'),p_data->>'ipHash');
 insert into app_private.wa_outbox(tenant_id,kind,dedupe,phone,payload) values(p_tenant,'otp','otp:'||oid,ph,jsonb_build_object('code',p_data->>'code'));return jsonb_build_object('challengeId',oid,'expiresIn',300);end if;
 if p_action='verify_otp' then
 select * into o from app_private.wa_otps where id=(p_data->>'challengeId')::uuid and tenant_id=p_tenant for update;
 if o.id is null or o.used_at is not null or o.expires_at<=now() or o.attempts>=5 then return jsonb_build_object('error','Código expirado ou indisponível. Solicite outro.');end if;
 update app_private.wa_otps set attempts=attempts+1 where id=o.id;
 if o.code_hash<>encode(extensions.digest(o.id||':'||(p_data->>'code'),'sha256'),'hex') then return jsonb_build_object('error','Código incorreto.');end if;update app_private.wa_otps set used_at=now() where id=o.id;
 select id into c from public.customers where tenant_id=p_tenant and app_private.wa_phone(phone)=o.phone and portal_deleted_at is null order by created_at limit 1 for update;
 if c is null then insert into public.customers(tenant_id,name,phone,phone_verified_at) values(p_tenant,left(trim(p_data->>'name'),100),o.phone,now()) returning id into c;else update public.customers set phone_verified_at=now() where id=c;end if;
 token:=encode(extensions.gen_random_bytes(32),'hex');insert into app_private.wa_sessions(token_hash,tenant_id,customer_id) values(encode(extensions.digest(token,'sha256'),'hex'),p_tenant,c);return app_private.wa_account(p_tenant,c)||jsonb_build_object('token',token);end if;
 if p_action='follow_order' then
  c:=app_private.wa_customer(p_tenant,p_token);
  if c is null then raise exception 'Sessão do cliente expirada. Confirme seu WhatsApp novamente.';end if;
  if not exists(select 1 from app_private.wa_connections where tenant_id=p_tenant and enabled) then raise exception 'Conecte o WhatsApp da loja para ativar o acompanhamento.';end if;
  if length(coalesce(p_data->>'key',''))<30 then raise exception 'Acesso inválido';end if;
  select * into tracked from public.orders where tenant_id=p_tenant and id=(p_data->>'orderId')::uuid and idempotency_key=p_data->>'key' for update;
  if tracked.id is null then raise exception 'Pedido indisponível';end if;
  if not exists(select 1 from public.customers where id=c and tenant_id=p_tenant and phone_verified_at is not null and portal_deleted_at is null and app_private.wa_phone(phone)=app_private.wa_phone(tracked.customer_phone)) then raise exception 'Confirme o WhatsApp informado neste pedido.';end if;
  if coalesce((tracked.payment_details->>'whatsappTracking')::boolean,false) then return jsonb_build_object('subscribed',true);end if;
  update public.orders set payment_details=payment_details||jsonb_build_object('whatsappTracking',true,'whatsappTrackingAt',clock_timestamp()) where id=tracked.id;
  insert into app_private.wa_outbox(tenant_id,customer_id,kind,dedupe,phone,payload,created_at) values(p_tenant,c,'order','order:'||tracked.id||':greeting',app_private.wa_phone(tracked.customer_phone),jsonb_build_object('name',tracked.customer_name,'ticket',tracked.ticket_number,'phase','Olá! Recebemos seu pedido. Você pode acompanhar as atualizações por aqui.','orderId',tracked.id),clock_timestamp()) on conflict(tenant_id,dedupe) do nothing;
  current_phase:=app_private.wa_phase(tracked.status,tracked.motoboy_id);
  if current_phase in('aceito','em preparo','pronto','enviado','concluído','concluido','finalizado','entregue') then
   insert into app_private.wa_outbox(tenant_id,customer_id,kind,dedupe,phone,payload,created_at) values(p_tenant,c,'order','order:'||tracked.id||':'||case when current_phase in('concluído','concluido','finalizado','entregue') then 'completed' else current_phase end,app_private.wa_phone(tracked.customer_phone),jsonb_build_object('name',tracked.customer_name,'ticket',tracked.ticket_number,'phase',app_private.wa_order_text(current_phase,tracked.delivery_type),'orderId',tracked.id),clock_timestamp()) on conflict(tenant_id,dedupe) do nothing;
  end if;
  return jsonb_build_object('subscribed',true);
 end if;
 if p_action='track' then
 if length(coalesce(p_data->>'key',''))<30 then raise exception 'Acesso inválido';end if;select jsonb_build_object('id',id,'ticketNumber',ticket_number,'status',app_private.wa_phase(status,motoboy_id),'updated',updated_at) into result from public.orders where tenant_id=p_tenant and id=(p_data->>'orderId')::uuid and idempotency_key=p_data->>'key';if result is null then raise exception 'Pedido indisponível';end if;return result;end if;
 if p_action='claim' then
 update app_private.wa_outbox set state='uncertain',last_error='Confirme o envio antes de reenviar' where tenant_id=p_tenant and state='processing' and available_at<now()-interval '5 minutes';
 with rows as(select q.id from app_private.wa_outbox q where tenant_id=p_tenant and state='pending' and available_at<=now() and (p_data->>'dedupe' is null or q.dedupe=p_data->>'dedupe') order by created_at for update skip locked limit 10),upd as(update app_private.wa_outbox q set state=case when (q.kind='otp' and q.created_at<now()-interval '5 minutes') or (q.kind<>'otp' and q.created_at<now()-interval '24 hours') or (q.kind not in('otp','courier') and not exists(select 1 from public.customers c where c.id=q.customer_id and c.tenant_id=q.tenant_id and c.portal_deleted_at is null and c.phone_verified_at is not null and case when q.kind='birthday' then c.whatsapp_marketing else (c.whatsapp_updates or exists(select 1 from public.orders ord where ord.id::text=q.payload->>'orderId' and ord.tenant_id=q.tenant_id and app_private.wa_phone(ord.customer_phone)=app_private.wa_phone(c.phone) and coalesce((ord.payment_details->>'whatsappTracking')::boolean,false))) end)) or (q.kind='courier' and not exists(select 1 from public.orders ord join public.motoboys mb on mb.id=ord.motoboy_id and mb.tenant_id=ord.tenant_id where ord.id::text=q.payload->>'orderId' and ord.tenant_id=q.tenant_id and mb.id::text=q.payload->>'courierId' and ord.courier_dispatch_revision::text=q.payload->>'revision' and ord.delivery_type='entrega' and app_private.wa_phase(ord.status,ord.motoboy_id)='enviado' and mb.active and mb.whatsapp_dispatch and mb.whatsapp_phone=q.phone)) then 'cancelled' else 'processing' end,attempts=q.attempts+1,available_at=now() from rows where q.id=rows.id returning q.*) select coalesce(jsonb_agg(to_jsonb(upd)) filter(where state='processing'),'[]'::jsonb) into result from upd;return result;end if;
 if p_action='ack' then
 select * into e from app_private.wa_outbox where tenant_id=p_tenant and id=(p_data->>'id')::uuid and state='processing' for update;if e.id is null then return '{}';end if;
 update app_private.wa_outbox set state='sent',sent_at=now(),provider_id=p_data->>'providerId',payload=case when kind='otp' then '{}'::jsonb else payload end,last_error=null where id=e.id;
 if e.kind='birthday' then update public.campaigns set active=true,sent_at=now(),expires_at=now()+interval '72 hours' where id=(e.payload->>'campaignId')::uuid and tenant_id=p_tenant and not used and exists(select 1 from public.customers where id=e.customer_id and portal_deleted_at is null);end if;return '{}';end if;
 if p_action='failure' then update app_private.wa_outbox set state=case when p_data->>'state'='pending' and attempts<5 then 'pending' when p_data->>'state'='uncertain' then 'uncertain' else 'failed' end,available_at=now()+make_interval(secs=>least(3600,60*power(2,attempts)::int)),last_error=left(p_data->>'error',160) where tenant_id=p_tenant and id=(p_data->>'id')::uuid and state='processing';return '{}';end if;
 if p_action='delivery' then update app_private.wa_outbox set state=case when state='read' then 'read' when state='delivered' and p_data->>'state'='sent' then 'delivered' else p_data->>'state' end where tenant_id=p_tenant and provider_id=p_data->>'providerId' and p_data->>'state' in('sent','delivered','read','failed');return '{}';end if;
 if p_action='unsubscribe' then update public.motoboys set whatsapp_dispatch=false where tenant_id=p_tenant and whatsapp_phone=app_private.wa_phone(p_data->>'phone'); update public.orders set payment_details=payment_details||jsonb_build_object('whatsappTracking',false) where tenant_id=p_tenant and app_private.wa_phone(customer_phone)=app_private.wa_phone(p_data->>'phone') and coalesce((payment_details->>'whatsappTracking')::boolean,false);update public.customers set whatsapp_updates=false,whatsapp_marketing=false where tenant_id=p_tenant and app_private.wa_phone(phone)=app_private.wa_phone(p_data->>'phone');return '{}';end if;
 c:=app_private.wa_customer(p_tenant,p_token);if c is null then raise exception 'Sessão do cliente expirada. Confirme seu WhatsApp novamente.';end if;
 if p_action='account' then return app_private.wa_account(p_tenant,c);end if;
 if p_action='logout' then delete from app_private.wa_sessions where tenant_id=p_tenant and token_hash=encode(extensions.digest(p_token,'sha256'),'hex');return '{}';end if;
 if p_action='profile' then bdate:=nullif(p_data->>'birthDate','')::date;if bdate>current_date or bdate<date '1900-01-01' then raise exception 'Data de aniversário inválida';end if;update public.customers set birth_date=bdate,whatsapp_updates=coalesce((p_data->>'updates')::boolean,false),whatsapp_marketing=coalesce((p_data->>'marketing')::boolean,false) where id=c and tenant_id=p_tenant;return app_private.wa_account(p_tenant,c);end if;
 if p_action='delete' then
 if not exists(select 1 from app_private.wa_sessions where customer_id=c and token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and created_at>now()-interval '15 minutes') then raise exception 'Confirme seu WhatsApp novamente antes de excluir o cadastro.';end if;
 if exists(select 1 from public.orders ord join public.customers x on x.id=c where ord.tenant_id=p_tenant and app_private.wa_phone(ord.customer_phone)=app_private.wa_phone(x.phone) and lower(ord.status) not in('concluído','concluido','finalizado','entregue','recusado','cancelado')) then raise exception 'Aguarde a conclusão dos seus pedidos antes de excluir o cadastro.';end if;
 update public.campaigns set active=false,customer_name='',customer_phone='' where tenant_id=p_tenant and customer_id=c;update app_private.wa_outbox set state='cancelled',phone='',payload='{}' where tenant_id=p_tenant and customer_id=c and state in('pending','failed','uncertain');
 update public.orders ord set customer_name='Cliente (cadastro excluído)',customer_phone='',customer_address='' from public.customers x where x.id=c and ord.tenant_id=p_tenant and app_private.wa_phone(ord.customer_phone)=app_private.wa_phone(x.phone);
 update public.customers set name='Cadastro excluído',phone='removed-'||id,address='',notes='',birth_date=null,whatsapp_updates=false,whatsapp_marketing=false,portal_deleted_at=now(),auth_user_id=null,crm_profile='{}',favorite_items='[]' where id=c;delete from app_private.wa_sessions where customer_id=c;return '{}';end if;
 raise exception 'Ação indisponível';end$function$;

