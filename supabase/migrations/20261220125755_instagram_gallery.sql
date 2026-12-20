-- Private bookmark gallery for one existing reader. No Instagram credentials or media are stored.
create table lecture_private.instagram_gallery_gate (
  singleton boolean primary key default true check (singleton),
  owner_id uuid references lecture_private.reader_accounts(id) on delete set null,
  enabled boolean not null default false
);
insert into lecture_private.instagram_gallery_gate (owner_id)
select (select case when count(*)=1 then (array_agg(id))[1] end
        from lecture_private.reader_accounts where lower(login)='leonard' and active);

create table lecture_private.instagram_gallery_links (
  owner_id uuid not null references lecture_private.reader_accounts(id) on delete cascade,
  path text not null check (path ~ '^(p|reel)/[A-Za-z0-9_-]{5,32}$'),
  title text not null default '' check (char_length(title)<=100),
  created_at timestamptz not null default now(),
  primary key (owner_id,path)
);
create index instagram_gallery_links_order_idx
  on lecture_private.instagram_gallery_links (owner_id,created_at desc,path);

alter table lecture_private.instagram_gallery_gate enable row level security;
alter table lecture_private.instagram_gallery_links enable row level security;
revoke all on table lecture_private.instagram_gallery_gate, lecture_private.instagram_gallery_links
  from public,anon,authenticated;

create function public.agu_instagram_gallery_v1(
  p_action text default 'status', p_path text default null, p_title text default null
) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  v_gate lecture_private.instagram_gallery_gate%rowtype;
  v_reader uuid;
  v_items jsonb;
begin
  if auth.uid() is null then raise exception 'gallery_denied' using errcode='42501'; end if;

  if p_action in ('admin-status','admin-enable','admin-disable') then
    if not coalesce(lecture_private.is_admin(),false) then
      raise exception 'gallery_denied' using errcode='42501';
    end if;
    if p_action='admin-status' then
      select * into v_gate from lecture_private.instagram_gallery_gate where singleton;
    else
      update lecture_private.instagram_gallery_gate
      set enabled=(p_action='admin-enable')
      where singleton and (p_action='admin-disable' or owner_id is not null)
      returning * into v_gate;
      if not found then raise exception 'gallery_owner_missing'; end if;
    end if;
    return jsonb_build_object('available',v_gate.owner_id is not null,
      'enabled',coalesce(v_gate.enabled and v_gate.owner_id is not null,false));
  end if;

  if p_action is null or p_action not in ('status','list','save','remove') then
    raise exception 'invalid_gallery_action';
  end if;

  v_reader:=lecture_private.current_reader_id();
  if v_reader is not null then
    if p_action in ('save','remove') then
      select * into v_gate from lecture_private.instagram_gallery_gate where singleton for update;
    else
      select * into v_gate from lecture_private.instagram_gallery_gate where singleton;
    end if;
  end if;
  if not coalesce(v_gate.enabled and v_gate.owner_id=v_reader,false) then
    if p_action='status' then return jsonb_build_object('enabled',false); end if;
    raise exception 'gallery_denied' using errcode='42501';
  end if;
  if p_action='status' then return jsonb_build_object('enabled',true); end if;

  if p_action in ('save','remove') and
    (p_path is null or p_path !~ '^(p|reel)/[A-Za-z0-9_-]{5,32}$') then
    raise exception 'invalid_gallery_link';
  end if;
  if p_action='save' then
    if char_length(coalesce(p_title,''))>100 then raise exception 'gallery_title_too_long'; end if;
    if not exists(select 1 from lecture_private.instagram_gallery_links where owner_id=v_reader and path=p_path)
      and (select count(*) from lecture_private.instagram_gallery_links where owner_id=v_reader)>=100 then
      raise exception 'gallery_limit_reached';
    end if;
    insert into lecture_private.instagram_gallery_links(owner_id,path,title)
      values(v_reader,p_path,btrim(coalesce(p_title,'')))
      on conflict (owner_id,path) do update set title=excluded.title;
  elsif p_action='remove' then
    delete from lecture_private.instagram_gallery_links where owner_id=v_reader and path=p_path;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('path',path,'title',title)
    order by created_at desc,path),'[]'::jsonb) into v_items
    from lecture_private.instagram_gallery_links where owner_id=v_reader;
  return jsonb_build_object('enabled',true,'items',v_items);
end;
$$;

revoke all on function public.agu_instagram_gallery_v1(text,text,text) from public,anon,authenticated;
grant execute on function public.agu_instagram_gallery_v1(text,text,text) to authenticated;
notify pgrst,'reload schema';
