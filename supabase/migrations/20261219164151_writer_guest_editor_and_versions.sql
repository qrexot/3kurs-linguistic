alter table lecture_private.writer_docs add column edit_key uuid unique, add column author text not null default 'Владелец';
create table lecture_private.writer_versions(
 doc_id uuid references lecture_private.writer_docs(id) on delete cascade,
 rev int not null,title text not null,body text not null,author text not null,saved timestamptz not null default now(),primary key(doc_id,rev));
alter table lecture_private.writer_versions enable row level security;
revoke all on lecture_private.writer_versions from public,anon,authenticated;
create function lecture_private.writer_snapshot() returns trigger language plpgsql set search_path='' as $$
begin
 if old.title is distinct from new.title or old.body is distinct from new.body then
 if new.author<>old.author or new.author='Восстановление' or not exists(select from lecture_private.writer_versions where doc_id=old.id and saved>now()-interval '45 seconds') then
 insert into lecture_private.writer_versions(doc_id,rev,title,body,author) values(old.id,old.rev,old.title,old.body,old.author);
 delete from lecture_private.writer_versions where doc_id=old.id and rev in (
 select rev from (select rev,row_number() over(order by rev desc) n,sum(octet_length(body)) over(order by rev desc) bytes from lecture_private.writer_versions where doc_id=old.id) x where n>20 or bytes>8388608);
 end if;
 end if;
 return new;
end $$;
create trigger writer_snapshot before update of body,title on lecture_private.writer_docs for each row execute function lecture_private.writer_snapshot();
create or replace function public.writer_v1(op text, args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare r uuid:=lecture_private.current_reader_id(); a uuid; who uuid; d lecture_private.writer_docs; res jsonb;
begin
 if auth.uid() is null or not exists(select from public.profiles where id=auth.uid() and not blocked) then raise exception 'denied'; end if;
 if r is null and lecture_private.is_admin() then a:=auth.uid(); end if;
 who:=coalesce(r,a);
 if who is null then raise exception 'denied'; end if;
 if op='list' then
 select jsonb_agg(jsonb_build_object('id',id,'title',title,'folder',folder,'modified',modified,'rev',rev,'starred',starred,'trashed',trashed,'shared',token is not null or edit_key is not null,'bytes',octet_length(body)) order by modified desc) into res from lecture_private.writer_docs where owner_id=who;
 return coalesce(res,'[]');
 end if;
 if op in ('new','save','restore') then
 perform pg_advisory_xact_lock(hashtext(who::text));
 if op<>'restore' and (select coalesce(sum(octet_length(body)),0)+octet_length(args->>'body')>52428800 or (op='new' and count(*)>=500) from lecture_private.writer_docs where owner_id=who and (op='new' or id<>(args->>'id')::uuid)) then raise exception 'quota'; end if;
 end if;
 if op='new' then
 insert into lecture_private.writer_docs(owner_id,reader_id,admin_id,title,body,folder) values(who,r,a,args->>'title',args->>'body',coalesce(args->>'folder','')) returning * into d;
 else
 if op in ('get','sync','history','preview') then
 select * into d from lecture_private.writer_docs where owner_id=who and id=(args->>'id')::uuid and not trashed;
 else
 select * into d from lecture_private.writer_docs where owner_id=who and id=(args->>'id')::uuid for update;
 end if;
 if not found then raise exception 'missing'; end if;
 if op='sync' and d.rev=(args->>'rev')::int then return jsonb_build_object('rev',d.rev); end if;
 if op='history' then
 select jsonb_agg(jsonb_build_object('rev',h.rev,'title',h.title,'at',h.saved,'by',h.author,'bytes',octet_length(h.body)) order by h.rev desc) into res from lecture_private.writer_versions h where h.doc_id=d.id;
 return coalesce(res,'[]');
 end if;
 if op='preview' then
 select jsonb_build_object('rev',h.rev,'title',h.title,'body',h.body) into res from lecture_private.writer_versions h where h.doc_id=d.id and h.rev=(args->>'snapshot')::int;
 if res is null then raise exception 'missing_version';end if;return res;
 end if;
 if op not in ('get','sync') then
 if d.rev is distinct from (args->>'rev')::int then raise exception 'conflict'; end if;
 case op
 when 'restore' then
 select h.title,h.body into d.title,d.body from lecture_private.writer_versions h where h.doc_id=d.id and h.rev=(args->>'snapshot')::int;
 if not found or d.trashed then raise exception 'missing_version';end if;
 if (select coalesce(sum(octet_length(body)),0)+octet_length(d.body)>52428800 from lecture_private.writer_docs where owner_id=who and id<>d.id) then raise exception 'quota'; end if;
 d.author:='Восстановление';
 when 'editlink' then if d.trashed then raise exception 'trash';end if;d.edit_key:=gen_random_uuid();
 when 'noedit' then d.edit_key:=null;
 when 'noread' then d.token:=null;
 when 'save' then if d.trashed then raise exception 'trash';end if;d.author:='Владелец'; d.title:=args->>'title'; d.body:=args->>'body';
 when 'folder' then d.folder:=args->>'folder';
 when 'star' then d.starred:=not d.starred;
 when 'trash' then d.trashed:=not d.trashed; d.edit_key:=null; d.token:=null;
 when 'share' then if d.trashed then raise exception 'trash'; end if; d.token:=gen_random_uuid();
 when 'private' then d.token:=null;d.edit_key:=null;
 when 'delete' then delete from lecture_private.writer_docs where id=d.id and trashed; return '{}';
 else raise exception 'invalid';
 end case;
 update lecture_private.writer_docs set edit_key=d.edit_key,author=d.author,title=d.title,body=d.body,folder=d.folder,starred=d.starred,trashed=d.trashed,token=d.token,rev=d.rev+1,modified=now() where id=d.id returning * into d;
 end if;
 end if;
 return jsonb_build_object('id',d.id,'rev',d.rev,'token',d.token,'edit_key',d.edit_key,'author',d.author,'title',d.title,'folder',d.folder,'body',case when op in ('get','new','sync','restore') then d.body end);
end $$;

create function public.writer_collab_v1(link uuid,op text, args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare d lecture_private.writer_docs; who uuid;
begin
 if link is null then raise exception 'revoked';end if;
 if op='sync' then
 select * into d from lecture_private.writer_docs where edit_key=link and not trashed;
 if not found then raise exception 'revoked';end if;
 if d.rev=(args->>'rev')::int then return jsonb_build_object('rev',d.rev);end if;
 return jsonb_build_object('title',d.title,'body',d.body,'rev',d.rev,'author',d.author);
 elsif op='save' then
 select owner_id into who from lecture_private.writer_docs where edit_key=link and not trashed;
 if not found then raise exception 'revoked';end if;
 perform pg_advisory_xact_lock(hashtext(who::text));
 select * into d from lecture_private.writer_docs where edit_key=link and not trashed for update;
 if not found then raise exception 'revoked';end if;
 if d.rev is distinct from (args->>'rev')::int then raise exception 'conflict';end if;
 if (select coalesce(sum(octet_length(body)),0)+octet_length(args->>'body')>52428800 from lecture_private.writer_docs where owner_id=who and id<>d.id) then raise exception 'quota';end if;
 update lecture_private.writer_docs set title=args->>'title',body=args->>'body',author='Гость',rev=rev+1,modified=now() where id=d.id returning rev into d.rev;
 return jsonb_build_object('rev',d.rev);
 else raise exception 'denied';end if;
end $$;
revoke all on function public.writer_collab_v1(uuid,text,jsonb) from public;
grant execute on function public.writer_collab_v1(uuid,text,jsonb) to anon,authenticated;