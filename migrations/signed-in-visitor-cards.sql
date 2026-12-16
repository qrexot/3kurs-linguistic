CREATE OR REPLACE FUNCTION public.admin_signed_in_visitors(p_search text DEFAULT ''::text, p_status text DEFAULT 'active'::text, p_sort text DEFAULT 'recent'::text, p_offset integer DEFAULT 0, p_limit integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if not lecture_private.is_admin() then raise exception 'access_denied';end if;
 with linked_accounts as (
  select distinct d.visitor_group,a.login,a.label,a.active
  from public.devices d
  join lecture_private.reader_bindings b on b.user_id=d.owner_id
  join lecture_private.reader_accounts a on a.id=b.account_id
 ), accounts_by_group as (
  select visitor_group,
   jsonb_agg(jsonb_build_object('login',login,'label',label,'active',active) order by login) as accounts,
   min(coalesce(nullif(label,''),login)) as account_name
  from linked_accounts group by visitor_group
 ), groups as (
  select v||jsonb_build_object('accounts',a.accounts,'display_name',
   case when v->>'display_name'='Посетитель '||left(a.visitor_group::text,8)
    then a.account_name else v->>'display_name' end) as v
  from jsonb_array_elements(lecture_private.visitor_groups()) v
  join accounts_by_group a on a.visitor_group=(v->>'id')::uuid
 ),
 networks as(select distinct d.visitor_group,g.ip from public.devices d join public.device_ips g on g.device_id=d.id),
 annotated as(select v||jsonb_build_object('shared_ips',coalesce((select jsonb_agg(ip) from networks n where n.visitor_group=(v->>'id')::uuid and exists(select 1 from networks n2 where n2.ip=n.ip and n2.visitor_group<>n.visitor_group)),'[]')) v from groups),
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
revoke all on function public.admin_signed_in_visitors(text,text,text,integer,integer) from public, anon;
grant execute on function public.admin_signed_in_visitors(text,text,text,integer,integer) to authenticated;
