-- Authorize until an explicit panel exit or the authenticated session is revoked.
-- No PIN/token is stored by the UI; reload restores only the tab's non-secret marker
-- and still validates owner role, auth.sessions and credential revision on the server.
do $migration$
declare definition text;
begin
 definition:=pg_get_functiondef('app_private.owner_pin_action(uuid,text,text,text)'::regprocedure);
 if strpos(definition,'if p_action=''status'' then return jsonb_build_object(''configured'',found,''unlocked'',app_private.owner_pin_open(p_tenant));end if;')=0 then raise exception 'Unexpected PIN function definition';end if;
 definition:=replace(definition,'if p_action=''status'' then return jsonb_build_object(''configured'',found,''unlocked'',app_private.owner_pin_open(p_tenant));end if;',
 'if p_action=''status'' then
   if app_private.owner_pin_open(p_tenant) then update app_private.owner_pin_sessions set expires_at=''infinity''::timestamptz where tenant_id=p_tenant and user_id=auth.uid() and session_id=sid;end if;
   return jsonb_build_object(''configured'',c.tenant_id is not null,''unlocked'',app_private.owner_pin_open(p_tenant));end if;');
 if strpos(definition,'sid,c.revision,now()+interval ''15 minutes''')=0 then raise exception 'Unexpected PIN unlock definition';end if;
 definition:=replace(definition,'sid,c.revision,now()+interval ''15 minutes''','sid,c.revision,''infinity''::timestamptz');
 definition:=replace(definition,'''validUntil'',now()+interval ''15 minutes''','''validUntil'',null');
 execute definition;
end $migration$;
