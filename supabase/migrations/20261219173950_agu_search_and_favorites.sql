create table if not exists lecture_private.lecture_favorites_v1(
 id bigint generated always as identity primary key,
 reader_id uuid references lecture_private.reader_accounts(id) on delete cascade,
 admin_id uuid references public.profiles(id) on delete cascade,
 lecture_id uuid not null references public.lectures(id) on delete cascade,
 check(num_nonnulls(reader_id,admin_id)=1), unique(reader_id,lecture_id), unique(admin_id,lecture_id)
);
alter table lecture_private.lecture_favorites_v1 enable row level security;
revoke all on lecture_private.lecture_favorites_v1 from public,anon,authenticated;

create or replace function public.lecture_favorites_v1(p_lecture uuid default null,p_saved boolean default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r uuid:=lecture_private.current_reader_id(); a uuid; result jsonb;
begin
 if r is null and lecture_private.is_admin() then a:=auth.uid(); end if;
 if r is null and a is null then raise exception 'access_denied'; end if;
 if p_lecture is not null then
  if p_saved is null then raise exception 'invalid_action'; end if;
  if p_saved then
   if not exists(select 1 from public.lectures where id=p_lecture and published and deleted_at is null) then raise exception 'lecture_unavailable';end if;
   insert into lecture_private.lecture_favorites_v1(reader_id,admin_id,lecture_id) values(r,a,p_lecture) on conflict do nothing;
  else
   delete from lecture_private.lecture_favorites_v1 f where f.lecture_id=p_lecture and (f.reader_id=r or f.admin_id=a);
  end if;
  return to_jsonb(p_saved);
 end if;
 select jsonb_agg(f.lecture_id order by f.lecture_id) into result
 from lecture_private.lecture_favorites_v1 f join public.lectures l on l.id=f.lecture_id
 where (f.reader_id=r or f.admin_id=a) and l.published and l.deleted_at is null;
 return coalesce(result,'[]'::jsonb);
end $$;
revoke all on function public.lecture_favorites_v1(uuid,boolean) from public,anon,authenticated;
grant execute on function public.lecture_favorites_v1(uuid,boolean) to authenticated;

create or replace function public.lecture_search_v1(p_query text,p_after uuid default null) returns jsonb
language sql stable security invoker set search_path='' as $$
 with terms as (select regexp_split_to_array(translate(lower(left(btrim(coalesce(p_query,'')),160)),'ёЁ','ее'),'[[:space:]]+') as words),
 parts as materialized (
   select l.id,translate(lower(concat_ws(' ',l.title,l.summary,s.name,l.lecture_date)),'ёЁ','ее') as meta,
     array(select btrim(regexp_replace(regexp_replace(coalesce(x,''),':::[[:alnum:]_-]*|[#*~>|_=-]',' ','g'),'[[:space:]]+',' ','g'))
       from unnest(array[l.lecture_text,l.full_text,l.assignment_text,concat_ws(' ',l.extra_text,
         (select string_agg(a->>'caption',' ') from jsonb_array_elements(case when jsonb_typeof(l.extra_images)='array' then l.extra_images else '[]'::jsonb end) a))]) x) as texts
   from public.lectures l join public.subjects s on s.id=l.subject_id
   where l.published and l.deleted_at is null and (p_after is null or l.id>p_after) and (select words[1]<>'' from terms)
 ), hits as (
   select p.*, (select w from unnest(t.words) with ordinality q(w,i) where strpos(p.meta,w)=0 order by i limit 1) as term
   from parts p cross join terms t
   where not exists(select 1 from unnest(t.words) w where strpos(p.meta||' '||translate(lower(array_to_string(p.texts,' ')),'ёЁ','ее'),w)=0)
   order by p.id limit 200
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',h.id,'term',h.term,'snippet',case when b.pos is null then '' else
   (case when b.pos>45 then '… ' else '' end)||substring(b.content from greatest(1,b.pos-45) for 45+length(h.term)+85)||
     (case when b.pos+length(h.term)+85<length(b.content) then ' …' else '' end) end) order by h.id),'[]'::jsonb)
 from hits h left join lateral (select x.content,strpos(translate(lower(x.content),'ёЁ','ее'),h.term) as pos
   from unnest(h.texts) with ordinality x(content,i) where h.term is not null and strpos(translate(lower(x.content),'ёЁ','ее'),h.term)>0 order by x.i limit 1) b on true
$$;
revoke all on function public.lecture_search_v1(text,uuid) from public,anon,authenticated;
grant execute on function public.lecture_search_v1(text,uuid) to authenticated;

notify pgrst, 'reload schema';
