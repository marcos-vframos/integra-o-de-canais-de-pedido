-- Preserve source snapshots and business records. Extend only future analytics snapshots.
create or replace function app_private.nexo_capture_order()
returns trigger language plpgsql security definer set search_path='' as $$
declare row_data public.orders;
begin
 row_data:=case when tg_op='DELETE' then old else new end;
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
   'integration_test',coalesce((row_data.payment_details->>'integrationTest')::boolean,false)
  ));
 end if;
 return case when tg_op='DELETE' then old else new end;
end $$;
revoke all on function app_private.nexo_capture_order() from public,anon,authenticated;
