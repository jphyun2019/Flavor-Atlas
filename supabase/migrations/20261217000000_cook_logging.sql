-- Cook logging with AI checks: player-proposed dishes wait in a queue, sprites are drawn by AI
-- from steps, and every AI call is written to a ledger that enforces the spending caps.
-- Spec: docs/superpowers/specs/2026-12-17-cook-logging-and-ai-checks-design.md
-- As before, clients only read; every write goes through the server with the service role key.

-- Dishes: other names for search, the proposal behind a player dish, and queue states.
alter table public.dishes add column aliases text[] not null default '{}';
alter table public.dishes add column proposal jsonb;
alter table public.dishes drop constraint dishes_status_check;
alter table public.dishes add constraint dishes_status_check check (status in ('live', 'hidden', 'pending', 'rejected'));
create index dishes_status on public.dishes (status) where status in ('pending', 'rejected');

-- A pending dish is seen only by the player who proposed it and players who cooked it (joined it);
-- a rejected one stays readable to them so their cook log can still name it.
drop policy "live dishes are public" on public.dishes;
create policy "live dishes, and own proposals" on public.dishes for select to anon, authenticated using (
  status = 'live'
  or (status in ('pending', 'rejected') and (
    added_by = (select auth.uid())
    or exists (select 1 from public.cooks c where c.dish = dishes.id and c.player = (select auth.uid()) and c.deleted_at is null)
  ))
);

-- Cooks: an id made by the client, so a retried request cannot log the same cook twice.
alter table public.cooks add column client_id uuid;
create unique index cooks_player_client_id on public.cooks (player, client_id);

-- Progress: award keys already paid (XP and gold are kept even if a cook is later deleted).
alter table public.progress add column awards jsonb not null default '[]';

-- Sprite options drawn for one player and one dish or proposal, held for 24 hours.
create table public.sprite_drafts (
  id uuid primary key,
  player uuid not null references auth.users (id) on delete cascade,
  key text not null,
  options jsonb not null,
  status text not null check (status in ('held', 'picked', 'expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sprite_drafts_player_key on public.sprite_drafts (player, key, created_at desc);

-- Every AI call, written before the call starts: the per-player limits and the $ caps read it.
create table public.ai_calls (
  id uuid primary key default gen_random_uuid(),
  player uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('check', 'sprite', 'fix', 'alias', 'redraw')),
  dish text,
  model text not null,
  input_tokens integer,
  output_tokens integer,
  cost_micros bigint not null default 0,
  ok boolean,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index ai_calls_started_at on public.ai_calls (started_at);
create index ai_calls_player_kind on public.ai_calls (player, kind, started_at);

-- AI verdicts on proposed dishes; a submit must name a check under an hour old.
create table public.dish_checks (
  id uuid primary key default gen_random_uuid(),
  player uuid not null references auth.users (id) on delete cascade,
  input jsonb not null,
  verdict jsonb not null,
  created_at timestamptz not null default now()
);
create index dish_checks_player on public.dish_checks (player);

-- What happened to a player's proposals, shown on their next visit.
create table public.notices (
  id uuid primary key default gen_random_uuid(),
  player uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('approved', 'merged', 'rejected')),
  -- plain text, no foreign keys: a merged dish is deleted but its notice stays
  dish text not null,
  "into" text,
  created_at timestamptz not null default now(),
  seen_at timestamptz
);
create index notices_unseen on public.notices (player) where seen_at is null;
create index notices_dish on public.notices (dish);
create index notices_into on public.notices ("into");

alter table public.sprite_drafts enable row level security;
alter table public.ai_calls enable row level security;
alter table public.dish_checks enable row level security;
alter table public.notices enable row level security;

create policy "own notices" on public.notices for select to authenticated using ((select auth.uid()) = player);

-- Belt and braces: no client writes, and no client reads of the server-only tables.
revoke insert, update, delete, truncate on public.sprite_drafts, public.ai_calls, public.dish_checks, public.notices from anon, authenticated;
revoke select on public.sprite_drafts, public.ai_calls, public.dish_checks from anon, authenticated;
