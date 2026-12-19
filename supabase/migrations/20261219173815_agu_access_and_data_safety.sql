-- No account, document, or analytics rows are deleted by applying this migration.

alter table lecture_private.writer_docs
  add column if not exists read_link_expires_at timestamptz,
  add column if not exists edit_link_expires_at timestamptz;

update lecture_private.writer_docs set read_link_expires_at=now()+interval '30 days'
where token is not null and read_link_expires_at is null;
update lecture_private.writer_docs set edit_link_expires_at=now()+interval '7 days'
where edit_key is not null and edit_link_expires_at is null;

create or replace function lecture_private.writer_link_expiry()
returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='INSERT' then
    new.read_link_expires_at:=case when new.token is not null then now()+interval '30 days' end;
    new.edit_link_expires_at:=case when new.edit_key is not null then now()+interval '7 days' end;
  else
    if new.token is distinct from old.token then
      new.read_link_expires_at:=case when new.token is not null then now()+interval '30 days' end;
    end if;
    if new.edit_key is distinct from old.edit_key then
      new.edit_link_expires_at:=case when new.edit_key is not null then now()+interval '7 days' end;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function lecture_private.writer_link_expiry() from public,anon,authenticated;
drop trigger if exists writer_link_expiry on lecture_private.writer_docs;
create trigger writer_link_expiry before insert or update of token,edit_key on lecture_private.writer_docs
  for each row execute function lecture_private.writer_link_expiry();

create or replace function lecture_private.writer_guest_access_allowed(p_reader uuid,p_admin uuid)
returns boolean language sql stable set search_path='' as $$
  select not coalesce((select paused from public.site_availability where id=1),false)
    and case when p_reader is not null then exists(
      select 1 from lecture_private.reader_accounts where id=p_reader and active
    ) when p_admin is not null then exists(
      select 1 from public.profiles where id=p_admin and is_admin and not blocked
    ) else false end
$$;
revoke all on function lecture_private.writer_guest_access_allowed(uuid,uuid) from public,anon,authenticated;

create or replace function public.writer_read_v1(link uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('title',d.title,'body',d.body)
  from lecture_private.writer_docs d
  where d.token=link and not d.trashed and d.read_link_expires_at>now()
    and lecture_private.writer_guest_access_allowed(d.reader_id,d.admin_id)
$$;
revoke all on function public.writer_read_v1(uuid) from public;
grant execute on function public.writer_read_v1(uuid) to anon,authenticated;

create or replace function public.writer_collab_v1(link uuid,op text,args jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare d lecture_private.writer_docs; who uuid;
begin
  if link is null then raise exception 'revoked'; end if;
  if op='sync' then
    select * into d from lecture_private.writer_docs w
      where w.edit_key=link and not w.trashed and w.edit_link_expires_at>now()
        and lecture_private.writer_guest_access_allowed(w.reader_id,w.admin_id);
    if not found then raise exception 'revoked'; end if;
    if d.rev=(args->>'rev')::int then return jsonb_build_object('rev',d.rev); end if;
    return jsonb_build_object('title',d.title,'body',d.body,'rev',d.rev,'author',d.author);
  elsif op='save' then
    select w.owner_id into who from lecture_private.writer_docs w
      where w.edit_key=link and not w.trashed and w.edit_link_expires_at>now()
        and lecture_private.writer_guest_access_allowed(w.reader_id,w.admin_id);
    if not found then raise exception 'revoked'; end if;
    perform pg_advisory_xact_lock(hashtext(who::text));
    select * into d from lecture_private.writer_docs w
      where w.edit_key=link and not w.trashed and w.edit_link_expires_at>clock_timestamp()
        and lecture_private.writer_guest_access_allowed(w.reader_id,w.admin_id) for update;
    if not found then raise exception 'revoked'; end if;
    if d.rev is distinct from (args->>'rev')::int then raise exception 'conflict'; end if;
    if (select coalesce(sum(octet_length(body)),0)+octet_length(args->>'body')>52428800
        from lecture_private.writer_docs where owner_id=who and id<>d.id) then raise exception 'quota'; end if;
    update lecture_private.writer_docs
      set title=args->>'title',body=args->>'body',author='Гость',rev=rev+1,modified=now()
      where id=d.id returning rev into d.rev;
    return jsonb_build_object('rev',d.rev);
  else raise exception 'denied'; end if;
end;
$$;
revoke all on function public.writer_collab_v1(uuid,text,jsonb) from public;
grant execute on function public.writer_collab_v1(uuid,text,jsonb) to anon,authenticated;

create or replace function public.writer_share_expiries(p_document uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r uuid:=lecture_private.current_reader_id(); who uuid;
begin
  select coalesce(r,case when lecture_private.is_admin() then auth.uid() end) into who;
  if who is null then raise exception 'denied'; end if;
  return (select jsonb_build_object('read',read_link_expires_at,'edit',edit_link_expires_at)
    from lecture_private.writer_docs where id=p_document and owner_id=who and not trashed);
end;
$$;
revoke all on function public.writer_share_expiries(uuid) from public,anon;
grant execute on function public.writer_share_expiries(uuid) to authenticated;

create or replace function public.admin_reader_deletion_summary(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not coalesce(lecture_private.is_admin(),false) then raise exception 'access_denied'; end if;
  if not exists(select 1 from lecture_private.reader_accounts where id=p_id) then raise exception 'account_confirmation_failed'; end if;
  return jsonb_build_object(
    'documents',(select count(*) from lecture_private.writer_docs where reader_id=p_id),
    'versions',(select count(*) from lecture_private.writer_versions v
       join lecture_private.writer_docs d on d.id=v.doc_id where d.reader_id=p_id),
    'has_vault',exists(select 1 from lecture_private.account_vault_v1 where reader_id=p_id),
    'has_pending_vault',exists(select 1 from lecture_private.vault_pending_v1 where reader_id=p_id)
  );
end;
$$;
revoke all on function public.admin_reader_deletion_summary(uuid) from public,anon;
grant execute on function public.admin_reader_deletion_summary(uuid) to authenticated;

create or replace function public.admin_delete_reader_account_confirmed(p_id uuid,p_login text,p_confirm_data boolean default false)
returns void language plpgsql security definer set search_path='' as $$
begin
  if not coalesce(lecture_private.is_admin(),false) then raise exception 'access_denied'; end if;
  perform 1 from lecture_private.reader_accounts where id=p_id and login=p_login for update;
  if not found then raise exception 'account_confirmation_failed'; end if;
  if not coalesce(p_confirm_data,false) and (
     exists(select 1 from lecture_private.writer_docs where reader_id=p_id)
     or exists(select 1 from lecture_private.account_vault_v1 where reader_id=p_id)
     or exists(select 1 from lecture_private.vault_pending_v1 where reader_id=p_id)) then
    raise exception 'confirm_account_data';
  end if;
  delete from lecture_private.reader_accounts where id=p_id and login=p_login;
end;
$$;
revoke all on function public.admin_delete_reader_account_confirmed(uuid,text,boolean) from public,anon;
grant execute on function public.admin_delete_reader_account_confirmed(uuid,text,boolean) to authenticated;

-- Old browser tabs cannot silently delete accounts with documents or a vault.
create or replace function public.admin_delete_reader_account(p_id uuid,p_login text)
returns void language plpgsql security invoker set search_path='' as $$
begin
  perform public.admin_delete_reader_account_confirmed(p_id,p_login,false);
end;
$$;
revoke all on function public.admin_delete_reader_account(uuid,text) from public,anon;
grant execute on function public.admin_delete_reader_account(uuid,text) to authenticated;

create or replace function public.admin_reset_visitors(p_confirmation text default ''::text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
  if not coalesce(lecture_private.is_admin(),false) then raise exception 'access_denied'; end if;
  if p_confirmation is null or p_confirmation not in ('','ОЧИСТИТЬ СТАТИСТИКУ','СБРОСИТЬ ПОСЕТИТЕЛЕЙ') then
    raise exception 'Введите ОЧИСТИТЬ СТАТИСТИКУ для подтверждения';
  end if;
  select jsonb_build_object('profiles',(select count(*) from public.profiles where not is_admin),
    'cards',(select count(distinct visitor_group) from public.devices),
    'events',(select count(*) from public.page_events),
    'presence',(select count(*) from public.device_presence_sessions),
    'requests',0,'ips',0,'snapshots',0,'bindings',0,'account_ips',0) into result;
  if p_confirmation='' then return result||jsonb_build_object('reset',false); end if;
  update public.devices set active_seconds=0,visit_count=0,view_count=0
    where active_seconds<>0 or visit_count<>0 or view_count<>0;
  delete from public.page_events where tableoid is not null;
  -- Leave browser bindings, access states, IPs, notes and notification records alone.
  return result||jsonb_build_object('reset',true,'scope','statistics_only');
end;
$$;
revoke all on function public.admin_reset_visitors(text) from public,anon;
grant execute on function public.admin_reset_visitors(text) to authenticated;

notify pgrst, 'reload schema';
