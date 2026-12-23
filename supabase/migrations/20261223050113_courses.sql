-- Courses a player paid for on the travel page. Like the rest of the row, only the server writes it.
alter table public.progress add column courses jsonb not null default '[]';
