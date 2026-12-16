CREATE OR REPLACE FUNCTION public.record_guest_visit()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
 visitor_id uuid := auth.uid();
BEGIN
 IF visitor_id IS NULL THEN RETURN; END IF;

 -- Use the same lock and browser record as the signed-in visit tracker.
 PERFORM 1 FROM public.profiles WHERE id=visitor_id AND NOT is_admin AND NOT blocked FOR UPDATE;
 IF NOT FOUND OR EXISTS (SELECT 1 FROM lecture_private.reader_bindings WHERE user_id=visitor_id) THEN
  RETURN;
 END IF;

 INSERT INTO public.devices(fingerprint,owner_id,display_name,first_seen,last_seen,visit_count)
 VALUES ('auth:'||visitor_id::text,visitor_id,'',now(),now(),1)
 ON CONFLICT(owner_id) WHERE owner_id IS NOT NULL DO UPDATE
 SET last_seen=excluded.last_seen, visit_count=public.devices.visit_count+1
 WHERE NOT public.devices.blocked
   AND public.devices.last_seen < now()-interval '30 minutes';
END;
$$;
REVOKE ALL ON FUNCTION public.record_guest_visit() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.record_guest_visit() TO authenticated;
