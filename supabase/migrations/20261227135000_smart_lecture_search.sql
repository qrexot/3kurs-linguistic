CREATE OR REPLACE FUNCTION public.lecture_search_v1(p_query text, p_after uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with terms as (
 select array_agg(distinct w) words from regexp_split_to_table(
 translate(lower(left(btrim(coalesce(p_query,'')),160)),'ё','е'),'[^[:alnum:]]+') w where w<>''
 ), parts as materialized (
   select l.id,translate(lower(concat_ws(' ',l.title,l.summary,s.name,l.lecture_date)),'ёЁ','ее') as meta,
     array(select coalesce(x,'')
       from unnest(array[l.lecture_text,l.full_text,l.assignment_text,concat_ws(' ',l.extra_text,
         (select string_agg(a->>'caption',' ') from jsonb_array_elements(case when jsonb_typeof(l.extra_images)='array' then l.extra_images else '[]'::jsonb end) a))]) x) as texts
   from public.lectures l left join public.subjects s on s.id=l.subject_id
   where l.published and l.deleted_at is null and (p_after is null or l.id>p_after) and (select words[1]<>'' from terms)
 ), folded as materialized (
 select p.*,translate(lower(array_to_string(p.texts,' ')),'ё','е') body from parts p
 ), hits as (
 select p.id,p.texts,m.term,m.missing
 from folded p cross join terms t cross join lateral (
 select count(*) filter(where not meta_hit and not body_hit) missing,
 (array_agg(w order by length(w) desc,w) filter(where not meta_hit and body_hit))[1] term,
 count(*) filter(where length(w)>2 and (meta_hit or body_hit)) strong
 from (select w,strpos(p.meta,w)>0 meta_hit,strpos(p.body,w)>0 body_hit from unnest(t.words) w) flags
 ) m
 where m.missing=0 or (m.missing=1 and m.strong>=2)
 order by p.id limit 200
 )
 select coalesce(jsonb_agg(jsonb_build_object('id',h.id,'missing',h.missing,'term',h.term,'snippet',case when b.pos is null then '' else
   (case when b.pos>45 then '… ' else '' end)||regexp_replace(substring(b.content from greatest(1,b.pos-45) for 45+length(h.term)+85),'[[:space:]#*~>|_]+',' ','g')||
     (case when b.pos+length(h.term)+85<length(b.content) then ' …' else '' end) end) order by h.id),'[]'::jsonb)
 from hits h left join lateral (select x.content,strpos(translate(lower(x.content),'ёЁ','ее'),h.term) as pos
   from unnest(h.texts) with ordinality x(content,i) where h.term is not null and strpos(translate(lower(x.content),'ёЁ','ее'),h.term)>0 order by x.i limit 1) b on true
$function$
;
