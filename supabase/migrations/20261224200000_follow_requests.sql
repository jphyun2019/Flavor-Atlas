-- Private profiles: only followers the chef accepted see their map and postcards. A follow of a private chef waits
-- as a request until then. `visibility = 'private'` meant "only me" before; with no followers it still does.
alter table public.follows add column pending boolean not null default false;
