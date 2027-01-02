-- Each publishable section is a separate row. Diary events never enter this table.
create table public.profile_sections (
 user_id uuid not null references public.profiles(id) on delete cascade,
 section text not null check(section in ('banner','pins','totals')),
 payload jsonb not null check(octet_length(payload::text) <= 32768),
 published boolean not null default false,
 primary key (user_id,section)
);
alter table public.profile_sections enable row level security;
revoke all on public.profile_sections from public,anon,authenticated;
grant select on public.profile_sections to anon,authenticated;
grant insert,update on public.profile_sections to authenticated;
create policy visible_sections on public.profile_sections for select to anon, authenticated using (published);
create policy my_sections on public.profile_sections for select to authenticated using ((select auth.uid())=user_id);
create policy create_sections on public.profile_sections for insert to authenticated with check ((select auth.uid())=user_id);
create policy change_sections on public.profile_sections for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
