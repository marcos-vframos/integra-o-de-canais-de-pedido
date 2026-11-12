-- Preserve the current checkout contract and add server validation for counter deliveries.
do $migration$
declare definition text;needle text:=$n$if v_origin='balcao' then$n$;
begin
 select pg_get_functiondef('public.checkout_finalize_order(uuid,jsonb,uuid)'::regprocedure) into definition;
 if position(needle in definition)=0 then raise exception 'Checkout structure changed: review delivery validation';end if;
 definition:=replace(definition,needle,$n$if v_origin='balcao' then
    if v_delivery not in ('entrega','retirada') then raise exception 'Tipo de entrega inválido';end if;
    if v_delivery='entrega' and (length(trim(coalesce(p_payload->>'customerName','')))<2 or length(v_digits)<10 or length(v_digits)>15 or length(trim(coalesce(p_payload->>'customerAddress','')))<5) then raise exception 'Informe nome, telefone com DDD e endereço completo para a entrega';end if;$n$);
 execute definition;
end $migration$;
