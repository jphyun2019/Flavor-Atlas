-- What a player bought in the shop. Like the rest of the row, only the server writes it.
alter table public.progress add column shop jsonb not null default '[]';
-- What the chef looks like: skin, hair style and hair colour by number, like 1-0-1. Free to change.
alter table public.profiles add column look text;
