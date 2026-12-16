CREATE OR REPLACE FUNCTION public.admin_reset_visitors(p_confirmation text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if not lecture_private.is_admin() then raise exception 'access_denied';end if;
 if p_confirmation not in ('','СБРОСИТЬ ПОСЕТИТЕЛЕЙ') or p_confirmation is null then raise exception 'Введите СБРОСИТЬ ПОСЕТИТЕЛЕЙ для подтверждения';end if;
 if p_confirmation<>'' then lock table public.profiles,public.devices,public.visitor_requests,public.visitor_admin_audit,lecture_private.reader_accounts in share row exclusive mode;end if;
 select jsonb_build_object('profiles',(select count(*) from public.profiles where not is_admin),'cards',(select count(distinct visitor_group) from public.devices),'requests',(select count(*) from public.visitor_requests),'events',(select count(*) from public.page_events),'snapshots',(select count(*) from public.device_snapshots),'ips',(select count(*) from public.device_ips),'bindings',(select count(*) from lecture_private.reader_bindings),'account_ips',(select count(*) from lecture_private.reader_binding_ips)) into result;
 if p_confirmation='' then return result||jsonb_build_object('reset',false);end if;
 delete from public.visitor_name_requirements where tableoid is not null;
 delete from public.visitor_requests where tableoid is not null;
 delete from public.device_presence_sessions where tableoid is not null;
 delete from public.page_events where tableoid is not null;
 delete from public.device_snapshots where tableoid is not null;
 delete from public.device_ips where tableoid is not null;
 delete from public.devices where tableoid is not null;
 delete from public.visitor_admin_audit where tableoid is not null;
 delete from lecture_private.reader_bindings where tableoid is not null;
 delete from lecture_private.reader_login_limits where tableoid is not null;
 update public.profiles set first_name='',last_name='',display_name='',blocked=false,access_state='unsubmitted',access_reason='',approved_at=null,last_seen=null,visitor_reset_at=clock_timestamp() where not is_admin;
 delete from public.user_notifications where user_id in (select id from public.profiles where not is_admin);
 return result||jsonb_build_object('reset',true);
end;$function$;
