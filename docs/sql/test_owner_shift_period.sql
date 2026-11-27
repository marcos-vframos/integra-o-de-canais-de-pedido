-- Isolated fixtures. All writes, including cron catch-up, are rolled back.
begin;
do $test$
declare tenant uuid:=gen_random_uuid(); other_tenant uuid:=gen_random_uuid(); actor uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid();
 pin text:=lpad((floor(random()*10000)::int)::text,4,'0'); result jsonb; snapshot jsonb; b record; effective date;
begin
 begin perform public.owner_shift_period(tenant);raise exception 'Anonymous schedule accepted';exception when insufficient_privilege then null;end;
 insert into auth.users(id,email,created_at,updated_at) values(actor,'period-rollback-'||actor::text||'@example.invalid',now(),now());
 insert into public.tenants(id,slug,display_name,status) values(tenant,'period-rollback-'||tenant::text,'Rollback period fixture','ACTIVE'),(other_tenant,'period-other-'||other_tenant::text,'Other rollback fixture','ACTIVE');
 insert into public.tenant_memberships(tenant_id,user_id,role) values(tenant,actor,'owner');
 insert into auth.sessions(id,user_id,created_at,updated_at) values(sid,actor,now(),now());
 insert into app_private.owner_pin_credentials(tenant_id,user_id,pin_hash) values(tenant,actor,extensions.crypt(pin,extensions.gen_salt('bf',4)));
 insert into app_private.owner_pin_sessions values(tenant,actor,sid,1,now()+interval '5 minutes');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'session_id',sid,'role','authenticated')::text,true);
 -- A refresh restores a still-authorized session; lock revokes it server-side.
 if not (public.owner_pin_action(tenant,'status')->>'unlocked')::boolean then raise exception 'Reload status lost unlock';end if;
 if not exists(select 1 from app_private.owner_pin_sessions where tenant_id=tenant and expires_at='infinity'::timestamptz) then raise exception 'Session still tied to page timer';end if;
 perform public.owner_pin_action(tenant,'lock');
 if app_private.owner_pin_open(tenant) then raise exception 'Exit did not lock';end if;
 perform public.owner_pin_action(tenant,'unlock',pin);
 if not app_private.owner_pin_open(tenant) then raise exception 'Unlock failed';end if;
 begin perform public.owner_shift_period(other_tenant);raise exception 'Cross-tenant read accepted';exception when insufficient_privilege then null;end;
 begin perform public.owner_shift_period(other_tenant,'save','23:58','23:59',0);raise exception 'Cross-tenant save accepted';exception when insufficient_privilege then null;end;
 result:=public.owner_shift_period(tenant,'save','23:58','23:59',0);
 if result->>'revision'<>'1' or result->'periods'->0->>'startTime'<>'23:58' then raise exception 'Schedule round trip failed';end if;
 effective:=(result->'periods'->0->>'day')::date;
 if (effective+time '23:58') at time zone 'America/Sao_Paulo'<=now() then raise exception 'Changed an already started shift';end if;
 begin perform public.owner_shift_period(tenant,'save','23:58','23:59',0);raise exception 'Stale revision accepted';exception when serialization_failure then null;end;
 begin perform public.owner_shift_period(tenant,'save','23:58','23:58',1);raise exception 'Zero period accepted';exception when invalid_parameter_value then null;end;
 begin perform public.owner_shift_period(tenant,'save','25:00','03:00',1);raise exception 'Invalid time accepted';exception when invalid_parameter_value then null;end;
 begin perform public.owner_shift_period(tenant,'save','00:01','00:02',1);raise exception 'Past or overlapping start accepted';exception when invalid_parameter_value then null;end;
 -- Deterministic custom boundaries, including a minute-precision same-day close.
 insert into app_private.owner_shift_periods values(tenant,'2026-01-01','08:15','18:45',actor,now());
 if app_private.current_shift_day(tenant,'2026-01-01T18:45:00-03:00')<>'2026-01-02' then raise exception 'Same-day close failed';end if;
 select * into b from app_private.shift_period_bounds(tenant,'2026-01-01');
 if b.finish<>'2026-01-01T18:45:00-03:00'::timestamptz then raise exception 'Minute boundary failed';end if;
 insert into app_private.owner_shift_periods values(tenant,'2026-01-02','18:30','05:45',actor,now());
 if app_private.current_shift_day(tenant,'2026-01-03T05:44:59-03:00')<>'2026-01-02' then raise exception 'Overnight previous day lost';end if;
 if app_private.current_shift_day(tenant,'2026-01-03T05:45:00-03:00')<>'2026-01-03' then raise exception 'Overnight close failed';end if;
 -- A same-day shift is captured on its own day, and its schedule is frozen.
 update app_private.owner_shift_config set starts_on=effective-2 where tenant_id=tenant;
 perform app_private.archive_owner_shifts();
 select payload into snapshot from public.owner_shift_archives where tenant_id=tenant and day=effective-2;
 if snapshot->'period'->>'startTime'<>'18:30' then raise exception 'Archived schedule missing';end if;
 update app_private.owner_shift_periods set start_time='19:30' where tenant_id=tenant and effective_day='2026-01-02';
 perform app_private.archive_owner_shifts();
 if (select payload from public.owner_shift_archives where tenant_id=tenant and day=effective-2) is distinct from snapshot then raise exception 'Archive reinterpreted';end if;
 if has_table_privilege('authenticated','app_private.owner_shift_periods','insert') or has_function_privilege('anon','public.owner_shift_period(uuid,text,text,text,integer)','execute') then raise exception 'Broad schedule grants';end if;
 update app_private.owner_pin_credentials set revision=revision+1 where tenant_id=tenant and user_id=actor;
 if app_private.owner_pin_open(tenant) then raise exception 'Credential change retained session';end if;
 perform public.owner_pin_action(tenant,'unlock',pin);
 delete from auth.sessions where id=sid;
 if app_private.owner_pin_open(tenant) then raise exception 'Revoked login retained owner access';end if;
end $test$;
rollback;
