-- Adds the action only. Applying this migration does not delete documents.
create or replace function public.writer_empty_trash_v1(p_expected jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  who uuid:=lecture_private.current_reader_id();
  expected jsonb;
  actual jsonb;
  removed integer;
begin
  if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and not blocked) then
    raise exception 'denied';
  end if;
  if who is null and lecture_private.is_admin() then who:=auth.uid(); end if;
  if who is null then raise exception 'denied'; end if;
  if p_expected is null or jsonb_typeof(p_expected)<>'array' then raise exception 'invalid_trash_preview'; end if;
  if jsonb_array_length(p_expected)>500 then raise exception 'invalid_trash_preview'; end if;
  if jsonb_array_length(p_expected)=0 then return jsonb_build_object('deleted',0); end if;

  select jsonb_agg(jsonb_build_object('id',e.id,'rev',e.rev) order by e.id)
    into expected from jsonb_to_recordset(p_expected) as e(id uuid,rev integer);
  perform pg_advisory_xact_lock(hashtext(who::text));
  select jsonb_agg(jsonb_build_object('id',t.id,'rev',t.rev) order by t.id) into actual
    from (select id,rev from lecture_private.writer_docs
      where owner_id=who and trashed order by id for update) t;
  if actual is distinct from expected then raise exception 'trash_changed'; end if;

  delete from lecture_private.writer_docs d
    using jsonb_to_recordset(expected) as e(id uuid,rev integer)
    where d.owner_id=who and d.trashed and d.id=e.id and d.rev=e.rev;
  get diagnostics removed = row_count;
  if removed<>jsonb_array_length(expected) then raise exception 'trash_changed'; end if;
  return jsonb_build_object('deleted',removed);
end;
$$;

revoke all on function public.writer_empty_trash_v1(jsonb) from public,anon,authenticated;
grant execute on function public.writer_empty_trash_v1(jsonb) to authenticated;
notify pgrst, 'reload schema';
