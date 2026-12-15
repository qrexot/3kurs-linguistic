CREATE OR REPLACE FUNCTION lecture_private.guard_archived_lecture()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  previous_subject uuid;
  next_subject uuid;
begin
  if tg_op <> 'INSERT' then
    previous_subject := old.subject_id;
  end if;
  if tg_op <> 'DELETE' then
    next_subject := new.subject_id;
  end if;

  -- Lock both subjects in a stable order. A concurrent status change must finish
  -- before we decide whether the lecture can be changed.
  if exists (
    select 1 from (
      select archived_at from public.subjects
      where id in (previous_subject, next_subject)
      order by id for share
    ) as locked_subjects
    where archived_at is not null
  ) then
    -- An administrator may move an unchanged item into the trash.
    if tg_op = 'UPDATE' and lecture_private.is_admin() then
      if old.deleted_at is null and new.deleted_at is not null
        and new.published is false
        and (to_jsonb(new) - array['deleted_at','published','updated_at'])
          = (to_jsonb(old) - array['deleted_at','published','updated_at'])
      then
        return new;
      end if;
    end if;
    if tg_op = 'DELETE' and lecture_private.is_admin() then
      if old.deleted_at is not null then return old; end if;
    end if;
    raise exception 'subject_archived';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$function$;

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
 if p_action='publish' and exists(select 1 from public.lectures l join jsonb_to_recordset(p_items) as x(id uuid) on x.id=l.id where length(trim(l.lecture_text))=0) then raise exception 'empty_lecture_text';end if;
 if p_action='subject' and not exists(select 1 from public.subjects where id=p_target) then raise exception 'invalid_subject';end if;
 if p_action='week' and not exists(select 1 from public.weeks where id=p_target) then raise exception 'invalid_week';end if;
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
