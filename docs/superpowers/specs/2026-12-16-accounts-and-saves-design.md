# Player accounts and saved progress

Agreed with Jonny on 2026-12-16. Covers the database, login and server endpoints. The cook-logging
UI and the AI checks are separate later steps.

## Why

Flavor Atlas is opening to other players. Each player signs in and keeps their own progress, the way
any game saves, and the set of dishes is shared: a dish one player adds appears on that cuisine's
list for everyone.

## Goals

- Players sign in and their cook log and progress are saved on the server.
- One shared catalog of cuisines, ingredients and dishes, seeded from the research.
- Server endpoints for every write, so the database works end to end before any UI uses it.
- Jonny's current 35 dishes and counts become imported cooks on his account.
- The site switches to the server now (Jonny, 2026-12-16: nobody uses production yet): a Sign in
  button in the HUD; signed in, the map, HUD, book and pantry show the player's saved progress;
  signed out, a fresh empty map.

## Non-goals (this step)

- The "Cooked it again" UI, add-dish UI and any AI calls (next step).
- Quests, Coin amounts and cosmetics tables (Phase 6). `progress.gold` stays 0 until then.
- Photos and public profiles (Phase 8). `cooks.photo_path` is reserved but unused.

## Anti-goals

- A player can never set their own XP, stars, levels or gold, by any path.
- No second copy of the rules: the server runs the same `web/src/game/rules.ts` as the browser.

## Decisions

### Progress is saved as a server-written snapshot

CLAUDE.md said points are never stored. Jonny wants progress saved like any game, so the rule
becomes: points are stored only as a snapshot that the server computes from the cook log with the
rules module. Players can read their snapshot but never write it. After any change to a player's
log, the server reruns `derive` and overwrites the snapshot. If the rules change, an admin call
recomputes every player. The cook log stays the source of truth.

### Login

Supabase Auth with Google sign-in and email link (no passwords). Vercel Authentication must be
turned off on production before anyone else can reach the site (Jonny's call when to do it).

### Where code runs

| Approach | Trade-off | Picked |
|---|---|---|
| Vercel functions in `web/api` | Same repo and deploy, import `rules.ts` directly | Yes |
| Supabase Edge Functions | Deno runtime, would need a copy of `rules.ts` and a second deploy | No |
| Postgres functions (SQL) | Rules would have to be rewritten in SQL | No |

Catalog reads go straight from the browser to Supabase (public read). Every write goes through an
endpoint using the service role key, which never reaches the browser.

Supabase project: the existing "jphyun2019's Project" (`ktdpboebplopievogazj`, us-east-2, free tier).

## Schema

### Shared catalog

Everyone (signed in or not) can read rows with `status = 'live'`. Only the server writes.

**`cuisines`**: `id text pk`, `name`, `native`, `region`, `size smallint check (size between 1 and 3)`.
Map data (seeds, x, y, lat, lon) stays in the repo files the map is built from.

**`ingredients`**: `id text pk`, `name`, `native`, `native_by jsonb` (per-cuisine native names),
`type`, `cuisines text[]` (whose typical pantry lists it), `source text` (`research` or `player`),
`added_by uuid null`, `status text default 'live'`, `created_at`.

**`dishes`**: `id text pk`, `name`, `native`, `roman`, `english`, `cuisines text[]`,
`ingredients text[]` (tracked ingredient ids; drives ingredient levels), `category`, `tier`,
`rarity`, `abroad bool`, `links jsonb`, `note text`, and the map's lineage fields from
`cuisine_data.json` (`lineage text[]`, `lineage_type text`, `lineage_note text`, `also text[]`), `sprite jsonb null` (null means a hand-made sprite in
`sprites.ts` or none yet), `source` (`research` or `player`), `added_by uuid null`,
`status text default 'live'` (`live` or `hidden`), `created_at`.
Unique index on `(lower(name), cuisines[1])` to stop plain duplicates.

Adding a dish to a list changes nobody's stars: thresholds go by cuisine size, not list length.

### Per player

Row-level security: a player reads only their own rows. No client writes; endpoints write.

**`profiles`**: `id uuid pk references auth.users`, `chef_name text unique`, `avatar_dish text`
(replaces the `fa.icon` localStorage key), `created_at`. Created on first sign-in.

**`cooks`**: `id uuid pk`, `player uuid`, `dish text references dishes`, `cooked_at timestamptz null`,
`utc_offset smallint null` (minutes; the daily cap counts by the cook's local date, which
timestamptz loses), `logged_at timestamptz null`, `imported bool`, `note text`, `photo_path text`.
Index on `(player, cooked_at)`.

**`progress`**: `player uuid pk`, `xp int`, `level int`, `gold int default 0`,
`cuisines jsonb` (stars, points, staples, discovered per cuisine), `ingredients jsonb` (score,
level), `dishes jsonb` (count, staple), `quests jsonb` (Phase 6), `rules_version int`, `updated_at`.
`derive`'s event list is not stored.

## Endpoints

All take the Supabase access token as `Authorization: Bearer`, verify it, and return JSON.

| Endpoint | Does |
|---|---|
| `GET /api/me` | Profile and progress for the caller; creates the profile on first call |
| `PATCH /api/profile` | Chef name, avatar dish |
| `POST /api/cooks` | Check the dish exists and is live, date not in the future and at most 7 days back; insert; recompute progress; return the new progress and what changed |
| `DELETE /api/cooks/:id` | Own cooks only; recompute progress |
| `POST /api/dishes` | Add a dish: known cuisines and ingredients, no duplicate name in the cuisine |
| `POST /api/ingredients` | Add an ingredient: no duplicate name |
| `POST /api/admin/recompute` | Recompute every player (admin only: user ids in `ADMIN_USER_IDS`) |

Rewards (daily cap of 3, same dish within 12 hours counts once) are applied by `derive`, so a cook
past the cap is saved but earns nothing, as today.

The AI step will sit in front of `POST /api/dishes`: a search that checks the dish is not an
existing dish under another name or too close to one, then judges whether it is a real new dish and
generates its sprite. Until then only Jonny (admin) can add dishes.

## Seeding

A script (`tools/seed_supabase.mjs`) upserts cuisines from `data/cuisine_data.json`, and
ingredients and dishes from `data/signatures.json` plus the off-list dishes, all `source = research`.
Jonny's 35 dishes map to signature ids through each cuisine's `matches`; their `flavors` become the
dish's `ingredients`. Each dish's `count` becomes that many imported cooks on Jonny's account, and
his progress is computed. Re-running the script is safe.

## Left to the builder

- Shared server helpers (auth check, Supabase client, recompute) under `web/api/_lib`.
- Tests: endpoint logic as functions with the database passed in, tested with Vitest; one end-to-end
  check against a Supabase branch or the real project before handing over.
- Env vars on Vercel: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_USER_IDS`; in the browser
  `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
- Schema goes in as Supabase migrations checked into `supabase/migrations/`.
- The site loads the session and the player's data before the map modules start (they read data at
  import time today), then renders from the saved snapshot. If the snapshot's `rules_version` is
  older than the code's, `GET /api/me` recomputes it first.
- Dish ids stay as they are: Jonny's 31 matched dishes already use the signature ids, and his 4
  off-list dishes keep theirs, so hand-made sprites keep working.

## Needs Jonny

- A Supabase secret key pasted into Vercel as `SUPABASE_SERVICE_ROLE_KEY` (the connector cannot
  read secret keys).
- Google sign-in needs an OAuth client from Google Cloud pasted into Supabase; email link works
  without it.
- Turning off Vercel Authentication on production when he wants others in.
