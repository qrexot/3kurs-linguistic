alter table public.lectures add column short_id integer generated always as identity;
alter table public.lectures add constraint lectures_short_id_key unique (short_id);