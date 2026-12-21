# Player accounts and saved progress Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Supabase login, a shared dish catalog, per-player cook logs and server-written progress snapshots, with Vercel endpoints for every write, and the site reading the signed-in player's save.

**Architecture:** Postgres tables with row-level security in the existing Supabase project; all writes go through Vercel functions in `web/api` that run `web/src/game/rules.ts` and write with the service key. Endpoint logic lives in plain functions over a `Store` interface so it is unit tested against an in-memory store. The site loads the session and save before the map modules evaluate.

**Tech Stack:** Supabase (Postgres 17, Auth), `@supabase/supabase-js` v2, Vercel functions (Node, Web `Request`/`Response` handlers), Vite + TypeScript, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-16-accounts-and-saves-design.md`

## Global Constraints

- Supabase project ref `ktdpboebplopievogazj`. Migrations live in `supabase/migrations/` and are applied with the Supabase connector's `apply_migration`.
- Players never write `progress`, `cooks`, `dishes` or `ingredients` directly; only the service key (endpoints, seed) does.
- `derive` from `web/src/game/rules.ts` is the only scoring code; the server imports it, never copies it.
- `web/api` must not import anything outside `web/` (Vercel root directory is `web`).
- New modules are strict TypeScript (no `// @ts-nocheck`).
- Backdating at most 7 days (`BACKDATE_DAYS`), no future dates beyond 10 minutes; caps are applied by `derive`, not rejected.
- Dish ids stay as today (`cuisine_data.json` ids equal signature ids; 4 off-list ids kept).
- Commits authored as jphyun2019 with no Claude co-author line. Branch `claude/project-thread-17n1jw`.
- Every visual change is checked with `npm run shots` and the images are looked at.

## Review Focus

1. Signed-out visitor or expired session: fresh empty map, Sign in button, no page errors.
2. A cook's local offset survives the round trip: `cooked_at` + `utc_offset` rebuild `at` as e.g. `2026-12-16T20:00:00-05:00`, so the daily cap counts by local date.
3. Anon or signed-in clients inserting into `cooks`/`progress` or updating `dishes` with the publishable key are refused by RLS.
4. A hidden or unknown dish id in `POST /api/cooks` returns 400; deleting another player's cook returns 404.
5. A new dish whose name differs from an existing one in the same cuisine only by case or spacing returns 409.

---

### Task 1: Schema and row-level security

**Files:**
- Create: `supabase/migrations/20261216193640_accounts.sql`

**Interfaces:**
- Produces: tables `cuisines`, `ingredients`, `dishes`, `profiles`, `cooks`, `progress` with columns exactly as the spec's Schema section (snake_case), plus a unique index `dishes_name_cuisine` on `(lower(regexp_replace(trim(name), '\s+', ' ', 'g')), (cuisines[1]))` and the same normalized-name unique index on `ingredients`.

- [ ] **Step 1:** Write the migration: tables, foreign keys (`cooks.dish -> dishes.id`, `cooks.player`, `profiles.id`, `progress.player -> auth.users.id on delete cascade`), checks (`size between 1 and 3`, `status in ('live','hidden')`, `source in ('research','player')`, `utc_offset between -840 and 840`), index `cooks(player, cooked_at)`.
- [ ] **Step 2:** RLS: enable on all six tables. Policies: `select` on `cuisines` for all; `select` on `dishes` and `ingredients` where `status = 'live'` for all; `select` on `profiles`, `cooks`, `progress` where the row's player is `auth.uid()`. No insert/update/delete policies.
- [ ] **Step 3:** Apply with `apply_migration` (name `accounts`), then run `get_advisors` (security) and fix anything it flags on these tables.
- [ ] **Step 4: Verify RLS** with `execute_sql`: `set local role anon; insert into cooks ...` fails with a policy error; `set local role anon; select count(*) from cuisines` succeeds (0 rows is fine).
- [ ] **Step 5:** Commit `Add Supabase schema for accounts, catalog and saves`.

### Task 2: Seed the catalog and Jonny's import

**Files:**
- Create: `tools/seed_sql.py`

**Interfaces:**
- Produces: `python3 tools/seed_sql.py [--player <uuid>]` writes `build/seed/NN_*.sql` files, each under 400 KB, with `insert ... on conflict (id) do update` (idempotent).

- [ ] **Step 1:** Implement: `cuisines` from `data/cuisine_data.json` (id, name, native, region, size). `ingredients` from `signatures.json` `ingredients` (id, name, native, native_by, type, cuisines) plus any `cuisine_data.json` ingredient id not already present; `source = 'research'`. `dishes` from each cuisine's `dishes` (cuisines = [that cuisine]; a dish id in several cuisines merges their ids into one row's `cuisines`) plus `offList`; Jonny's 35 dishes from `cuisine_data.json` fill `ingredients` (from `flavors`), `english`, `note`, `lineage`, `lineage_type`, `lineage_note`, `also` on their row. With `--player`: also `delete from cooks where player = X and imported` then one imported cook per `count` (cooked_at and logged_at null).
- [ ] **Step 2:** Run it and apply each file with `execute_sql`.
- [ ] **Step 3: Verify:** `select count(*)` gives 67 cuisines, dishes equal to the script's printed total (about 2,784), ingredients equal to its printed total (at least 507). Running the files a second time changes no counts.
- [ ] **Step 4:** Commit `Seed script for the shared catalog` (generated SQL in `build/` is not committed).

### Task 3: Server core (store, progress, validation)

**Files:**
- Create: `web/api/_lib/store.ts`, `web/api/_lib/memStore.ts`, `web/api/_lib/progress.ts`, `web/api/_lib/validate.ts`
- Modify: `web/src/game/tables.ts` (add `export const RULES_VERSION = 1;`), `web/tsconfig.json` (include `api`), `web/package.json` (vitest picks up `api/**/*.test.ts`)
- Test: `web/api/_lib/progress.test.ts`, `web/api/_lib/validate.test.ts`

**Interfaces:**
- Produces (`store.ts`):
  ```ts
  export interface CatalogDish { id: string; name: string; cuisines: string[]; ingredients: string[]; status: 'live' | 'hidden'; source: 'research' | 'player' }
  export interface CookRow { id: string; player: string; dish: string; cookedAt: string | null; utcOffset: number | null; loggedAt: string | null; imported: boolean; note: string | null }
  export interface ProgressRow { player: string; xp: number; level: number; gold: number; cuisines: Record<string, CuisineState>; ingredients: Record<string, IngredientState>; dishes: Record<string, DishState>; quests: unknown[]; rulesVersion: number; updatedAt: string }
  export interface Profile { id: string; chefName: string | null; avatarDish: string | null; createdAt: string }
  export interface Store {
    cuisineSizes(): Promise<Record<string, Size>>;
    dishes(ids: string[]): Promise<CatalogDish[]>;
    findDishByName(name: string, cuisine: string): Promise<CatalogDish | null>;
    insertDish(d: NewDish, addedBy: string): Promise<CatalogDish>;
    findIngredientByName(name: string): Promise<{ id: string } | null>;
    ingredientIds(ids: string[]): Promise<string[]>;
    insertIngredient(i: NewIngredient, addedBy: string): Promise<{ id: string }>;
    cooks(player: string): Promise<CookRow[]>;
    insertCook(c: Omit<CookRow, 'id'>): Promise<CookRow>;
    deleteCook(player: string, id: string): Promise<boolean>; // false if not that player's
    progress(player: string): Promise<ProgressRow | null>;
    saveProgress(p: ProgressRow): Promise<void>;
    players(): Promise<string[]>;
    profile(player: string): Promise<Profile | null>;
    upsertProfile(p: Partial<Profile> & { id: string }): Promise<Profile>;
  }
  ```
  `NewDish = { name; native?; roman?; english?; cuisines: string[]; ingredients: string[]; category }`, `NewIngredient = { name; native?; type; cuisines: string[] }`.
- Produces (`progress.ts`): `toRulesCook(c: CookRow): Cook`; `recompute(store: Store, player: string, now: string): Promise<ProgressRow>`; `toGameState(p: ProgressRow): GameState` (events `[]`).
- Produces (`validate.ts`): `checkCook(input: { dish: string; at: string }, dish: CatalogDish | undefined, now: string): string | null` (error message or null); `slugId(name: string, cuisine: string, taken: (id: string) => Promise<boolean>): Promise<string>`; `normName(s: string): string`.
- `memStore.ts`: `memStore(seed?: Partial<...>): Store` backed by arrays, used only by tests.

- [ ] **Step 1: Failing tests** in `progress.test.ts`:
  - `toRulesCook` of `{cookedAt:'2026-12-17T01:00:00.000Z', utcOffset:-300}` gives `at === '2026-12-16T20:00:00-05:00'`; imported rows give `at === null`.
  - `recompute` on a mem store with 3 cooks of one dish writes a row whose `dishes[id].staple === true`, `xp` equals `derive(...)`'s xp, and `rulesVersion === RULES_VERSION`.
  - `toGameState(row).cuisines` deep-equals `row.cuisines` and `events` is `[]`.
- [ ] **Step 2: Failing tests** in `validate.test.ts`: `checkCook` returns errors for unknown dish, hidden dish, `at` 8 days before `now`, `at` 11 minutes after `now`, `at` with no offset (`'2026-12-16T20:00:00'`); null for `at` 6 days back. `normName('  Kimchi   Jjigae ') === 'kimchi jjigae'`. `slugId('Kimchi Jjigae','korean', taken)` gives `kimchi_jjigae`, and `kimchi_jjigae_2` when that is taken.
- [ ] **Step 3:** Run `npm --prefix web test`; new tests fail.
- [ ] **Step 4:** Implement the four files. `recompute` reads cooks, the dishes they reference, cuisine sizes, runs `derive`, saves and returns the row.
- [ ] **Step 5:** Run `npm --prefix web test` and `npm --prefix web run typecheck`; all pass.
- [ ] **Step 6:** Commit `Server core: store interface, progress snapshots, validation`.

### Task 4: Endpoints

**Files:**
- Create: `web/api/_lib/handlers.ts`, `web/api/_lib/supabaseStore.ts`, `web/api/_lib/http.ts`, `web/api/me.ts`, `web/api/profile.ts`, `web/api/cooks.ts`, `web/api/cooks/[id].ts`, `web/api/dishes.ts`, `web/api/ingredients.ts`, `web/api/admin/recompute.ts`
- Modify: `web/package.json` (dependency `@supabase/supabase-js`)
- Test: `web/api/_lib/handlers.test.ts`

**Interfaces:**
- Consumes: Task 3's `Store`, `recompute`, `checkCook`, `slugId`, `normName`.
- Produces (`handlers.ts`), each returning `{ status: number; body: unknown }`:
  `getMe(s, uid, now)` -> `{ profile, progress }` (creates the profile, recomputes when progress is missing or `rulesVersion < RULES_VERSION`);
  `patchProfile(s, uid, body)` (chef name 2 to 24 chars, unique -> 409; avatar must be a dish the player has cooked);
  `postCook(s, uid, body, now)` -> 201 `{ cook, progress }`; `deleteCook(s, uid, id, now)` -> 200 `{ progress }` or 404;
  `postDish(s, uid, body, isAdmin)` -> 403 unless admin, 400 unknown cuisine or ingredient, 409 duplicate, 201 `{ dish }`;
  `postIngredient(s, uid, body, isAdmin)` same pattern; `postRecompute(s, isAdmin, now)` -> `{ players: n }`.
- Produces (`http.ts`): `withUser(req: Request, fn: (uid: string) => Promise<{status; body}>): Promise<Response>` verifies `Authorization: Bearer` with `supabase.auth.getUser(token)` (401 otherwise); `isAdmin(uid)` reads `ADMIN_USER_IDS` (comma-separated). Route files export `GET`/`POST`/`PATCH`/`DELETE` functions taking `Request`.
- Env: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_USER_IDS`.

- [ ] **Step 1: Failing tests** in `handlers.test.ts` with `memStore`: `postCook` with a hidden dish -> 400; valid cook -> 201 and `progress.dishes[id].cooks === 1`; `deleteCook` of another player's cook -> 404; `postDish` non-admin -> 403; `postDish` `'  bulgogi '` in `korean` when `Bulgogi` exists -> 409; new dish -> 201 with `source: 'player'` and `added_by` set; `getMe` for a new user creates a profile and an all-zero progress row; `getMe` with `rulesVersion: 0` recomputes; `patchProfile` with a taken chef name -> 409.
- [ ] **Step 2:** Run tests; they fail.
- [ ] **Step 3:** Implement `handlers.ts`, then `supabaseStore.ts` (maps snake_case columns to the `Store` types), `http.ts` and the route files.
- [ ] **Step 4:** Run `npm --prefix web test` and `npm --prefix web run build`; pass.
- [ ] **Step 5:** Commit `API endpoints for profile, cooks, catalog and recompute`.

### Task 5: Site reads the player's save

**Files:**
- Create: `web/src/player.ts`, `web/src/signin.ts`
- Modify: `web/src/main.ts`, `web/src/core.ts`, `web/src/game/fromData.ts`, `web/src/hud.ts`, `web/.env.example`

**Interfaces:**
- Produces (`player.ts`, strict TS): `loadPlayer(): Promise<void>` (reads the Supabase session; signed in: `GET /api/me` plus a `cooks` and `dishes` select for the player's cooked dishes; signed out or any failure: empty); `player(): { signedIn: boolean; profile: Profile | null; dishes: MapDish[]; state: GameState }` where `MapDish` is today's `cuisine_data.json` dish shape (`id, name, native, english, cuisine, count, flavors, lineage, lineageType, lineageNote, also, note`) built from catalog rows and cook counts; `signInEmail(email: string)`, `signInGoogle()`, `signOut()`, `setAvatar(dishId: string)` (calls `PATCH /api/profile`).
- `core.ts` `D` becomes `{ ...DATA, dishes: player().dishes }`; `currentState()` returns `player().state`; `main.ts` awaits `loadPlayer()` and then dynamically imports the other modules in today's order.
- `hud.ts`: avatar uses `player().profile.avatarDish` instead of `localStorage 'fa.icon'`; signed out, the avatar slot is a Sign in button that opens `signin.ts`'s small panel (email field, Send link, Google button) in the existing dark linen panel style from `kit.ts`/`art.ts`.
- Env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (publishable key).

- [ ] **Step 1:** Implement `player.ts` and the `main.ts`/`core.ts`/`fromData.ts` changes; signed out shows the empty map.
- [ ] **Step 2:** Implement the Sign in button and panel.
- [ ] **Step 3:** `npm --prefix web test`, `npm --prefix web run build` pass.
- [ ] **Step 4:** `npm run shots` signed out: empty map, Sign in button, no page errors. Signed in (seed a test user via the admin API, pass its session to the screenshot page): map, HUD level, book and pantry match the save. Look at the images.
- [ ] **Step 5:** Commit `Site loads the signed-in player's save; sign in panel`.

### Task 6: Configure, import Jonny, docs

**Files:**
- Modify: `CLAUDE.md` (the stored-points rule and a Supabase section), `PLAN.md` (Phase 2 status and table list), `web/vercel.json` if function config is needed

- [ ] **Step 1:** Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL` on the Vercel project (Preview and Production) with the Vercel connector; set Supabase Auth site URL and redirect URLs to the production and preview domains.
- [ ] **Step 2 (Jonny):** paste a Supabase secret key into Vercel as `SUPABASE_SERVICE_ROLE_KEY`; sign in once on the preview; give his user id for `ADMIN_USER_IDS`.
- [ ] **Step 3:** Run `tools/seed_sql.py --player <Jonny's id>`, apply, call `POST /api/admin/recompute`; verify his progress row has the same xp and level as `currentState()` on main before this branch.
- [ ] **Step 4:** Update CLAUDE.md: points are stored only as the server-written `progress` snapshot, recomputed from the cook log by `rules.ts`; never written by a client. Update PLAN.md.
- [ ] **Step 5:** Commit `Docs: accounts, saves and Supabase setup`; open the PR.
