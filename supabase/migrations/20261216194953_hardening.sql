-- Review fixes: soft-deleted cooks still count toward the per-day write limit; chef names unique
-- regardless of case; tables added later get no client write grants by default.
alter table public.cooks add column deleted_at timestamptz;
drop policy "own cooks" on public.cooks;
create policy "own cooks" on public.cooks for select to authenticated using ((select auth.uid()) = player and deleted_at is null);
create unique index profiles_chef_name_lower on public.profiles (lower(chef_name));
alter default privileges in schema public revoke insert, update, delete, truncate on tables from anon, authenticated;
