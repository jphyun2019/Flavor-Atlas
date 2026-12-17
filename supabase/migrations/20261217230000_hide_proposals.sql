-- The proposal (a player's typed words and the AI check's notes) is server-only: clients may read
-- every other column of a dish they can see, never that one. The admin queue reads it with the
-- service role. Column grants replace the table-wide select.
revoke select on public.dishes from anon, authenticated;
grant select (id, name, native, roman, english, cuisines, ingredients, category, tier, rarity, abroad, links, note,
  lineage, lineage_type, lineage_note, also, sprite, source, added_by, status, created_at, aliases)
  on public.dishes to anon, authenticated;
