CREATE OR REPLACE FUNCTION lecture_private.admin_create_reader_account(p_login text, p_password text, p_label text DEFAULT ''::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare new_id uuid;login_name text:=lower(trim(coalesce(p_login,'')));
begin
 if not lecture_private.is_admin() then raise exception 'access_denied';end if;
 if login_name !~ '^[a-z0-9_.-]{1,16}$' then raise exception 'Логин: от 1 до 16 латинских букв, цифры, точка, дефис или подчёркивание.';end if;
 if char_length(coalesce(p_password,''))<1 or octet_length(p_password)>72 then raise exception 'Введите пароль длиной от 1 символа до 72 байт.';end if;
 insert into lecture_private.reader_accounts(login,label,password_hash) values(login_name,left(trim(coalesce(p_label,'')),100),extensions.crypt(p_password,extensions.gen_salt('bf',12))) returning id into new_id;
 return new_id;
exception when unique_violation then raise exception 'Этот логин уже существует.';
end;$function$;

CREATE OR REPLACE FUNCTION lecture_private.admin_update_reader_account(p_id uuid, p_action text, p_password text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not lecture_private.is_admin() then raise exception 'access_denied';end if;
 perform 1 from lecture_private.reader_accounts where id=p_id for update;
 if not found then raise exception 'Аккаунт не найден.';end if;
 if p_action='disable' then
  update lecture_private.reader_accounts set active=false where id=p_id;
  update lecture_private.reader_sessions set revoked_reason='account_blocked'
  where binding_id in (select id from lecture_private.reader_bindings where account_id=p_id)
    and expires_at>now() and revoked_reason is null;
 elsif p_action='enable' then update lecture_private.reader_accounts set active=true where id=p_id;
 elsif p_action in ('reset_browser','password','sign_out') then
  if p_action='password' then
   if (select pause_bypass from lecture_private.reader_accounts where id=p_id) and (char_length(coalesce(p_password,''))<12 or p_password !~ '[A-Za-z]' or p_password !~ '[0-9]') then raise exception 'Для специального доступа нужен пароль от 12 символов с буквами и цифрами.'; end if;
   if char_length(coalesce(p_password,''))<1 or octet_length(p_password)>72 then raise exception 'Введите пароль длиной от 1 символа до 72 байт.';end if;
   update lecture_private.reader_accounts set password_hash=extensions.crypt(p_password,extensions.gen_salt('bf',12)) where id=p_id;
  end if;
  update lecture_private.reader_sessions
  set revoked_reason=case when p_action='password' then 'password_changed' else 'signed_out' end
  where binding_id in (select id from lecture_private.reader_bindings where account_id=p_id)
    and expires_at>now() and revoked_reason is null;
  if p_action<>'sign_out' then
   update lecture_private.reader_bindings set active=false where account_id=p_id and active;
   delete from lecture_private.reader_login_limits where key=encode(extensions.digest('login:'||(select login from lecture_private.reader_accounts where id=p_id),'sha256'),'hex');
  end if;
 else raise exception 'Недопустимое действие.';end if;
end;$function$;
