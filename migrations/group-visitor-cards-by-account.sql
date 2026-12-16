CREATE OR REPLACE FUNCTION lecture_private.signed_in_visitor_groups()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if not lecture_private.is_admin() then raise exception 'access_denied';end if;
 with latest_binding as (
 select distinct on (b.user_id) b.user_id,b.account_id
 from lecture_private.reader_bindings b
 order by b.user_id,b.active desc,b.created_at desc,b.id desc
 ), entries as (
 select d.*,a.id as account_id,a.login,a.label,a.active as account_active,coalesce(p.access_state,'legacy') access_state,trim(coalesce(p.last_name,'')||' '||coalesce(p.first_name,'')) submitted_name,
 coalesce(p.blocked,false) profile_blocked,
 coalesce((select jsonb_agg(to_jsonb(i) order by i.last_seen desc) from public.device_ips i where i.device_id=d.id),'[]') ip_list,
 coalesce((select to_jsonb(s) from public.device_snapshots s where s.device_id=d.id order by s.created_at desc limit 1),'{}') snapshot
 from public.devices d join latest_binding b on b.user_id=d.owner_id
 join lecture_private.reader_accounts a on a.id=b.account_id
 left join public.profiles p on p.id=d.owner_id
 ), groups as (
 select account_id id,
 jsonb_build_array(jsonb_build_object('login',login,'label',label,'active',account_active)) accounts,
 coalesce(max(nullif(display_name,'')),nullif(label,''),login) display_name,
 coalesce(max(nullif(note,'')),'') note,bool_or(blocked or profile_blocked) blocked,bool_and(archived) archived,
 min(first_seen) first_seen,max(last_seen) last_seen,sum(visit_count) visit_count,sum(view_count) view_count,sum(active_seconds) active_seconds,
 count(*) device_count,bool_or(access_state='pending') pending,bool_or(access_state='approved') approved,
 coalesce(jsonb_agg(distinct submitted_name) filter(where submitted_name<>''),'[]') submitted_names,
 jsonb_agg((to_jsonb(e)-'account_id'-'login'-'label'-'account_active') order by last_seen desc,id) devices
 from entries e group by account_id,login,label,account_active
 ) select coalesce(jsonb_agg(to_jsonb(g)),'[]') into result from groups g;
 return result;
end $function$;
revoke all on function lecture_private.signed_in_visitor_groups() from public,anon,authenticated;
CREATE OR REPLACE FUNCTION public.admin_account_visitors(p_search text DEFAULT ''::text, p_status text DEFAULT 'active'::text, p_sort text DEFAULT 'recent'::text, p_offset integer DEFAULT 0, p_limit integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if not lecture_private.is_admin() then raise exception 'access_denied';end if;
 with groups as (
  select v from jsonb_array_elements(lecture_private.signed_in_visitor_groups()) v
 ), assigned_devices as (
  select g.v->>'id' account_id,(d->>'id')::uuid device_id
  from groups g cross join lateral jsonb_array_elements(g.v->'devices') d
 ), networks as (
  select distinct coalesce('account:'||a.account_id,'visitor:'||d.visitor_group::text) owner_key,i.ip
  from public.device_ips i join public.devices d on d.id=i.device_id
  left join assigned_devices a on a.device_id=d.id
 ),
 annotated as(select v||jsonb_build_object('shared_ips',coalesce((select jsonb_agg(ip) from networks n where n.owner_key='account:'||(v->>'id') and exists(select 1 from networks n2 where n2.ip=n.ip and n2.owner_key<>n.owner_key)),'[]')) v from groups),
 filtered as(select v from annotated where
 (p_status='all' or (p_status='active' and not (v->>'archived')::boolean) or (p_status='archived' and (v->>'archived')::boolean)
 or (p_status='blocked' and (v->>'blocked')::boolean) or (p_status='shared' and jsonb_array_length(v->'shared_ips')>0)
 or (p_status='pending' and (v->>'pending')::boolean))
 and (p_search='' or position(lower(left(p_search,100)) in lower(v::text))>0)),
 slice as(select v from filtered order by
 case when p_sort='name' then v->>'display_name' end asc,
 case when p_sort='visits' then (v->>'visit_count')::bigint end desc,
 (v->>'last_seen')::timestamptz desc,v->>'id' offset greatest(0,p_offset) limit least(100,greatest(1,p_limit)))
 select jsonb_build_object('rows',coalesce((select jsonb_agg(v) from slice),'[]'),'total',(select count(*) from filtered),
 'summary',jsonb_build_object('groups',(select count(*) from groups),'devices',(select coalesce(sum((v->>'device_count')::bigint),0) from groups),
 'pending',(select count(*) from public.visitor_requests where status='pending'),'blocked',(select count(*) from groups where (v->>'blocked')::boolean))) into result;
 return result;
end $function$;
CREATE OR REPLACE FUNCTION public.admin_signed_in_visitor_detail(p_group uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if not lecture_private.is_admin() then raise exception 'access_denied';end if;
 select v into result from jsonb_array_elements(lecture_private.signed_in_visitor_groups()) v where v->>'id'=p_group::text;
 if result is null then raise exception 'Карточка не найдена. Возможно, её объединили.';end if;
 return result||jsonb_build_object('events',coalesce((select jsonb_agg(to_jsonb(e) order by created_at desc,id desc) from
 (select e.* from public.page_events e where e.device_id in (select (d->>'id')::uuid from jsonb_array_elements(result->'devices') d) and e.event<>'heartbeat' order by e.created_at desc,e.id desc limit 10) e),'[]'));
end $function$;
revoke all on function public.admin_signed_in_visitor_detail(uuid) from public,anon;
grant execute on function public.admin_signed_in_visitor_detail(uuid) to authenticated;
revoke all on function public.admin_account_visitors(text,text,text,integer,integer) from public,anon;
grant execute on function public.admin_account_visitors(text,text,text,integer,integer) to authenticated;
