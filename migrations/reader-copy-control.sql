alter table lecture_private.reader_accounts add column if not exists copy_disabled boolean not null default false;
CREATE OR REPLACE FUNCTION lecture_private.admin_reader_accounts()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not lecture_private.is_admin() then raise exception 'access_denied';end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
 select a.id,a.login,a.label,a.active,a.max_browsers,a.created_at,a.pause_bypass,a.copy_disabled,
 (select count(*) from lecture_private.reader_bindings b where b.account_id=a.id and b.active) as browser_count,
 coalesce((select jsonb_agg(to_jsonb(y) order by y.created_at) from (
  select b.id,b.active,b.created_at,b.last_seen,b.last_browser,
   (select count(*) from lecture_private.reader_binding_ips i where i.binding_id=b.id) as ip_count,
   coalesce((select jsonb_agg(to_jsonb(z) order by z.last_seen desc) from (select ip,first_seen,last_seen from lecture_private.reader_binding_ips i where i.binding_id=b.id order by last_seen desc limit 100) z),'[]'::jsonb) as ips
  from lecture_private.reader_bindings b where b.account_id=a.id
 ) y),'[]'::jsonb) as browsers
 from lecture_private.reader_accounts a) x),'[]'::jsonb);
end;$function$;
CREATE OR REPLACE FUNCTION lecture_private.reader_access_status()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 h jsonb:=coalesce(nullif(current_setting('request.headers',true),'')::jsonb,'{}');
 client text:=substring(h->>'x-client-info' from 8);
 reader_session record;
begin
 if auth.uid() is null then return jsonb_build_object('allowed',false); end if;
 if lecture_private.is_admin() then return jsonb_build_object('allowed',true,'admin',true); end if;

 select a.active as account_active,b.active as binding_active,s.revoked_reason,s.expires_at,a.copy_disabled
 into reader_session
 from lecture_private.reader_sessions s
 join lecture_private.reader_bindings b on b.id=s.binding_id
 join lecture_private.reader_accounts a on a.id=b.account_id
 where b.user_id=auth.uid()
 and b.browser_hash=encode(extensions.digest(split_part(client,'.',1),'sha256'),'hex')
 and s.token_hash=encode(extensions.digest(split_part(client,'.',2),'sha256'),'hex');

 if not found then return jsonb_build_object('allowed',false); end if;
 if not reader_session.account_active then return jsonb_build_object('allowed',false,'code','account_blocked'); end if;
 if reader_session.revoked_reason is not null then return jsonb_build_object('allowed',false,'code',reader_session.revoked_reason); end if;
 if not reader_session.binding_active then return jsonb_build_object('allowed',false,'code','signed_out'); end if;
 if reader_session.expires_at<=now() then return jsonb_build_object('allowed',false,'code','expired'); end if;
 if not lecture_private.session_allowed() then return jsonb_build_object('allowed',false,'code','denied'); end if;
 return jsonb_build_object('allowed',true,'copy_disabled',reader_session.copy_disabled,'remaining_ms',floor(extract(epoch from (reader_session.expires_at-now()))*1000));
end;
$function$;
create or replace function public.admin_set_reader_copy_disabled(p_id uuid,p_disabled boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not lecture_private.is_admin() then raise exception 'access_denied'; end if;
 if p_disabled is null then raise exception 'invalid_copy_setting'; end if;
 update lecture_private.reader_accounts set copy_disabled=p_disabled where id=p_id;
 if not found then raise exception 'account_not_found'; end if;
end $$;
revoke all on function public.admin_set_reader_copy_disabled(uuid,boolean) from public,anon;
grant execute on function public.admin_set_reader_copy_disabled(uuid,boolean) to authenticated;
