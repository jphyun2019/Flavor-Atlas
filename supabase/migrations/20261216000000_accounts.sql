-- Player accounts, shared catalog and saved progress.
-- Spec: docs/superpowers/specs/2026-12-16-accounts-and-saves-design.md
-- Clients (anon and authenticated) may only read. Every write goes through the server with the
-- service role key, which bypasses RLS.

create table public.cuisines (
  id text primary key,
  name text not null,
  native text,
  region text not null,
  size smallint not null check (size between 1 and 3)
);

create table public.ingredients (
  id text primary key,
  name text not null,
  native text,
  native_by jsonb,
  type text,
  cuisines text[] not null default '{}',
  source text not null default 'research' check (source in ('research', 'player')),
  added_by uuid references auth.users (id) on delete set null,
  status text not null default 'live' check (status in ('live', 'hidden')),
  created_at timestamptz not null default now()
);
create unique index ingredients_name on public.ingredients (lower(regexp_replace(trim(name), '\s+', ' ', 'g')));
create index ingredients_added_by on public.ingredients (added_by);

create table public.dishes (
  id text primary key,
  name text not null,
  native text,
  roman text,
  english text,
  cuisines text[] not null check (cardinality(cuisines) >= 1),
  ingredients text[] not null default '{}',
  category text,
  tier text,
  rarity text,
  abroad boolean not null default false,
  links jsonb,
  note text,
  lineage text[] not null default '{}',
  lineage_type text,
  lineage_note text,
  also text[] not null default '{}',
  sprite jsonb,
  source text not null default 'research' check (source in ('research', 'player')),
  added_by uuid references auth.users (id) on delete set null,
  status text not null default 'live' check (status in ('live', 'hidden')),
  created_at timestamptz not null default now()
);
create unique index dishes_name_cuisine on public.dishes (lower(regexp_replace(trim(name), '\s+', ' ', 'g')), (cuisines[1]));
create index dishes_added_by on public.dishes (added_by);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  chef_name text unique check (chef_name is null or char_length(chef_name) between 2 and 24),
  avatar_dish text references public.dishes (id),
  created_at timestamptz not null default now()
);
create index profiles_avatar_dish on public.profiles (avatar_dish);

create table public.cooks (
  id uuid primary key default gen_random_uuid(),
  player uuid not null references auth.users (id) on delete cascade,
  dish text not null references public.dishes (id),
  cooked_at timestamptz,
  utc_offset smallint check (utc_offset between -840 and 840),
  logged_at timestamptz,
  imported boolean not null default false,
  note text check (note is null or char_length(note) <= 500),
  photo_path text,
  check (imported or (cooked_at is not null and utc_offset is not null and logged_at is not null))
);
create index cooks_player_cooked_at on public.cooks (player, cooked_at);
create index cooks_dish on public.cooks (dish);
create index cooks_player_logged_at on public.cooks (player, logged_at);

create table public.progress (
  player uuid primary key references auth.users (id) on delete cascade,
  xp integer not null default 0,
  level integer not null default 1,
  gold integer not null default 0,
  cuisines jsonb not null default '{}',
  ingredients jsonb not null default '{}',
  dishes jsonb not null default '{}',
  quests jsonb not null default '[]',
  rules_version integer not null,
  updated_at timestamptz not null default now()
);

alter table public.cuisines enable row level security;
alter table public.ingredients enable row level security;
alter table public.dishes enable row level security;
alter table public.profiles enable row level security;
alter table public.cooks enable row level security;
alter table public.progress enable row level security;

create policy "cuisines are public" on public.cuisines for select to anon, authenticated using (true);
create policy "live ingredients are public" on public.ingredients for select to anon, authenticated using (status = 'live');
create policy "live dishes are public" on public.dishes for select to anon, authenticated using (status = 'live');
create policy "own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "own cooks" on public.cooks for select to authenticated using ((select auth.uid()) = player);
create policy "own progress" on public.progress for select to authenticated using ((select auth.uid()) = player);

-- Belt and braces: clients get no write grants at all, so a future policy mistake cannot open writes.
revoke insert, update, delete, truncate on public.cuisines, public.ingredients, public.dishes,
  public.profiles, public.cooks, public.progress from anon, authenticated;
