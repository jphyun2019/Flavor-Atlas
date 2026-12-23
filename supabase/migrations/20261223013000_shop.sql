-- What a player bought in the shop. Like the rest of the row, only the server writes it.
alter table public.progress add column shop jsonb not null default '[]';
