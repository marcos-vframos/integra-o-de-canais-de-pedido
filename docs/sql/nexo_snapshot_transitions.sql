-- Preserve source snapshots and business records. Extend only future analytics snapshots.
create or replace function app_private.nexo_capture_order()
returns trigger language plpgsql security definer set search_path='' as $$
declare row_data public.orders; event_at timestamptz:=clock_timestamp(); event_kind text; milestones jsonb:='[]'::jsonb;
begin
 row_data:=case when tg_op='DELETE' then old else new end;
 if tg_op='INSERT' then
  milestones:=jsonb_build_array(jsonb_build_object('external_id',row_data.id::text||':created','type','accepted','occurred_at',row_data.created_at));
 elsif tg_op='UPDATE' and old.status is distinct from new.status then
  event_kind:=case lower(new.status) when 'pedido aberto' then 'accepted' when 'em preparo' then 'grill' when 'pronto' then 'ready' when 'enviado' then 'dispatch' when 'concluído' then 'delivered' when 'concluido' then 'delivered' when 'cancelado' then 'cancelled' else null end;
  if event_kind is not null then milestones:=jsonb_build_array(jsonb_build_object('external_id',row_data.id::text||':'||event_at::text,'type',event_kind,'occurred_at',event_at)); end if;
 end if;
 if exists(select 1 from public.nexo_sync_config where tenant_id=row_data.tenant_id and enabled) then
  insert into public.nexo_sync_outbox(tenant_id,order_id,snapshot)
  values(row_data.tenant_id,row_data.id,jsonb_build_object(
   'id',row_data.id,'items',row_data.items,'subtotal',row_data.subtotal,
   'discount',row_data.discount,'delivery_fee',row_data.delivery_fee,'total',row_data.total,
   'status',case when tg_op='DELETE' then 'cancelado' else row_data.status end,
   'origin',row_data.origin,'delivery_type',row_data.delivery_type,
   'created_at',row_data.created_at,'updated_at',clock_timestamp(),
   'delivery_fee_region',row_data.delivery_fee_region,
   'customer_key',app_private.nexo_customer_key(row_data.tenant_id,row_data.customer_id,row_data.customer_phone),
   'analytics_economics',row_data.payment_details->'analytics_economics',
   'analytics_events',milestones,
   'integration_test',coalesce((row_data.payment_details->>'integrationTest')::boolean,false)
  ));
 end if;
 return case when tg_op='DELETE' then old else new end;
end $$;
revoke all on function app_private.nexo_capture_order() from public,anon,authenticated;
