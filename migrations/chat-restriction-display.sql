create or replace function public.chat_display_status(p_peer text default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  me text;
  room_id uuid := lecture_private.chat_group_id(p_peer);
  member lecture_private.chat_members%rowtype;
  roster lecture_private.chat_roster%rowtype;
  rule lecture_private.chat_room_rules%rowtype;
  revision text;
  restricted_until timestamptz;
begin
  if not coalesce(lecture_private.session_allowed(),false) then raise exception 'access_denied'; end if;
  select * into member from lecture_private.chat_members where account_id=lecture_private.current_reader_id();
  me := member.handle;
  if me is null then raise exception 'join_first'; end if;
  if member.chat_banned then return jsonb_build_object('mode','ban','scope','all'); end if;
  if room_id is not null then
    select * into roster from lecture_private.chat_roster r where r.group_id=room_id and r.handle=me;
    if roster.banned then return jsonb_build_object('mode','ban','scope','room'); end if;
  end if;
  if p_peer is null or roster.handle is not null then
    select * into rule from lecture_private.chat_room_rules r
    where r.room is not distinct from room_id and r.handle=me and (r.expires_at is null or r.expires_at>now())
    order by (r.mode='ban') desc limit 1;
    if rule.mode='ban' then return jsonb_build_object('mode','ban','scope','room','until',rule.expires_at); end if;
    select max(l.id)::text into revision from lecture_private.chat_moderation_log l
    where l.room is not distinct from room_id and l.action in ('clear','delete');
  end if;
  restricted_until := greatest(member.muted_until,roster.muted_until,rule.expires_at);
  if restricted_until>now() then
    return jsonb_build_object('mode','mute','scope',case when member.muted_until=restricted_until then 'all' else 'room' end,'until',restricted_until,'revision',coalesce(revision,'0'));
  end if;
  return jsonb_build_object('revision',coalesce(revision,'0'));
end $$;
revoke all on function public.chat_display_status(text) from public, anon;
grant execute on function public.chat_display_status(text) to authenticated;

create or replace function lecture_private.chat_groups_list()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me text:=lecture_private.chat_handle();
begin
  if me is null then raise exception 'join_first'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
    'key','~'||g.id,'title',g.title,'role',case when g.owner_handle=me then 'owner' when r.is_admin then 'admin' else 'member' end,
    'muted_until',r.muted_until,'preview',left(p.body,90),'restricted',access.blocked
  ) order by coalesce(p.sent_at,g.created_at) desc,g.id)
  from lecture_private.chat_roster r join lecture_private.chat_groups g on g.id=r.group_id
  cross join lateral (select r.banned or exists(select from lecture_private.chat_room_rules b
    where b.room=g.id and b.handle=me and b.mode='ban' and (b.expires_at is null or b.expires_at>now())) blocked) access
  left join lateral (select m.body,m.sent_at from lecture_private.chat_posts m
    where m.group_id=g.id and not access.blocked order by m.id desc limit 1) p on true
  where r.handle=me),'[]'::jsonb);
end $$;
