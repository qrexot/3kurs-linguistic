create table lecture_private.call_presence_v1(
 account_id uuid not null references lecture_private.reader_accounts(id) on delete cascade,
 tab uuid not null, seen timestamptz not null default now(), peer uuid, typing_until timestamptz,
 primary key(account_id,tab)
);
create table lecture_private.call_reads_v1(
 reader uuid not null references lecture_private.reader_accounts(id) on delete cascade,
 peer uuid not null references lecture_private.reader_accounts(id) on delete cascade,
 last_id bigint not null, read_at timestamptz not null default now(), primary key(reader,peer)
);
create table lecture_private.calls_v1(
 id uuid primary key default gen_random_uuid(), caller uuid not null references lecture_private.reader_accounts(id) on delete cascade,
 callee uuid not null references lecture_private.reader_accounts(id) on delete cascade,
 caller_tab uuid not null, callee_tab uuid, video boolean not null,
 state text not null default 'ringing' check(state in ('ringing','accepted','live','ended')),
 created_at timestamptz not null default now(), accepted_at timestamptz, started_at timestamptz, ended_at timestamptz,
 reason text, check(caller<>callee)
);
create index calls_v1_caller on lecture_private.calls_v1(caller) where state<>'ended';
create index calls_v1_callee on lecture_private.calls_v1(callee) where state<>'ended';
create table lecture_private.call_signals_v1(id bigint generated always as identity primary key, call_id uuid not null references lecture_private.calls_v1(id) on delete cascade, sender uuid not null, kind text not null, data jsonb not null, created_at timestamptz not null default now());
create index call_signals_v1_call on lecture_private.call_signals_v1(call_id,id);
alter table lecture_private.call_presence_v1 enable row level security;
alter table lecture_private.call_reads_v1 enable row level security;
alter table lecture_private.calls_v1 enable row level security;
alter table lecture_private.call_signals_v1 enable row level security;
revoke all on lecture_private.call_presence_v1,lecture_private.call_reads_v1,lecture_private.calls_v1,lecture_private.call_signals_v1 from public,anon,authenticated;
create function lecture_private.finish_call_v1(p_id uuid,p_reason text) returns void language plpgsql set search_path='' as $$
declare c lecture_private.calls_v1; a text; b text; dur integer; label text;
begin
 update lecture_private.calls_v1 set state='ended',ended_at=clock_timestamp(),reason=p_reason where id=p_id and state<>'ended' returning * into c;
 if not found then return; end if;
 delete from lecture_private.call_signals_v1 where call_id=c.id;
 select handle into a from lecture_private.chat_members where account_id=c.caller;
 select handle into b from lecture_private.chat_members where account_id=c.callee;
 if a is null or b is null then return; end if;
 dur:=greatest(0,extract(epoch from c.ended_at-c.started_at)::integer);
 label:=case when c.video then 'Видеозвонок' else 'Голосовой звонок' end;
 insert into lecture_private.chat_posts(sender,recipient,body,nonce)
 values(a,b,label||' · '||case when c.started_at is not null then 'Завершён · '|| (dur/60)::text||' мин '||(dur%60)::text||' сек' when p_reason='declined' then 'Отклонён' when p_reason='cancelled' then 'Отменён' else 'Пропущен / не соединён' end||E'\nВызов: '||to_char(c.created_at at time zone 'Asia/Tbilisi','DD.MM HH24:MI:SS')||case when c.started_at is not null then E'\nНачало: '||to_char(c.started_at at time zone 'Asia/Tbilisi','HH24:MI:SS') else '' end||E'\nОкончание: '||to_char(c.ended_at at time zone 'Asia/Tbilisi','HH24:MI:SS'),c.id) on conflict(sender,nonce) do nothing;
end $$;
revoke all on function lecture_private.finish_call_v1(uuid,text) from public,anon,authenticated;
create function public.chat_call_v1(p_tab uuid,p_action text default 'tick',p_peer text default null,p_call uuid default null,p_video boolean default false,p_kind text default null,p_data jsonb default null,p_after bigint default 0,p_read bigint default null,p_typing boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me text; aid uuid; pid uuid; c lecture_private.calls_v1; dead record; result jsonb; other uuid; peername text; active boolean; t timestamptz:=clock_timestamp(); lastseen timestamptz; rd record;
begin
 if p_tab is null then raise exception 'invalid_tab'; end if;
 me:=lecture_private.chat_handle(); if me is null then return '{}'::jsonb; end if;
 aid:=lecture_private.current_reader_id();
 select account_id into pid from lecture_private.chat_members where handle=p_peer and not chat_banned and account_id is not null and account_id<>aid;
 if p_action not in ('tick','leave','start','accept','decline','end','signal','live') then raise exception 'invalid_action'; end if;
 -- Serialize state transitions and duplicate calls.
 perform pg_advisory_xact_lock(847291648::bigint);
 if p_action='leave' then
 delete from lecture_private.call_presence_v1 where account_id=aid and tab=p_tab;
 for dead in select id from lecture_private.calls_v1 where state<>'ended' and ((caller=aid and caller_tab=p_tab) or (callee=aid and callee_tab=p_tab)) loop perform lecture_private.finish_call_v1(dead.id,'disconnect'); end loop;
 return '{}'::jsonb;
 end if;
 insert into lecture_private.call_presence_v1(account_id,tab,seen,peer,typing_until) values(aid,p_tab,t,pid,case when p_typing and pid is not null then t+interval '5 seconds' end)
 on conflict(account_id,tab) do update set seen=excluded.seen,peer=excluded.peer,typing_until=excluded.typing_until;
 delete from lecture_private.call_presence_v1 where account_id=aid and seen<t-interval '1 day';
 -- A call can continue only while the owning tabs remain connected.
 for dead in select v.id from lecture_private.calls_v1 v where v.state<>'ended' and (aid in (v.caller,v.callee) or pid in (v.caller,v.callee)) and
 ( (v.state='ringing' and v.created_at<t-interval '35 seconds') or
 (v.state='accepted' and v.accepted_at<t-interval '45 seconds') or
 not exists(select 1 from lecture_private.call_presence_v1 z where z.account_id=v.caller and z.tab=v.caller_tab and z.seen>t-interval '25 seconds') or
 not exists(select 1 from lecture_private.call_presence_v1 z where z.account_id=v.callee and (v.callee_tab is null or z.tab=v.callee_tab) and z.seen>t-interval '25 seconds') or
 (select count(*) from lecture_private.chat_members where account_id in(v.caller,v.callee) and not chat_banned and coalesce(muted_until,'-infinity')<=t)<>2 )
 loop perform lecture_private.finish_call_v1(dead.id,'disconnect'); end loop;
 if pid is not null and p_read is not null then
 select max(id) into p_read from lecture_private.chat_posts where id<=p_read and sender=p_peer and recipient=me and group_id is null;
 if p_read is not null then insert into lecture_private.call_reads_v1(reader,peer,last_id,read_at) values(aid,pid,p_read,t) on conflict(reader,peer) do update set last_id=excluded.last_id,read_at=t where call_reads_v1.last_id<excluded.last_id; end if;
 end if;
 if p_action='start' then
 if pid is null or not exists(select 1 from lecture_private.call_presence_v1 where account_id=pid and seen>t-interval '20 seconds') then raise exception 'call_offline'; end if;
 if (select count(*) from lecture_private.chat_members where account_id in(aid,pid) and not chat_banned and coalesce(muted_until,'-infinity')<=t)<>2 then raise exception 'call_restricted'; end if;
 if exists(select 1 from lecture_private.calls_v1 where state<>'ended' and (caller in(aid,pid) or callee in(aid,pid))) then raise exception 'call_busy'; end if;
 if (select count(*) from lecture_private.calls_v1 where caller=aid and created_at>t-interval '1 minute')>=5 then raise exception 'call_rate'; end if;
 insert into lecture_private.calls_v1(caller,callee,caller_tab,video) values(aid,pid,p_tab,coalesce(p_video,false)) returning * into c;
 elsif p_action<>'tick' then
 select * into c from lecture_private.calls_v1 where id=p_call and aid in(caller,callee) and state<>'ended';
 if not found then raise exception 'call_ended'; end if;
 if p_action in ('accept','decline') then
 if c.callee<>aid or c.state<>'ringing' then raise exception 'call_state'; end if;
 if p_action='accept' then update lecture_private.calls_v1 set state='accepted',callee_tab=p_tab,accepted_at=t where id=c.id returning * into c;
 else perform lecture_private.finish_call_v1(c.id,'declined'); end if;
 else
 if not coalesce((aid=c.caller and p_tab=c.caller_tab) or (aid=c.callee and p_tab=c.callee_tab),false) then raise exception 'call_state'; end if;
 if p_action='end' then perform lecture_private.finish_call_v1(c.id,case when c.state='ringing' then 'cancelled' else 'ended' end);
 elsif p_action='live' then if c.state='accepted' then update lecture_private.calls_v1 set state='live',started_at=t where id=c.id; end if;
 elsif p_action='signal' then
 if c.state not in('accepted','live') or p_kind not in('offer','answer','ice','media') or p_data is null or length(p_data::text)>24000 then raise exception 'invalid_signal'; end if;
 if (select count(*) from lecture_private.call_signals_v1 where call_id=c.id and sender=aid and created_at>t-interval '10 seconds')>100 then raise exception 'call_rate'; end if;
 insert into lecture_private.call_signals_v1(call_id,sender,kind,data) values(c.id,aid,p_kind,p_data);
 end if;
 end if;
 end if;
 select * into c from lecture_private.calls_v1 where state<>'ended' and ((caller=aid and caller_tab=p_tab) or (callee=aid and (callee_tab=p_tab or state='ringing'))) limit 1;
 if found then other:=case when c.caller=aid then c.callee else c.caller end; select handle into peername from lecture_private.chat_members where account_id=other; end if;
 select max(seen) into lastseen from lecture_private.call_presence_v1 where account_id=pid;
 select last_id,read_at into rd from lecture_private.call_reads_v1 where reader=pid and peer=aid;
 result:=jsonb_build_object('me',me,'online',coalesce(lastseen>t-interval '20 seconds',false),'last_seen',lastseen,'typing',exists(select 1 from lecture_private.call_presence_v1 where account_id=pid and peer=aid and typing_until>t),'read_id',rd.last_id,'read_at',rd.read_at,'call',case when c.id is not null then jsonb_build_object('id',c.id,'peer',peername,'outgoing',c.caller=aid,'state',c.state,'video',c.video,'started_at',c.started_at) end,'signals',coalesce((select jsonb_agg(to_jsonb(z) order by z.id) from (select id,kind,data from lecture_private.call_signals_v1 where call_id=c.id and sender<>aid and id>coalesce(p_after,0) and c.state<>'ringing' order by id limit 100) z),'[]'::jsonb));
 return result;
end $$;
revoke all on function public.chat_call_v1(uuid,text,text,uuid,boolean,text,jsonb,bigint,bigint,boolean) from public,anon;
grant execute on function public.chat_call_v1(uuid,text,text,uuid,boolean,text,jsonb,bigint,bigint,boolean) to authenticated;