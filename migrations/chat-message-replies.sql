alter table lecture_private.chat_posts add column reply_to bigint references lecture_private.chat_posts(id) on delete set null;
create index chat_posts_reply_to_idx on lecture_private.chat_posts(reply_to) where reply_to is not null;
CREATE OR REPLACE FUNCTION lecture_private.chat_feed_with_replies(p_peer text, p_before bigint, p_after bigint)
 RETURNS TABLE(id bigint, sender text, body text, sent_at timestamp with time zone, reply_id bigint, reply_sender text, reply_body text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me text:=lecture_private.chat_handle(); gid uuid:=lecture_private.chat_group_id(p_peer);
begin
  perform lecture_private.chat_peer(p_peer,me);
  return query select m.id,m.sender,m.body,m.sent_at,q.id,q.sender,left(q.body,180)
    from lecture_private.chat_posts m left join lecture_private.chat_posts q on q.id=m.reply_to and ((gid is not null and q.group_id=gid) or
    (q.group_id is null and ((p_peer is null and q.recipient is null) or
     (p_peer is not null and ((q.sender=me and q.recipient=p_peer) or (q.sender=p_peer and q.recipient=me))))))
    where ((gid is not null and m.group_id=gid) or
      (m.group_id is null and ((p_peer is null and m.recipient is null) or
       (p_peer is not null and ((m.sender=me and m.recipient=p_peer) or (m.sender=p_peer and m.recipient=me))))))
      and (p_before is null or m.id<p_before) and (p_after is null or m.id>p_after)
    order by case when p_after is not null then m.id end asc,m.id desc limit 50;
end $function$;

CREATE OR REPLACE FUNCTION lecture_private.chat_send_with_reply(p_peer text, p_body text, p_nonce uuid, p_reply_to bigint)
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
  if p_reply_to is not null then
    perform 1 from lecture_private.chat_posts q where q.id=p_reply_to and ((gid is not null and q.group_id=gid) or
    (q.group_id is null and ((p_peer is null and q.recipient is null) or
     (p_peer is not null and ((q.sender=me and q.recipient=p_peer) or (q.sender=p_peer and q.recipient=me)))))) for key share;
    if not found then raise exception 'invalid_reply'; end if;
  end if;
  insert into lecture_private.chat_posts(sender,recipient,group_id,body,nonce,reply_to)
    values(me,case when gid is null then p_peer end,gid,btrim(p_body),p_nonce,p_reply_to) returning id into post_id;
  return post_id;
end $function$;

CREATE OR REPLACE FUNCTION public.chat_feed_with_replies(p_peer text DEFAULT NULL::text, p_before bigint DEFAULT NULL::bigint, p_after bigint DEFAULT NULL::bigint)
 RETURNS TABLE(id bigint, sender text, body text, sent_at timestamp with time zone, reply_id bigint, reply_sender text, reply_body text)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$ select * from lecture_private.chat_feed_with_replies(p_peer,p_before,p_after) $function$;

CREATE OR REPLACE FUNCTION public.chat_send_with_reply(p_peer text, p_body text, p_nonce uuid, p_reply_to bigint)
 RETURNS bigint
 LANGUAGE sql
 SET search_path TO ''
AS $function$ select lecture_private.chat_send_with_reply(p_peer,p_body,p_nonce,p_reply_to) $function$;
revoke all on function lecture_private.chat_feed_with_replies(text,bigint,bigint) from public, anon;
grant execute on function lecture_private.chat_feed_with_replies(text,bigint,bigint) to authenticated;
revoke all on function lecture_private.chat_send_with_reply(text,text,uuid,bigint) from public, anon;
grant execute on function lecture_private.chat_send_with_reply(text,text,uuid,bigint) to authenticated;
revoke all on function public.chat_feed_with_replies(text,bigint,bigint) from public, anon;
grant execute on function public.chat_feed_with_replies(text,bigint,bigint) to authenticated;
revoke all on function public.chat_send_with_reply(text,text,uuid,bigint) from public, anon;
grant execute on function public.chat_send_with_reply(text,text,uuid,bigint) to authenticated;
