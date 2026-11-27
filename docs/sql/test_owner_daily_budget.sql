-- Transaction-only fixtures: no production identity, PIN or budget is changed.
begin;
do $test$
declare
 tenant uuid:=gen_random_uuid(); other_tenant uuid:=gen_random_uuid(); actor uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid();
 current_day date:=(now() at time zone 'America/Sao_Paulo')::date-case when (now() at time zone 'America/Sao_Paulo')::time<time '03:00' then 1 else 0 end;
 data jsonb; result jsonb; captured jsonb; previous_day date:=current_day-1;
begin
 data:=jsonb_build_object('roles',jsonb_build_object('chapeiro',100,'atendente',80,'motoboy',60,'cozinha',70),'supplies',(select jsonb_agg(jsonb_build_object('name','','amount',null)) from generate_series(1,5)),'expectedProfit',200);
 if not app_private.valid_shift_budget(data) then raise exception 'Valid budget rejected'; end if;
 if app_private.valid_shift_budget(jsonb_set(data,'{expectedProfit}','-1')) or app_private.valid_shift_budget(jsonb_set(data,'{roles,chapeiro}','1.001')) then raise exception 'Invalid money accepted'; end if;
 if app_private.valid_shift_budget(jsonb_set(data,'{supplies}','[]')) then raise exception 'Missing supply spaces accepted'; end if;
 begin perform public.owner_shift_budget(tenant,current_day,'read');raise exception 'Unauthorized access accepted';exception when insufficient_privilege then null;end;
 insert into auth.users(id,email,created_at,updated_at) values(actor,'budget-rollback-'||actor::text||'@example.invalid',now(),now());
 insert into public.tenants(id,slug,display_name,status) values(tenant,'budget-rollback-'||tenant::text,'Rollback fixture','ACTIVE'),(other_tenant,'budget-other-'||other_tenant::text,'Other rollback fixture','ACTIVE');
 insert into public.tenant_memberships(tenant_id,user_id,role) values(tenant,actor,'owner');
 insert into auth.sessions(id,user_id,created_at,updated_at) values(sid,actor,now(),now());
 insert into app_private.owner_pin_credentials(tenant_id,user_id,pin_hash) values(tenant,actor,'inert-rollback-fixture');
 insert into app_private.owner_pin_sessions(tenant_id,user_id,session_id,revision,expires_at) values(tenant,actor,sid,1,now()+interval '5 minutes');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'session_id',sid,'role','authenticated')::text,true);
 result:=public.owner_shift_budget(tenant,current_day,'save',data,0);
 if (result->>'revision')::int<>1 or result->'data'<>data then raise exception 'Save failed'; end if;
 if public.owner_shift_budget(tenant,current_day,'read')->'data'<>data then raise exception 'Read round trip failed'; end if;
 begin perform public.owner_shift_budget(tenant,current_day,'save',data,0);raise exception 'Stale revision accepted';exception when serialization_failure then null;end;
 result:=public.owner_shift_budget(tenant,current_day,'save',jsonb_set(data,'{expectedProfit}','300'),1);
 if (result->>'revision')::int<>2 then raise exception 'Revision did not increment'; end if;
 begin perform public.owner_shift_budget(other_tenant,current_day,'read');raise exception 'Cross-tenant read accepted';exception when insufficient_privilege then null;end;
 begin perform public.owner_shift_budget(other_tenant,current_day,'save',data,0);raise exception 'Cross-tenant write accepted';exception when insufficient_privilege then null;end;
 begin perform public.owner_shift_budget(tenant,current_day-1,'save',data,0);raise exception 'Closed shift edit accepted';exception when invalid_parameter_value then null;end;
 if has_table_privilege('authenticated','app_private.owner_shift_budgets','insert') or has_table_privilege('anon','app_private.owner_shift_budgets','select') or has_function_privilege('anon','public.owner_shift_budget(uuid,date,text,jsonb,integer)','execute') then raise exception 'Budget API grants too broad';end if;
 -- Closed day snapshots retain the original budget, not a later recomputation.
 insert into app_private.owner_shift_budgets(tenant_id,day,data,updated_by) values(tenant,previous_day,data,actor) on conflict(tenant_id,day) do update set data=excluded.data;
 insert into app_private.owner_shift_config(tenant_id,starts_on) values(tenant,previous_day);
 perform app_private.archive_owner_shifts();
 select payload->'budget'->'data' into captured from public.owner_shift_archives where tenant_id=tenant and day=previous_day;
 if captured is distinct from data then raise exception 'Budget missing from archive';end if;
 update app_private.owner_shift_budgets b set data=jsonb_set(b.data,'{expectedProfit}','999') where tenant_id=tenant and day=previous_day;
 perform app_private.archive_owner_shifts();
 if (select payload->'budget'->'data' from public.owner_shift_archives where tenant_id=tenant and day=previous_day) is distinct from captured then raise exception 'Archived budget was mutated';end if;
end $test$;
rollback;
