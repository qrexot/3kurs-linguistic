create table lecture_private.vault_pending_v1 (
 reader_id uuid primary key references lecture_private.reader_accounts(id) on delete cascade,
 batch uuid not null default gen_random_uuid(),
 payload text not null check(octet_length(payload) between 80 and 1400000),
 expires_at timestamptz not null default now()+interval '7 days'
);
alter table lecture_private.vault_pending_v1 enable row level security;
revoke all on lecture_private.vault_pending_v1 from public,anon,authenticated;
create function public.vault_import_v1(p_batch uuid default null,p_revision bigint default null,p_envelope text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 who uuid:=lecture_private.current_reader_id();
 v lecture_private.vault_pending_v1;
 result jsonb;
begin
 if auth.uid() is null or who is null or not exists(select 1 from public.profiles where id=auth.uid() and not blocked) then return null; end if;
 if p_batch is null then
  select * into v from lecture_private.vault_pending_v1 where reader_id=who and expires_at>now();
  if not found then return null; end if;
  return jsonb_build_object('owner',who,'batch',v.batch,'envelope',v.payload);
 end if;
 if p_revision is null or p_revision<=0 or p_envelope is null then raise exception 'vault_conflict'; end if;
 delete from lecture_private.vault_pending_v1 where reader_id=who and batch=p_batch and expires_at>now();
 if not found then raise exception 'vault_conflict'; end if;
 result:=public.account_vault_v1(who,p_revision,p_envelope);
 return result;
end $$;
revoke all on function public.vault_import_v1(uuid,bigint,text) from public,anon,authenticated;
grant execute on function public.vault_import_v1(uuid,bigint,text) to authenticated;