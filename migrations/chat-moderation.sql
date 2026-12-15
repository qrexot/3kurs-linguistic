create table if not exists lecture_private.chat_room_rules (
  room uuid references lecture_private.chat_groups(id) on delete cascade,
  handle text not null references lecture_private.chat_members(handle) on delete cascade,
  mode text not null check (mode in ('mute','ban')),
  expires_at timestamptz,
  unique nulls not distinct (room,handle,mode)
);
alter table lecture_private.chat_room_rules enable row level security;
revoke all on lecture_private.chat_room_rules from public,anon,authenticated;

create table if not exists lecture_private.chat_moderation_log (
  id bigint generated always as identity primary key,
  room uuid,
  actor uuid not null,
  action text not null,
  target text,
  count integer,
  reason text,
  created_at timestamptz not null default now()
);
alter table lecture_private.chat_moderation_log enable row level security;
revoke all on lecture_private.chat_moderation_log from public,anon,authenticated;
create index if not exists chat_moderation_room_revision on lecture_private.chat_moderation_log(room,id desc) where action in ('delete','clear');

create or replace function lecture_private.check_chat_room_rule(p_room uuid,p_handle text,p_writing boolean)
returns void language plpgsql stable security definer set search_path='' as $$
begin
  if exists(select from lecture_private.chat_room_rules r where r.room is not distinct from p_room and r.handle=p_handle
    and r.mode='ban' and (r.expires_at is null or r.expires_at>now())) then raise exception 'room_banned'; end if;
  if p_writing and exists(select from lecture_private.chat_room_rules r where r.room is not distinct from p_room and r.handle=p_handle
    and r.mode='mute' and (r.expires_at is null or r.expires_at>now())) then raise exception 'room_muted'; end if;
end $$;
revoke all on function lecture_private.check_chat_room_rule(uuid,text,boolean) from public,anon,authenticated;

create or replace function public.admin_moderation_rooms()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not lecture_private.is_admin() then raise exception 'access_denied'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'title',g.title) order by lower(g.title),g.id) from lecture_private.chat_groups g),'[]'::jsonb);
end $$;

create or replace function public.admin_moderation_read(p_room uuid, p_before text default null,p_handle text default '')
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not lecture_private.is_admin() then raise exception 'access_denied'; end if;
 if p_room is not null and not exists(select from lecture_private.chat_groups g where g.id=p_room) then raise exception 'unknown_room'; end if;
 return jsonb_build_object(
 'posts',coalesce((select jsonb_agg(to_jsonb(p) order by p.seq desc) from (
  select c.id::text id,c.id seq,c.sender,c.body,c.sent_at from lecture_private.chat_posts c
  where c.recipient is null and c.group_id is not distinct from p_room
    and (p_before is null or c.id<p_before::bigint)
  order by c.id desc limit 51
 ) p),'[]'::jsonb),
 'members',coalesce((select jsonb_agg(to_jsonb(m) order by m.handle) from (
  select c.handle, exists(select from lecture_private.chat_room_rules r where r.handle=c.handle and r.room is not distinct from p_room and r.mode='ban' and (r.expires_at is null or r.expires_at>now())) banned,
  exists(select from lecture_private.chat_room_rules r where r.handle=c.handle and r.room is not distinct from p_room and r.mode='mute' and (r.expires_at is null or r.expires_at>now())) muted
  from lecture_private.chat_members c
  where c.account_id is not null and (p_room is null or exists(select from lecture_private.chat_roster cr where cr.group_id=p_room and cr.handle=c.handle))
    and strpos(c.handle,lower(left(trim(coalesce(p_handle,'')),20)))>0
  order by c.handle limit 50
 ) m),'[]'::jsonb));
end $$;

create or replace function public.admin_moderation_action(p_room uuid,p_action text,p_post text default null,p_target text default null,p_minutes integer default null,p_reason text default null)
returns integer language plpgsql security definer set search_path='' as $$
declare n integer:=0; label text; account uuid; until_at timestamptz; note text:=left(trim(coalesce(p_reason,'')),500); heading text; kind text;
begin
 if not lecture_private.is_admin() then raise exception 'access_denied'; end if;
 if p_room is null then label:='Глобальный чат';
 else select g.title into label from lecture_private.chat_groups g where g.id=p_room;
  if not found then raise exception 'unknown_room'; end if;
 end if;
 if p_action in ('delete','clear') then
  if p_room is null then perform pg_advisory_xact_lock(hashtextextended('global',42));
  else perform 1 from lecture_private.chat_groups where id=p_room for update; end if;
  if p_action='delete' and (p_post is null or p_post !~ '^[0-9]{1,18}$') then raise exception 'unknown_post';end if;
  delete from lecture_private.chat_posts c where c.recipient is null and c.group_id is not distinct from p_room
    and (p_action='clear' or c.id=p_post::bigint);
  get diagnostics n=row_count;
  if p_action='delete' and n=0 then raise exception 'unknown_post';end if;
 elsif p_action in ('warn','mute','ban','unmute','unban') then
  select c.account_id into account from lecture_private.chat_members c where c.handle=p_target
    and (p_room is null or exists(select from lecture_private.chat_roster cr where cr.group_id=p_room and cr.handle=c.handle)) for update;
  if account is null then raise exception 'unknown_member'; end if;
  if p_action='warn' then
   if note='' then raise exception 'warning_reason_required';end if;
   heading:='Предупреждение в чате';
  elsif p_action in ('mute','ban') then
   if p_minutes is not null and p_minutes not between 1 and 43200 then raise exception 'invalid_duration';end if;
   if p_action='mute' and p_minutes is null then raise exception 'invalid_duration';end if;
   until_at:=case when p_minutes is not null then now()+make_interval(mins=>p_minutes) end;
   insert into lecture_private.chat_room_rules(room,handle,mode,expires_at) values(p_room,p_target,p_action,until_at)
    on conflict (room,handle,mode) do update set expires_at=excluded.expires_at;
   heading:=case when p_action='ban' then 'Доступ к чату ограничен' else 'Отправка сообщений ограничена' end;
  else
   kind:=case when p_action='unban' then 'ban' else 'mute' end;
   delete from lecture_private.chat_room_rules r where r.room is not distinct from p_room and r.handle=p_target and r.mode=kind;
   heading:=case when p_action='unban' then 'Доступ к чату восстановлен' else 'Снято ограничение на отправку сообщений' end;
  end if;
  insert into public.user_notifications(user_id,kind,title,body)
   select distinct b.user_id,'chat_moderation',heading,label
     ||case when p_action='ban' and until_at is null then ' · бессрочно'
            when until_at is not null then ' · до '||to_char(until_at at time zone 'Europe/Moscow','DD.MM.YYYY HH24:MI') else '' end
     ||case when note<>'' then E'\n'||note else '' end
   from lecture_private.reader_bindings b where b.account_id=account and b.active;
  n:=1;
 else raise exception 'invalid_action';
 end if;
 insert into lecture_private.chat_moderation_log(room,actor,action,target,count,reason)
 values(p_room,auth.uid(),p_action,coalesce(p_target,p_post),n,nullif(note,''));
 return n;
end $$;

create or replace function public.chat_room_revision(p_peer text default null)
returns text language plpgsql stable security definer set search_path='' as $$
declare me text:=lecture_private.chat_handle(); room_id uuid:=lecture_private.chat_group_id(p_peer);
begin
 if p_peer is not null and left(p_peer,1)<>'~' then raise exception 'invalid_room'; end if;
 perform lecture_private.chat_peer(p_peer,me);
 return coalesce((select max(l.id)::text from lecture_private.chat_moderation_log l where l.room is not distinct from room_id and l.action in ('delete','clear')),'0');
end $$;

revoke all on function public.admin_moderation_rooms(),public.admin_moderation_read(uuid,text,text),public.admin_moderation_action(uuid,text,text,text,integer,text),public.chat_room_revision(text) from public,anon;
grant execute on function public.admin_moderation_rooms(),public.admin_moderation_read(uuid,text,text),public.admin_moderation_action(uuid,text,text,text,integer,text),public.chat_room_revision(text) to authenticated;

CREATE OR REPLACE FUNCTION lecture_private.chat_groups_list()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me text:=lecture_private.chat_handle();
begin
  if me is null then raise exception 'join_first'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('key','~'||g.id,'title',g.title,'role',case when g.owner_handle=me then 'owner' when r.is_admin then 'admin' else 'member' end,'muted_until',r.muted_until,'preview',left(p.body,90)) order by coalesce(p.sent_at,g.created_at) desc,g.id)
  from lecture_private.chat_roster r join lecture_private.chat_groups g on g.id=r.group_id
  left join lateral (select m.body,m.sent_at from lecture_private.chat_posts m where m.group_id=g.id order by m.id desc limit 1) p on true
  where r.handle=me and not r.banned and not exists(select from lecture_private.chat_room_rules b where b.room=g.id and b.handle=me and b.mode='ban' and (b.expires_at is null or b.expires_at>now()))),'[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION lecture_private.chat_peer(p_peer text, me text)
 RETURNS void
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
begin
  if me is null then raise exception 'join_first'; end if;
  if p_peer is null or left(p_peer,1)='~' then perform lecture_private.check_chat_room_rule(lecture_private.chat_group_id(p_peer),me,false); end if;
  if p_peer=me then raise exception 'self_chat'; end if;
  if left(p_peer,1)='~' then
    if not exists(select from lecture_private.chat_roster where group_id=lecture_private.chat_group_id(p_peer) and handle=me and not banned) then raise exception 'group_unavailable'; end if;
  elsif p_peer is not null and not exists(select from lecture_private.chat_members where handle=p_peer) then raise exception 'unknown_peer';
  end if;
end $function$;

CREATE OR REPLACE FUNCTION lecture_private.chat_send(p_peer text, p_body text, p_nonce uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me text:=lecture_private.chat_handle(); gid uuid:=lecture_private.chat_group_id(p_peer); member lecture_private.chat_members; post_id bigint;
begin
  select * into member from lecture_private.chat_members where handle=me for update;
  if member.chat_banned then raise exception 'chat_banned'; end if;
  if member.muted_until>clock_timestamp() then raise exception 'chat_muted'; end if;
  if gid is not null then perform 1 from lecture_private.chat_groups where id=gid for update; end if;
  perform lecture_private.chat_peer(p_peer,me);
  if p_peer is null or gid is not null then perform lecture_private.check_chat_room_rule(gid,me,true); end if;
  if exists(select from lecture_private.chat_roster where group_id=gid and handle=me and muted_until>clock_timestamp()) then raise exception 'group_muted'; end if;
  if p_body is null or char_length(p_body) not between 1 and 2000 or p_body !~ '[^[:space:]]' or p_nonce is null then raise exception 'invalid_message'; end if;
  select id into post_id from lecture_private.chat_posts where sender=me and nonce=p_nonce;
  if found then return post_id; end if;
  if (select count(*) from lecture_private.chat_posts where sender=me and sent_at>clock_timestamp()-interval '30 seconds')>=15 then raise exception 'slow_down'; end if;
  if gid is null then perform pg_advisory_xact_lock(hashtextextended(case when p_peer is null then 'global' else least(me,p_peer)||':'||greatest(me,p_peer) end,42)); end if;
  insert into lecture_private.chat_posts(sender,recipient,group_id,body,nonce)
    values(me,case when gid is null then p_peer end,gid,btrim(p_body),p_nonce) returning id into post_id;
  return post_id;
end $function$;
