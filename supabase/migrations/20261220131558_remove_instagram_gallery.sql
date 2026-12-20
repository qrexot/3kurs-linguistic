lock table lecture_private.instagram_gallery_links in access exclusive mode;
do $$
begin
  if exists (select 1 from lecture_private.instagram_gallery_links) then
    raise exception 'Gallery bookmarks must be preserved before removal';
  end if;
end $$;
drop function public.agu_instagram_gallery_v1(text,text,text);
drop table lecture_private.instagram_gallery_links, lecture_private.instagram_gallery_gate;
