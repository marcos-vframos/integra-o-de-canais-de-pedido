create or replace function app_private.cash_payment_details(p_method text,p_details jsonb,p_total numeric) returns jsonb language plpgsql immutable set search_path='' as $$
declare details jsonb:=case when jsonb_typeof(p_details)='object' then p_details else '{}'::jsonb end; amount numeric; raw text;
begin
 raw:=nullif(details->>'changeFor','');details:=details-'changeFor'-'changeDue';
 if p_method<>'Dinheiro' or raw is null then return details;end if;
 if length(raw)>12 or raw!~'^[0-9]+([.][0-9]{1,2})?$' then raise exception 'Forma de pagamento: valor recebido inválido.';end if;
 amount:=raw::numeric;if amount<p_total then raise exception 'Forma de pagamento: valor recebido menor que o total.';end if;
 return details||jsonb_build_object('changeFor',amount,'changeDue',round(amount-p_total,2));
end $$;
revoke all on function app_private.cash_payment_details(text,jsonb,numeric) from public,anon,authenticated;
do $$ declare definition text; old text:=$needle$v_payment,coalesce(p_payload->'paymentDetails','{}'::jsonb)||case$needle$;begin
 select pg_get_functiondef('public.checkout_finalize_order(uuid,jsonb,uuid)'::regprocedure) into definition;
 if position(old in definition)>0 then
  definition:=replace(definition,old,$replacement$v_payment,app_private.cash_payment_details(v_payment,p_payload->'paymentDetails',v_total)||case$replacement$);
 elsif position('app_private.cash_payment_details(v_payment' in definition)=0 then raise exception 'Unexpected checkout definition';end if;
 if position($needle$'paymentDetails',v_order.payment_details$needle$ in definition)=0 then definition:=replace(definition,$needle$'payment',v_order.payment,$needle$,$replacement$'paymentDetails',v_order.payment_details,'payment',v_order.payment,$replacement$);end if;
 if position($needle$'paymentDetails',v_existing.payment_details$needle$ in definition)=0 then definition:=replace(definition,$needle$'payment',v_existing.payment,$needle$,$replacement$'paymentDetails',v_existing.payment_details,'payment',v_existing.payment,$replacement$);end if;
 execute definition;
end $$;
