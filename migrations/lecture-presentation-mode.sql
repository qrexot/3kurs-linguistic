alter table public.lectures add column if not exists presentation_mode text not null default 'standard' check (presentation_mode in ('standard','single'));

CREATE OR REPLACE FUNCTION public.admin_restore_revision(p_revision bigint, p_expected timestamp with time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare rev public.lecture_revisions; target public.lectures;
begin
 if not lecture_private.is_admin() then raise exception 'access_denied';end if;
 select * into rev from public.lecture_revisions where id=p_revision;
 if not found then raise exception 'revision_not_found';end if;
 select * into target from public.lectures where id=rev.lecture_id for update;
 if target.updated_at is distinct from p_expected then raise exception 'content_conflict';end if;
 if target.deleted_at is not null then raise exception 'restore_from_trash_first';end if;
 update public.lectures set title=rev.snapshot->>'title',summary=rev.snapshot->>'summary',
 subject_id=(rev.snapshot->>'subject_id')::uuid,week_id=(rev.snapshot->>'week_id')::uuid,
 lecture_date=(rev.snapshot->>'lecture_date')::date,starts_at=(rev.snapshot->>'starts_at')::time,pair_number=(rev.snapshot->>'pair_number')::integer,
 lecture_text=rev.snapshot->>'lecture_text',full_text=rev.snapshot->>'full_text',
 assignment_text=case when rev.snapshot ? 'assignment_text' then coalesce(rev.snapshot->>'assignment_text','') else target.assignment_text end,
 extra_text=case when rev.snapshot ? 'extra_text' then coalesce(rev.snapshot->>'extra_text','') else target.extra_text end,
 presentation_mode=coalesce(rev.snapshot->>'presentation_mode','standard'),
 extra_images=case when rev.snapshot ? 'extra_images' then coalesce(rev.snapshot->'extra_images','[]'::jsonb) else target.extra_images end,published=false where id=target.id;
 return target.id;
end $function$;
