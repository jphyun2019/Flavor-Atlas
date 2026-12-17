-- A player who joined someone's pending dish keeps seeing it after deleting their cooks of it
-- (the server already lets them log it again); the proposer and live dishes are unchanged.
drop policy "live dishes, and own proposals" on public.dishes;
create policy "live dishes, and own proposals" on public.dishes for select to anon, authenticated using (
  status = 'live'
  or (status in ('pending', 'rejected') and (
    added_by = (select auth.uid())
    or exists (select 1 from public.cooks c where c.dish = dishes.id and c.player = (select auth.uid()))
  ))
);
