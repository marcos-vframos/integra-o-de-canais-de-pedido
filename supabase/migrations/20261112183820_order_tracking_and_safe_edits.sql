create or replace function app_private.wa_order_text(phase text,delivery text) returns text language sql immutable set search_path='' as $$
select case when phase='aceito' then 'Pedido aceito' when phase='em preparo' then 'Em preparo' when phase='pronto' then case when delivery='entrega' then 'Saiu para entrega' else 'Pronto para retirada' end when phase='enviado' then 'Saiu para entrega' when phase in('concluído','concluido','finalizado','entregue') then case when delivery='entrega' then 'Pedido entregue. Obrigado por escolher o Loyola’s Lanches! Esperamos você novamente.' else 'Pedido retirado. Obrigado por escolher o Loyola’s Lanches! Esperamos você novamente.' end else phase end $$;
revoke all on function app_private.wa_order_text(text,text) from public,anon,authenticated;
create or replace function app_private.wa_order_event() returns trigger language plpgsql security definer set search_path='' as $$
declare phase text;previous_phase text;c public.customers;phase_key text;
begin
 phase:=app_private.wa_phase(new.status,new.motoboy_id);
 phase_key:=case when phase in('concluído','concluido','finalizado','entregue') then 'completed' else phase end;
 if phase_key not in('aceito','em preparo','pronto','enviado','completed') then return new;end if;
 if tg_op='UPDATE' then
  previous_phase:=app_private.wa_phase(old.status,old.motoboy_id);
  if phase=previous_phase or (phase_key='completed' and previous_phase in('concluído','concluido','finalizado','entregue')) then return new;end if;
 end if;
 select * into c from public.customers where tenant_id=new.tenant_id and portal_deleted_at is null and phone_verified_at is not null and (whatsapp_updates or coalesce((new.payment_details->>'whatsappTracking')::boolean,false)) and app_private.wa_phone(phone)=app_private.wa_phone(new.customer_phone) order by created_at limit 1;
 if c.id is not null then
  insert into app_private.wa_outbox(tenant_id,customer_id,kind,dedupe,phone,payload,created_at) values(new.tenant_id,c.id,'order','order:'||new.id||':'||phase_key,app_private.wa_phone(c.phone),jsonb_build_object('name',c.name,'ticket',new.ticket_number,'phase',app_private.wa_order_text(phase,new.delivery_type),'orderId',new.id),clock_timestamp()) on conflict(tenant_id,dedupe) do nothing;
 end if;return new;
end $$;

CREATE OR REPLACE FUNCTION app_private.manage_store_operation(p_tenant uuid, p_action text, p_id uuid DEFAULT NULL::uuid, p_payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 operator uuid:=auth.uid(); role_name text; o public.orders%rowtype; c public.closures%rowtype;
 courier public.motoboys%rowtype; status_new text; ids uuid[]; cutoff timestamptz; closed_time timestamptz;
 gross numeric; discount_value numeric; expected numeric; n integer; stock_code text; restored_qty numeric;
 new_items jsonb;new_deductions jsonb;edit_line jsonb;item_index int;new_qty numeric;new_subtotal numeric;new_total numeric; restored jsonb:='[]'::jsonb; stock_name text; old_status text; item jsonb; shopping jsonb;
begin
 select m.role into role_name from public.tenant_memberships m where m.tenant_id=p_tenant and m.user_id=operator and m.active;
 if operator is null or coalesce(role_name,'') not in ('owner','manager','cashier') then raise exception 'Operador sem permissão'; end if;
 if coalesce(p_action,'') not in ('order_status','cancel_order','close_register','assign_courier','edit_order') then raise exception 'Operação não permitida'; end if;
 -- Same tenant lock as checkout; closes and cancellations cannot race a new sale.
 perform 1 from public.tenants where id=p_tenant for update;
 if p_action='close_register' then
   select max(closed_at) into cutoff from public.closures where tenant_id=p_tenant;
   select array_agg(id order by id),coalesce(sum(total),0),count(*) into ids,gross,n
     from public.orders where tenant_id=p_tenant and closure_id is null and status not in ('recusado','cancelado')
     and (cutoff is null or created_at>cutoff);
   if n=0 then raise exception 'Caixa sem pedidos para fechar'; end if;
   discount_value:=coalesce((p_payload->>'discount')::numeric,0);
   expected:=(p_payload->>'grossTotal')::numeric;
   if discount_value<0 or discount_value>gross then raise exception 'Desconto de fechamento inválido'; end if;
   if expected is null or expected<>gross or (p_payload->>'ordersCount')::integer is distinct from n then
     raise exception 'Caixa mudou durante a conferência. Atualize os pedidos e confira novamente';
   end if;
   closed_time:=clock_timestamp();
   select coalesce(jsonb_agg(jsonb_build_object('ingredientName',name,'consumedQty',0,'unit',unit,'currentStock',qty,'minStock',min_qty,'suggestedBuy',greatest(0,min_qty-qty)) order by qty,name),'[]'::jsonb)
    into shopping from public.inventory where tenant_id=p_tenant and (qty<min_qty or qty<=0);
   insert into public.closures(tenant_id,opened_at,closed_at,date_label,gross_total,discount,net_total,orders_count,by_payment,by_origin_count,by_origin_totals,product_breakdown,shopping_report)
    values(p_tenant,coalesce(cutoff,(select min(created_at) from public.orders where id=any(ids))),closed_time,to_char(closed_time at time zone 'America/Sao_Paulo','DD/MM/YYYY'),gross,discount_value,gross-discount_value,n,
    (select coalesce(jsonb_object_agg(payment,amount),'{}'::jsonb) from (select payment,sum(total) amount from public.orders where id=any(ids) group by payment) p),
    (select coalesce(jsonb_object_agg(origin,amount),'{}'::jsonb) from (select origin,count(*) amount from public.orders where id=any(ids) group by origin) p),
    (select coalesce(jsonb_object_agg(origin,amount),'{}'::jsonb) from (select origin,sum(total) amount from public.orders where id=any(ids) group by origin) p),
    (select coalesce(jsonb_agg(jsonb_build_object('name',name,'qty',qty,'total',amount) order by amount desc),'[]'::jsonb) from
       (select it->>'name' name,sum((it->>'qty')::numeric) qty,sum((it->>'qty')::numeric*(it->>'price')::numeric) amount from public.orders, jsonb_array_elements(items) it where id=any(ids) group by it->>'name') b),shopping)
    returning * into c;
   update public.orders set closure_id=c.id where tenant_id=p_tenant and id=any(ids);
   insert into public.operation_audit(tenant_id,operator_id,action,record_id,details) values(p_tenant,operator,'close_register',c.id,jsonb_build_object('ordersCount',n,'grossTotal',gross,'discount',discount_value));
   return to_jsonb(c);
 end if;
 select * into o from public.orders where tenant_id=p_tenant and id=p_id for update;
 if not found then raise exception 'Pedido não encontrado'; end if;
 old_status:=o.status;
 if p_action='edit_order' then
   if (p_payload-'expectedUpdated'-'lines'-'payment')<>'{}'::jsonb then raise exception 'Campos de alteração inválidos'; end if;
   if nullif(p_payload->>'expectedUpdated','') is null or (p_payload->>'expectedUpdated')::timestamptz is distinct from o.updated_at then raise exception 'Pedido atualizado em outro terminal. Reabra e confira antes de salvar'; end if;
   select max(closed_at) into cutoff from public.closures where tenant_id=p_tenant;
   if o.closure_id is not null or (cutoff is not null and o.created_at<=cutoff) then raise exception 'Pedido em período fechado. Registre um ajuste financeiro separado'; end if;
   if o.status in('recusado','cancelado') then raise exception 'Pedido cancelado não permite alteração'; end if;
   if jsonb_typeof(p_payload->'lines') is distinct from 'array' or jsonb_array_length(p_payload->'lines')<>jsonb_array_length(o.items) then raise exception 'Lista de itens inválida'; end if;
   if coalesce(p_payload->>'payment','') not in('Dinheiro','Pix','Cartão') then raise exception 'Forma de pagamento inválida'; end if;
   if exists(select 1 from jsonb_array_elements(o.items) it where not it ? 'stockDeductions' or coalesce((it->>'qty')::numeric,0)<=0) then raise exception 'Pedido antigo sem consumo registrado. Confira o estoque antes de alterar'; end if;
   if (select count(distinct (it->>'index')::int) from jsonb_array_elements(p_payload->'lines') it)<>jsonb_array_length(o.items) then raise exception 'Índices de itens repetidos'; end if;
   new_items:='[]'::jsonb;
   for edit_line in select value from jsonb_array_elements(p_payload->'lines') loop
    if (edit_line-'index'-'qty'-'notes')<>'{}'::jsonb or not edit_line ? 'qty' or not edit_line ? 'index' or not edit_line ? 'notes' then raise exception 'Item de alteração inválido'; end if;
    item_index:=(edit_line->>'index')::int;new_qty:=(edit_line->>'qty')::numeric;
    if item_index<0 or item_index>=jsonb_array_length(o.items) or new_qty is null or new_qty<0 or new_qty>99 or trunc(new_qty)<>new_qty or length(edit_line->>'notes')>500 then raise exception 'Quantidade ou observação inválida'; end if;
    item:=o.items->item_index;
    if new_qty>0 then
     select coalesce(jsonb_object_agg(key,to_jsonb(value::numeric*new_qty/(item->>'qty')::numeric)),'{}'::jsonb) into new_deductions from jsonb_each_text(item->'stockDeductions');
     new_items:=new_items||jsonb_build_array(item||jsonb_build_object('qty',new_qty,'notes',edit_line->>'notes','stockDeductions',new_deductions));
    end if;
   end loop;
   if jsonb_array_length(new_items)=0 then raise exception 'Mantenha um item ou use o cancelamento do pedido'; end if;
   select round(sum((it->>'price')::numeric*(it->>'qty')::numeric),2) into new_subtotal from jsonb_array_elements(new_items) it;
   if new_subtotal<o.discount then raise exception 'Subtotal menor que o desconto. Revise o benefício antes de alterar'; end if;
   new_total:=new_subtotal-o.discount+o.delivery_fee;
   -- Both maps store total consumption per line, not per unit. Consume only the delta.
   for stock_code,restored_qty in
    with previous as(select d.key,sum(d.value::numeric) amount from jsonb_array_elements(o.items) it cross join lateral jsonb_each_text(it->'stockDeductions') d group by d.key),
    upcoming as(select d.key,sum(d.value::numeric) amount from jsonb_array_elements(new_items) it cross join lateral jsonb_each_text(it->'stockDeductions') d group by d.key)
    select coalesce(a.key,b.key),coalesce(b.amount,0)-coalesce(a.amount,0) from previous a full join upcoming b using(key) order by 1
   loop
    update public.inventory set qty=qty-restored_qty where tenant_id=p_tenant and code=stock_code and (restored_qty<=0 or qty>=restored_qty);
    if not found then raise exception 'Estoque insuficiente ou ingrediente indisponível: %',stock_code; end if;
   end loop;
   insert into public.operation_audit(tenant_id,operator_id,action,record_id,details) values(p_tenant,operator,'edit_order',o.id,jsonb_build_object('previousItems',o.items,'items',new_items,'previousTotal',o.total,'total',new_total,'previousPayment',o.payment,'payment',p_payload->>'payment'));
   if o.customer_id is not null then update public.customers set total_spent=greatest(0,total_spent+new_total-o.total) where id=o.customer_id and tenant_id=p_tenant;end if;
   update public.orders set items=new_items,subtotal=new_subtotal,total=new_total,payment=p_payload->>'payment' where tenant_id=p_tenant and id=o.id returning * into o;
   return to_jsonb(o);
 end if;
 if p_action='assign_courier' then
   if o.delivery_type is distinct from 'entrega' then raise exception 'Pedido não é uma entrega'; end if;
   if o.status in ('recusado','cancelado') then raise exception 'Pedido cancelado não permite atribuir entregador'; end if;
   if not p_payload ? 'expectedMotoboyId' or (p_payload-'motoboyId'-'expectedMotoboyId')<>'{}'::jsonb then raise exception 'Informe o vínculo atual para alterar o motoboy'; end if;
   if coalesce(o.motoboy_id::text,'')<>coalesce(p_payload->>'expectedMotoboyId','') then raise exception 'O motoboy mudou em outro terminal. Atualize o pedido e tente novamente'; end if;
   if nullif(p_payload->>'motoboyId','') is not null then
     select * into courier from public.motoboys where tenant_id=p_tenant and id=(p_payload->>'motoboyId')::uuid and active;
     if not found then raise exception 'Motoboy não encontrado ou inativo'; end if;
   end if;
   if o.motoboy_id is not distinct from courier.id and o.motoboy_name is not distinct from courier.name then return to_jsonb(o); end if;
   insert into public.operation_audit(tenant_id,operator_id,action,record_id,details)
    values(p_tenant,operator,'assign_courier',o.id,jsonb_build_object('previousMotoboyId',o.motoboy_id,'previousMotoboyName',o.motoboy_name,'motoboyId',courier.id,'motoboyName',courier.name));
   update public.orders set motoboy_id=courier.id,motoboy_name=courier.name,
    motoboy_assigned_at=case when courier.id is not null then coalesce(motoboy_assigned_at,clock_timestamp()) else motoboy_assigned_at end
    where id=o.id returning * into o;
   return to_jsonb(o);
 end if;
 if p_action='cancel_order' then
   if o.status in ('recusado','cancelado') then return jsonb_build_object('success',true,'orderId',o.id,'deletedId',o.id,'status',o.status,'restoredItems',restored,'replayed',true); end if;
   select max(closed_at) into cutoff from public.closures where tenant_id=p_tenant;
   if o.closure_id is not null or (cutoff is not null and o.created_at<=cutoff) then raise exception 'Comanda já pertence a um fechamento. Registre o ajuste financeiro antes de cancelar'; end if;
   if exists(select 1 from jsonb_array_elements(o.items) it where not it ? 'stockDeductions') then raise exception 'Pedido antigo sem registro de consumo. Confira o estoque manualmente antes do cancelamento'; end if;
   for stock_code,restored_qty in select d.key,sum(d.value::numeric) from jsonb_array_elements(o.items) it cross join lateral jsonb_each_text(it->'stockDeductions') d group by d.key order by d.key loop
     if restored_qty<=0 then raise exception 'Consumo de estoque inválido'; end if;
     update public.inventory set qty=qty+restored_qty where tenant_id=p_tenant and inventory.code=stock_code returning name into stock_name;
     if not found then raise exception 'Ingrediente do pedido não encontrado no estoque'; end if;
     restored:=restored||jsonb_build_array(jsonb_build_object('name',stock_name,'restoredQty',restored_qty));
   end loop;
   update public.orders set status='recusado',payment_details=payment_details||jsonb_build_object('cancelledAt',clock_timestamp(),'cancelledBy',operator) where id=o.id;
   if o.customer_id is not null then
    update public.customers set total_orders=greatest(0,total_orders-1),total_spent=greatest(0,total_spent-o.total) where tenant_id=p_tenant and id=o.customer_id;
   end if;
   insert into public.operation_audit(tenant_id,operator_id,action,record_id,details) values(p_tenant,operator,'cancel_order',o.id,jsonb_build_object('previousStatus',old_status,'restoredItems',restored,'reason',left(coalesce(p_payload->>'reason',''),200)));
   return jsonb_build_object('success',true,'orderId',o.id,'deletedId',o.id,'status','recusado','restoredItems',restored);
 end if;
 status_new:=p_payload->>'status';
 if coalesce(status_new,'') not in ('aceito','em preparo','pronto','concluído') then raise exception 'Status de pedido inválido'; end if;
 if o.status in ('recusado','cancelado') then raise exception 'Pedido cancelado não pode ser reaberto sem nova venda'; end if;
 if (p_payload-'status'-'motoboyId'-'motoboyName')<>'{}'::jsonb then raise exception 'Alteração de valores do pedido não permitida'; end if;
 if nullif(p_payload->>'motoboyId','') is not null then
   select * into courier from public.motoboys where tenant_id=p_tenant and id=(p_payload->>'motoboyId')::uuid and active;
   if not found then raise exception 'Motoboy não encontrado ou inativo'; end if;
 end if;
 update public.orders set status=status_new,motoboy_id=coalesce(courier.id,motoboy_id),motoboy_name=coalesce(courier.name,motoboy_name),motoboy_assigned_at=case when status_new='pronto' and o.delivery_type='entrega' and coalesce(courier.id,o.motoboy_id) is not null and (o.motoboy_id is null or old_status is distinct from 'pronto') then clock_timestamp() when courier.id is not null then coalesce(motoboy_assigned_at,clock_timestamp()) else motoboy_assigned_at end where id=o.id returning * into o;
 insert into public.operation_audit(tenant_id,operator_id,action,record_id,details) values(p_tenant,operator,'order_status',o.id,jsonb_build_object('from',old_status,'to',status_new,'motoboyId',courier.id));
 return to_jsonb(o);
end $function$
;
CREATE OR REPLACE FUNCTION public.customer_whatsapp_api(p_tenant uuid, p_action text, p_data jsonb DEFAULT '{}'::jsonb, p_token text DEFAULT ''::text, p_operator uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$declare c uuid;o app_private.wa_otps;cfg jsonb;sid uuid;oid uuid;token text;result jsonb;e app_private.wa_outbox;ph text;bdate date;tracked public.orders;current_phase text;begin
 if p_action in('status','worker_config','admin_status','configure','webhook_config') then
 select decrypted_secret::jsonb into cfg from vault.decrypted_secrets where id=(select secret_id from app_private.wa_connections where tenant_id=p_tenant);
 if p_action='status' then return jsonb_build_object('ready',coalesce((select enabled from app_private.wa_connections where tenant_id=p_tenant),false));end if;
 if p_action='worker_config' then if not exists(select 1 from app_private.wa_connections where tenant_id=p_tenant and enabled and worker_secret=p_token) then raise exception 'Worker não autorizado';end if;return cfg;end if;
 if p_action='webhook_config' then return coalesce(cfg,'{}');end if;
 if not exists(select 1 from public.tenant_memberships where tenant_id=p_tenant and user_id=p_operator and active and role='owner') then raise exception 'Apenas o proprietário pode configurar o WhatsApp';end if;
 if p_action='configure' then
 cfg:=coalesce(cfg,'{}')||(p_data-'enabled');select secret_id into sid from app_private.wa_connections where tenant_id=p_tenant;
 if sid is null then sid:=vault.create_secret(cfg::text);insert into app_private.wa_connections(tenant_id,secret_id,enabled) values(p_tenant,sid,coalesce((p_data->>'enabled')::boolean,false));else perform vault.update_secret(sid,cfg::text);update app_private.wa_connections set enabled=coalesce((p_data->>'enabled')::boolean,false) where tenant_id=p_tenant;end if;end if;
 return jsonb_build_object('ready',coalesce((select enabled from app_private.wa_connections where tenant_id=p_tenant),false),'configured',cfg is not null,'phoneNumberId',cfg->>'phoneNumberId','wabaId',cfg->>'wabaId','apiVersion',cfg->>'apiVersion','otpTemplate',cfg->>'otpTemplate','orderTemplate',cfg->>'orderTemplate','birthdayTemplate',cfg->>'birthdayTemplate','verifyToken',cfg->>'verifyToken','recent',coalesce((select jsonb_agg(x) from(select kind,state,created_at,sent_at,last_error from app_private.wa_outbox where tenant_id=p_tenant order by created_at desc limit 30)x),'[]'::jsonb));end if;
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
 with rows as(select q.id from app_private.wa_outbox q where tenant_id=p_tenant and state='pending' and available_at<=now() and (p_data->>'dedupe' is null or q.dedupe=p_data->>'dedupe') order by created_at for update skip locked limit 10),upd as(update app_private.wa_outbox q set state=case when (q.kind='otp' and q.created_at<now()-interval '5 minutes') or (q.kind<>'otp' and q.created_at<now()-interval '24 hours') or (q.kind<>'otp' and not exists(select 1 from public.customers c where c.id=q.customer_id and c.tenant_id=q.tenant_id and c.portal_deleted_at is null and c.phone_verified_at is not null and case when q.kind='birthday' then c.whatsapp_marketing else (c.whatsapp_updates or exists(select 1 from public.orders ord where ord.id::text=q.payload->>'orderId' and ord.tenant_id=q.tenant_id and app_private.wa_phone(ord.customer_phone)=app_private.wa_phone(c.phone) and coalesce((ord.payment_details->>'whatsappTracking')::boolean,false))) end)) then 'cancelled' else 'processing' end,attempts=q.attempts+1,available_at=now() from rows where q.id=rows.id returning q.*) select coalesce(jsonb_agg(to_jsonb(upd)) filter(where state='processing'),'[]'::jsonb) into result from upd;return result;end if;
 if p_action='ack' then
 select * into e from app_private.wa_outbox where tenant_id=p_tenant and id=(p_data->>'id')::uuid and state='processing' for update;if e.id is null then return '{}';end if;
 update app_private.wa_outbox set state='sent',sent_at=now(),provider_id=p_data->>'providerId',payload=case when kind='otp' then '{}'::jsonb else payload end,last_error=null where id=e.id;
 if e.kind='birthday' then update public.campaigns set active=true,sent_at=now(),expires_at=now()+interval '72 hours' where id=(e.payload->>'campaignId')::uuid and tenant_id=p_tenant and not used and exists(select 1 from public.customers where id=e.customer_id and portal_deleted_at is null);end if;return '{}';end if;
 if p_action='failure' then update app_private.wa_outbox set state=case when p_data->>'state'='pending' and attempts<5 then 'pending' when p_data->>'state'='uncertain' then 'uncertain' else 'failed' end,available_at=now()+make_interval(secs=>least(3600,60*power(2,attempts)::int)),last_error=left(p_data->>'error',160) where tenant_id=p_tenant and id=(p_data->>'id')::uuid and state='processing';return '{}';end if;
 if p_action='delivery' then update app_private.wa_outbox set state=case when state='read' then 'read' when state='delivered' and p_data->>'state'='sent' then 'delivered' else p_data->>'state' end where tenant_id=p_tenant and provider_id=p_data->>'providerId' and p_data->>'state' in('sent','delivered','read','failed');return '{}';end if;
 if p_action='unsubscribe' then update public.orders set payment_details=payment_details||jsonb_build_object('whatsappTracking',false) where tenant_id=p_tenant and app_private.wa_phone(customer_phone)=app_private.wa_phone(p_data->>'phone') and coalesce((payment_details->>'whatsappTracking')::boolean,false);update public.customers set whatsapp_updates=false,whatsapp_marketing=false where tenant_id=p_tenant and app_private.wa_phone(phone)=app_private.wa_phone(p_data->>'phone');return '{}';end if;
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
 raise exception 'Ação indisponível';end$function$
;
