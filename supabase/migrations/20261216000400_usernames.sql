-- A unique username (handle) beside the chef name, which becomes a display name that may repeat.
alter table public.profiles
  add column username text check (username ~ '^[a-z0-9_]{3,20}$');
create unique index profiles_username on public.profiles (username);
alter table public.profiles drop constraint profiles_chef_name_key;
drop index public.profiles_chef_name_lower;
