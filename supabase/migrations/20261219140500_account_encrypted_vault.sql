create table lecture_private.account_vault_v1 (
 owner_id uuid primary key,
 reader_id uuid unique references lecture_private.reader_accounts(id) on delete cascade,
 admin_id uuid unique references public.profiles(id) on delete cascade,
 revision bigint not null default 1,
 envelope text not null check(octet_length(envelope) between 80 and 1400000),
 check (num_nonnulls(reader_id,admin_id)=1 and owner_id=coalesce(reader_id,admin_id))
);
alter table lecture_private.account_vault_v1 enable row level security;
revoke all on lecture_private.account_vault_v1 from public,anon,authenticated;
create function public.account_vault_v1(p_owner uuid default null,p_revision bigint default null,p_envelope text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 r uuid:=lecture_private.current_reader_id();
 a uuid;
 who uuid;
 v lecture_private.account_vault_v1;
begin
 if auth.uid() is null or not exists(select 1 from public.profiles where id=auth.uid() and not blocked) then raise exception 'vault_denied'; end if;
 if r is null and lecture_private.is_admin() then a:=auth.uid(); end if;
 who:=coalesce(r,a);
 if who is null then raise exception 'vault_denied'; end if;
 if p_envelope is null then
  select * into v from lecture_private.account_vault_v1 where owner_id=who;
 else
  if who is distinct from p_owner then raise exception 'vault_denied'; end if;
  if p_revision=0 then
   insert into lecture_private.account_vault_v1(owner_id,reader_id,admin_id,envelope)
    values(who,r,a,p_envelope) on conflict do nothing returning * into v;
  else
   update lecture_private.account_vault_v1 set envelope=p_envelope,revision=revision+1
    where owner_id=who and revision=p_revision returning * into v;
  end if;
  if v.owner_id is null then raise exception 'vault_conflict'; end if;
 end if;
 return jsonb_build_object('owner',who,'revision',coalesce(v.revision,0),'envelope',case when p_envelope is null then v.envelope end);
end $$;
revoke all on function public.account_vault_v1(uuid,bigint,text) from public,anon,authenticated;
grant execute on function public.account_vault_v1(uuid,bigint,text) to authenticated;
