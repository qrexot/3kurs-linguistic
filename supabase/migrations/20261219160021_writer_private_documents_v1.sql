create table lecture_private.writer_docs(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null,
 reader_id uuid references lecture_private.reader_accounts on delete cascade,
 admin_id uuid references public.profiles on delete cascade,
 title text not null check(length(title) between 1 and 160),
 folder text not null default '' check(length(folder)<=64),
 body text not null check(octet_length(body)<=4194304),
 starred boolean not null default false, trashed boolean not null default false,
 token uuid unique, rev integer not null default 1, modified timestamptz not null default now());
create index writer_owner on lecture_private.writer_docs(owner_id,modified desc);
alter table lecture_private.writer_docs enable row level security;
revoke all on lecture_private.writer_docs from public,anon,authenticated;
create function public.writer_v1(op text, args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare r uuid:=lecture_private.current_reader_id(); a uuid; who uuid; d lecture_private.writer_docs; res jsonb;
begin
 if auth.uid() is null or not exists(select from public.profiles where id=auth.uid() and not blocked) then raise exception 'denied'; end if;
 if r is null and lecture_private.is_admin() then a:=auth.uid(); end if;
 who:=coalesce(r,a);
 if who is null then raise exception 'denied'; end if;
 if op='list' then
 select jsonb_agg(jsonb_build_object('id',id,'title',title,'folder',folder,'modified',modified,'rev',rev,'starred',starred,'trashed',trashed,'shared',token is not null,'bytes',octet_length(body)) order by modified desc) into res from lecture_private.writer_docs where owner_id=who;
 return coalesce(res,'[]');
 end if;
 if op in ('new','save') then
 perform pg_advisory_xact_lock(hashtext(who::text));
 if (select coalesce(sum(octet_length(body)),0)+octet_length(args->>'body')>52428800 or (op='new' and count(*)>=500) from lecture_private.writer_docs where owner_id=who and (op='new' or id<>(args->>'id')::uuid)) then raise exception 'quota'; end if;
 end if;
 if op='new' then
 insert into lecture_private.writer_docs(owner_id,reader_id,admin_id,title,body,folder) values(who,r,a,args->>'title',args->>'body',coalesce(args->>'folder','')) returning * into d;
 else
 select * into d from lecture_private.writer_docs where owner_id=who and id=(args->>'id')::uuid for update;
 if not found then raise exception 'missing'; end if;
 if op<>'get' then
 if d.rev is distinct from (args->>'rev')::int then raise exception 'conflict'; end if;
 case op
 when 'save' then d.title:=args->>'title'; d.body:=args->>'body';
 when 'folder' then d.folder:=args->>'folder';
 when 'star' then d.starred:=not d.starred;
 when 'trash' then d.trashed:=not d.trashed; d.token:=null;
 when 'share' then if d.trashed then raise exception 'trash'; end if; d.token:=gen_random_uuid();
 when 'private' then d.token:=null;
 when 'delete' then delete from lecture_private.writer_docs where id=d.id and trashed; return '{}';
 else raise exception 'invalid';
 end case;
 update lecture_private.writer_docs set title=d.title,body=d.body,folder=d.folder,starred=d.starred,trashed=d.trashed,token=d.token,rev=d.rev+1,modified=now() where id=d.id returning * into d;
 end if;
 end if;
 return jsonb_build_object('id',d.id,'rev',d.rev,'token',d.token,'title',d.title,'folder',d.folder,'body',case when op in ('get','new') then d.body end);
end $$;
revoke all on function public.writer_v1(text,jsonb) from public,anon;
grant execute on function public.writer_v1(text,jsonb) to authenticated;
create function public.writer_read_v1(link uuid) returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('title',title,'body',body) from lecture_private.writer_docs where token=link and not trashed
$$;
revoke all on function public.writer_read_v1(uuid) from public;
grant execute on function public.writer_read_v1(uuid) to anon,authenticated;