alter policy visible_sections on public.profile_sections to anon;
alter policy my_sections on public.profile_sections using (published or (select auth.uid()) = user_id);
