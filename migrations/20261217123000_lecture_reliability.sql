CREATE OR REPLACE FUNCTION public.admin_material_action(p_items jsonb, p_action text, p_target uuid DEFAULT NULL::uuid)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n integer; changed integer;
begin
 if not lecture_private.is_admin() then raise exception 'access_denied';end if;
 if p_items is null or jsonb_typeof(p_items)<>'array' then raise exception 'invalid_selection';end if;
 n:=jsonb_array_length(p_items);
 if n<1 or n>100 or (select count(distinct x->>'id') from jsonb_array_elements(p_items) x)<>n then raise exception 'invalid_selection';end if;
 if p_action is null or p_action not in ('publish','unpublish','trash','restore','purge','subject','week') then raise exception 'invalid_action';end if;
 perform l.id from public.lectures l join jsonb_to_recordset(p_items) as x(id uuid,updated_at timestamptz) on l.id=x.id order by l.id for update of l;
 if (select count(*) from public.lectures l join jsonb_to_recordset(p_items) as x(id uuid,updated_at timestamptz) on l.id=x.id and l.updated_at=x.updated_at)<>n then raise exception 'content_conflict';end if;
 if exists(select 1 from public.lectures l join jsonb_to_recordset(p_items) as x(id uuid) on x.id=l.id where (p_action in ('restore','purge') and l.deleted_at is null) or (p_action not in ('restore','purge') and l.deleted_at is not null)) then raise exception 'invalid_material_state';end if;
 if p_action='publish' and exists(select 1 from public.lectures l join jsonb_to_recordset(p_items) as x(id uuid) on x.id=l.id where btrim(coalesce(l.lecture_text,''))='' and not (l.presentation_mode='single' and case when jsonb_typeof(l.extra_images)='array' then jsonb_array_length(l.extra_images)>0 else false end)) then raise exception 'empty_lecture_text';end if;
 if p_action='subject' and not exists(select 1 from public.subjects where id=p_target) then raise exception 'invalid_subject';end if;
 if p_action='week' and not exists(select 1 from public.weeks where id=p_target) then raise exception 'invalid_week';end if;
 if p_action='week' and exists(select 1 from public.lectures l join jsonb_to_recordset(p_items) as x(id uuid) on l.id=x.id join public.weeks w on w.id=p_target where l.lecture_date not between w.starts_on and w.ends_on) then raise exception 'invalid_lecture_week';end if;
 if p_action='purge' then
   delete from public.lecture_revisions r using jsonb_to_recordset(p_items) as x(id uuid) where r.lecture_id=x.id;
   delete from public.lectures l using jsonb_to_recordset(p_items) as x(id uuid) where l.id=x.id and l.deleted_at is not null;
   get diagnostics changed=row_count;
   if changed<>n then raise exception 'content_conflict'; end if;
   return changed;
 end if;
 update public.lectures l set
 published=case when p_action='publish' then true when p_action in ('unpublish','trash','restore') then false else l.published end,
 deleted_at=case when p_action='trash' then now() when p_action='restore' then null else l.deleted_at end,
 subject_id=case when p_action='subject' then p_target else l.subject_id end,
 week_id=case when p_action='week' then p_target else l.week_id end
 from jsonb_to_recordset(p_items) as x(id uuid) where l.id=x.id;
 get diagnostics changed=row_count;return changed;
end $function$;
 
create or replace view public.lecture_catalog_compact
with (security_invoker = true) as
select id,short_id,subject_id,week_id,title,lecture_date,starts_at,pair_number,summary,
       presentation_mode,published,btrim(coalesce(assignment_text,''))<>'' as has_task,
       btrim(coalesce(extra_text,''))<>'' as has_extra_text,
       case when jsonb_typeof(extra_images)='array' then jsonb_array_length(extra_images) else 0 end as extra_count
from public.lectures
where published and deleted_at is null;
revoke all on public.lecture_catalog_compact from public, anon, authenticated;
grant select on public.lecture_catalog_compact to authenticated;

create or replace function lecture_private.assign_lecture_week()
returns trigger language plpgsql security invoker set search_path='' as $$
declare
  resolved uuid;
  start_day date;
  end_day date;
  ordering integer;
begin
  if tg_op='UPDATE' then
    if new.lecture_date is not distinct from old.lecture_date
       and new.week_id is not distinct from old.week_id then return new; end if;
  end if;
  if new.lecture_date is null then return new; end if;
  if exists (select 1 from public.weeks w where w.id=new.week_id and new.lecture_date between w.starts_on and w.ends_on)
    then return new; end if;
  select w.id into resolved from public.weeks w where new.lecture_date between w.starts_on and w.ends_on order by w.starts_on desc,w.id limit 1;
  if resolved is null then
    start_day := new.lecture_date - (extract(isodow from new.lecture_date)::integer - 1);
    end_day := start_day + 6;
    perform pg_catalog.pg_advisory_xact_lock(204017,(start_day-date '2000-01-01')::integer);
    select w.id into resolved from public.weeks w where new.lecture_date between w.starts_on and w.ends_on order by w.starts_on desc,w.id limit 1;
    if resolved is null then
      select w.sort_order+floor((start_day-w.starts_on)/7.0)::integer into ordering from public.weeks w order by abs(start_day-w.starts_on),w.starts_on,w.id limit 1;
      insert into public.weeks(title,starts_on,ends_on,sort_order)
        values('Неделя '||to_char(start_day,'DD.MM')||' — '||to_char(end_day,'DD.MM'),start_day,end_day,coalesce(ordering,0))
        returning id into resolved;
    end if;
  end if;
  new.week_id:=resolved;
  return new;
end;
$$;
drop trigger if exists lecture_assign_calendar_week on public.lectures;
create trigger lecture_assign_calendar_week before insert or update of lecture_date,week_id on public.lectures
for each row execute function lecture_private.assign_lecture_week();

-- Repair live lectures only. Setting NULL tells the trigger to resolve the calendar week.
-- The trigger fills it before the NOT NULL constraint is checked.
update public.lectures l set week_id=null
from public.weeks w,public.subjects s
where w.id=l.week_id and s.id=l.subject_id and s.archived_at is null and l.deleted_at is null
  and l.lecture_date not between w.starts_on and w.ends_on;

notify pgrst,'reload schema';
