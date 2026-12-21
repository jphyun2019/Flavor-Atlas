# Cook Logging and AI Dish Checks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Players log cooks in the game through a Krillion-style search, propose missing dishes that an
AI checks and Jonny approves, and pick one of three AI-drawn sprites the first time any dish is cooked.

**Architecture:** Browser search over a generated catalog with aliases (no AI per search). Vercel
functions in `web/api` do every write and every AI call through one budgeted wrapper. Sprites are JSON
drawing steps interpreted by a pure, strict TypeScript engine shared by browser and server. The rules
module stays the only scorer; it gains award keys so earned XP is never taken back.

**Tech Stack:** Vite + TypeScript, Vitest, Vercel functions (Node ESM, `.js` import suffixes),
Supabase Postgres, `@anthropic-ai/sdk`, Python seed tools.

**Spec:** `docs/superpowers/specs/2026-12-17-cook-logging-and-ai-checks-design.md` (read it with this plan).

## Global Constraints

- Relative imports in `web/api` and `web/src/game` end in `.js`. New modules are strict TypeScript (no `@ts-nocheck`).
- Points only from `web/src/game/rules.ts`; `progress` is written only by `recompute`. Bump `RULES_VERSION` (to 2) in Task 1.
- `ANTHROPIC_API_KEY` server only, never `VITE_`. Models: sprites `claude-opus-5-5`, dish check and aliases `claude-sonnet-5-5`, both with adaptive thinking and `fallbacks: "default"` (beta `server-side-fallback-2026-07-01`).
- Caps (env, with defaults): `AI_ENABLED` (`1`), `AI_DAILY_USD` (`2`), `AI_MONTHLY_USD` (`10`). Per player per day: 3 dish checks, 5 sprite sets, counted when a call starts. Sprites stop at 80% of either cap. Admin redraws skip the per-player allowance, not the $ caps.
- Prices per million tokens: Opus 5.5 $4 in / $20 out, Sonnet 5.5 $2 / $10, cache reads 10% of input.
- `DAILY_CAP = 5` rewarded cooks per local day; `DUPLICATE_HOURS` removed; `COOKS_PER_DAY = 20` logs per 24 h stays.
- Player text (dish name up to 80 chars, description up to 200) reaches only the dish-check prompt, fenced as data. Never the sprite prompt.
- Commits authored as jphyun2019, no co-author line. Stop at each **Checkpoint** for Jonny's review with screenshots (`npm run shots`) for anything visual.
- No em dashes in UI copy.

## Review Focus

- Two players pick a sprite for the same dish at once: exactly one wins; the other gets `409 picked_first` with the winner's sprite and no cook saved (Task 7 test).
- A cook is deleted and relogged, or a star is lost and regained: XP never drops and never pays twice (Task 1 tests).
- AI call throws or times out after the allowance was taken: the allowance is refunded and the ledger row marked failed (Task 4 test).
- Model returns ids that are not in the candidate list, an unknown cuisine, or step lists out of bounds: they are dropped server-side, never stored (Tasks 3, 8 tests).
- A pending dish is readable only by its proposer, players who cooked it, and admins; anon and other players cannot see it (Task 2 SQL check).

---

### Task 1: Rules: cap 5, no 12-hour rule, pending cooks, award keys

**Files:**
- Modify: `web/src/game/tables.ts`, `web/src/game/types.ts`, `web/src/game/rules.ts`, `web/src/game/rules.test.ts`, `docs/superpowers/specs/2026-12-15-rules-module-design.md`, `CLAUDE.md`

**Interfaces:**
- Produces: `Cook.pays?: boolean` (default true; false for pending, rejected or hidden dishes: the cook takes a daily slot, earns nothing, does not advance the dish's cook count).
- Produces: `GameState.awards: string[]`, the award keys this log earns: `cook:<dish>:<n>`, `staple:<dish>`, `cuisine:<cuisine>`, `star:<cuisine>:<k>`, `inglevel:<ingredient>:<k>`.
- Produces: `awardXp(key: string): number` (30/25/25 for n 1 to 3, 5 after; `STAPLE_BONUS_XP`; `NEW_CUISINE_XP`; `REGION_STAR_XP * k`; `ingredientLevelXp(k)`; 0 for unknown).
- Produces: `keptXp(stored: string[], derived: string[]): { awards: string[]; xp: number }` (union, sorted; xp = sum of `awardXp`).

- [ ] **Step 1: Write failing tests** in `rules.test.ts`:
  `five rewarded cooks a day` (6 cooks same local day, 5 different dishes plus one: 6th earns nothing),
  `same dish twice in an hour both count` (second gives 25 XP),
  `pending cook takes a slot and pays nothing` (4 paying + 1 `pays:false` + 1 paying on the same day: last earns nothing; pending dish has `rewarded` 0),
  `awards list keys` (one cook of kimchi_jjigae in korean: awards contain `cook:kimchi_jjigae:1` and `cuisine:korean`),
  `keptXp keeps lost awards and never double pays` (stored `[cook:a:1, star:korean:1]`, derived `[cook:a:1]` gives xp 30 + 25 and both keys).
- [ ] **Step 2:** `npm test` in `web`: new tests FAIL.
- [ ] **Step 3:** Implement: `DAILY_CAP = 5`, delete `DUPLICATE_HOURS` and its use, `RULES_VERSION = 2`, `pays` handling in `derive`, push keys into `state.awards` wherever XP is added, export `awardXp` and `keptXp`. `derive`'s own `xp` stays the sum for this log.
- [ ] **Step 4:** `npm test` and `npm run typecheck`: PASS (update older tests that assumed the 12-hour rule or cap 3).
- [ ] **Step 5:** Update the rules spec (cap, no duplicate rule, award keys) and CLAUDE.md's "rule that matters most" ("points are earned once from the cook log and kept; derived values like stars follow the log"). Commit: `Rules: 5 cooks a day, no 12-hour rule, pending cooks, award keys keep earned XP`.

### Task 2: Schema and store

**Files:**
- Create: `supabase/migrations/20261217133052_cook_logging.sql`
- Modify: `web/api/_lib/store.ts`, `web/api/_lib/memStore.ts`, `web/api/_lib/supabaseStore.ts`, their tests, `tools/seed.py`

**Interfaces (Store additions; memStore and supabaseStore both implement them):**
- `CatalogDish` gains `status: 'live' | 'hidden' | 'pending' | 'rejected'`, `sprite: SpriteData | null`, `aliases: string[]`, `category: string | null`.
- `setSpriteIfEmpty(dish: string, s: SpriteData): Promise<SpriteData | null>` (null when set; the existing sprite when someone was first; one conditional `update ... where sprite is null`).
- `setSprite(dish: string, s: SpriteData): Promise<void>` (admin redraw).
- `insertCook` accepts `clientId: string` (uuid); `cookByClientId(player, clientId): Promise<CookRow | null>`.
- `insertPendingDish(id, d: NewDish & { proposal: Proposal }, addedBy): Promise<CatalogDish>`; `pendingDishes(): Promise<PendingDish[]>`; `updateDish(id, patch)`; `moveCooks(fromDish, toDish): Promise<string[]>` (returns affected players); `rejectedName(normName, cuisine): Promise<boolean>`; `pendingCount(player): Promise<number>`; `playersWithCooksOf(dish): Promise<string[]>`.
- `ProgressRow` gains `awards: string[]`.
- `drafts`: `putDraft(d: SpriteDraft)`, `draftFor(player, key: string): Promise<SpriteDraft | null>` (unexpired only; key is a dish id or `proposal:<normName>`).
- `ai`: `aiSpend(sinceIso): Promise<number>` (micro-dollars), `aiCount(player, kind, sinceIso)`, `aiStart(row): Promise<string>`, `aiFinish(id, tokens, costMicros, ok)`.
- `notices`: `addNotice(player, kind: 'approved'|'merged'|'rejected', dish, into?)`, `takeNotices(player)` (returns unseen, marks seen).
- `checks`: `putCheck(c: DishCheck): Promise<string>`, `check(id, player): Promise<DishCheck | null>` (valid 1 hour).

- [ ] **Step 1:** Write the migration: `dishes.aliases text[] default '{}'`, `dishes.proposal jsonb`, status check `('live','hidden','pending','rejected')`; `cooks.client_id uuid` with unique `(player, client_id)`; `progress.awards jsonb default '[]'`; tables `sprite_drafts (id, player, key, options jsonb, status text check in ('held','picked','expired'), created_at, expires_at)`, `ai_calls (id, player, kind, dish, model, input_tokens, output_tokens, cost_micros, ok, started_at, finished_at)`, `dish_checks (id, player, input jsonb, verdict jsonb, created_at)`, `notices (id, player, kind, dish, into, created_at, seen_at)`; RLS on all new tables with no client policies except `notices` own-select; replace the dishes read policy with: live, or pending and (`added_by = auth.uid()` or the reader has an undeleted cook of it); revoke client writes on new tables.
- [ ] **Step 2:** Write failing memStore tests for `setSpriteIfEmpty` (second call returns the first sprite), `cookByClientId`, `draftFor` ignoring expired rows, `moveCooks`.
- [ ] **Step 3:** Implement memStore and supabaseStore; `npm test` PASS.
- [ ] **Step 4:** `tools/seed.py`: write `sprite = {"v":0,"handmade":true}` for every key of `DA` in `web/src/sprites.ts` (extract keys with a regex over the `const DA={` block) and load `aliases` from `data/aliases.json` when present.
- [ ] **Step 5:** Apply the migration to project `ktdpboebplopievogazj` with the Supabase connector; check with SQL as `anon` and as another user that a pending dish is invisible. Commit.

### Task 3: Sprite engine and drawing steps

**Files:**
- Create: `web/src/sprite/engine.ts` (pure grid primitives moved from `sprites.ts`: `SZ`, `G`, `px`, `at`, `el`, `rc`, `sh`, `inE`, `rng`, `seedOf`, `scat`, `strands`, `mound`, `K`, `bowl`, `pot`, `plate`, `curryPlate`, `tray`, `outline`), `web/src/sprite/steps.ts`, `web/src/sprite/png.ts`, `web/src/sprite/steps.test.ts`
- Modify: `web/src/sprites.ts` (import the engine; DOM parts stay)

**Interfaces:**
- `type Grid = (string | null)[]` (576 cells).
- `type Step` union and `SpriteData = { v: 1; steps: Step[]; model: string; chosenBy: string; createdAt: string } | { v: 0; handmade: true }`. Vocabulary is the builder's call; it must include the five templates with their options, ellipse, rect, pixel, mound, strands, scatter (named `K` motif or a patch up to 4 x 4), and colour fills that cover the hand sprites' patterns (solid, left/right shading, modulo checker, swirl threshold, vertical split) as data, never functions.
- `validSteps(x: unknown): Step[] | null` (bounds: at most 80 steps, coordinates -2 to 26, radii up to 14, colours `#rrggbb`, counts up to 20, known motifs).
- `drawSteps(steps: Step[], seed: number): Grid` (seeded with `seedOf(dishId)`, ends with `outline`).
- `encodePng(g: Grid, scale: number): Uint8Array` (node `zlib` in the server build; browser renders via canvas as today).
- `similarity(a: Grid, b: Grid): number` (share of the 576 cells with the same colour, empty cells included).

- [ ] **Step 1: Write failing tests**: `engine move keeps every hand sprite identical` (snapshot the grids of all `DA` dishes before the move, compare after); `five hand sprites as steps draw identically` (sundubu_jjigae, jjajangmyeon, bulgogi, miyeokguk, pajeon as step lists equal their `DA` grids); `validSteps drops out-of-bounds and unknown motifs`; `similarity of a sprite with itself is 1`.
- [ ] **Step 2:** Run: FAIL. **Step 3:** Implement. **Step 4:** `npm test`, `npm run typecheck`, `npm run shots`: PASS, map sprites unchanged in the screenshots.
- [ ] **Step 5:** Commit: `Sprite engine as a pure module; drawing steps as data`.

### Task 4: AI wrapper with ledger and caps

**Files:**
- Create: `web/api/_lib/ai.ts`, `web/api/_lib/ai.test.ts`
- Modify: `web/package.json` (add `@anthropic-ai/sdk`)

**Interfaces:**
- `type AiKind = 'check' | 'sprite' | 'alias' | 'redraw'`.
- `interface Model { call(req: AiRequest): Promise<{ json: unknown; inputTokens: number; outputTokens: number; cacheReadTokens: number; model: string }> }` (real one wraps `client.beta.messages.create` with `output_config.format` JSON schema; tests pass a fake).
- `allowance(s: Store, player: string, kind: AiKind, now: string, admin: boolean): Promise<'ok' | 'player_limit' | 'budget' | 'off'>`.
- `runAi<T>(s: Store, m: Model, opts: { player; kind; dish?; admin; now; req: AiRequest; parse: (j: unknown) => T | null }): Promise<{ ok: true; value: T } | { ok: false; reason: 'player_limit' | 'budget' | 'off' | 'failed' }>`: checks `allowance`, writes the ledger row first (counts toward the player's limit), calls, prices the tokens, finishes the row; on throw or `parse` null the row is marked `ok = false` and does not count toward the player's limit (refund), but its cost counts toward the $ caps.
- `costMicros(model: string, inTok: number, outTok: number, cacheRead: number): number`.

- [ ] **Step 1: Failing tests**: 6th sprite call in a day is `player_limit`; sprite refused at 80% of `AI_DAILY_USD` while a check still runs; `AI_ENABLED=0` gives `off`; a throwing model refunds the allowance; admin redraw ignores the per-player limit but not the $ cap; `costMicros('claude-opus-5-5', 1e6, 1e6, 0) === 24_000_000`.
- [ ] **Steps 2 to 4:** fail, implement, pass. **Step 5:** Commit.

### Task 5: Sprite generation

**Files:**
- Create: `web/api/_lib/spriteGen.ts`, `web/api/_lib/spriteGen.test.ts`, `web/api/_lib/prompts/sprite.md`, `web/api/sprites/draft.ts`

**Interfaces:**
- `spriteDraft(s: Store, m: Model, player: string, target: { dish: string } | { proposal: DishCheck }, now: string, admin = false): Promise<Result>`: returns `{ draftId, options: Step[][] }` (1 to 3 options) or 503 `{ error: 'ai_unavailable' }` / 429 `{ error: 'player_limit' }`. Reuses an unexpired held draft for the same player and key at no cost.
- Flow: build prompt (style rules from CLAUDE.md "Art conventions", vocabulary, 8 reference sprites as steps plus a PNG contact sheet, the 6 nearest dishes by cuisine then category as a "don't copy" sheet, the dish's catalog entry or the checked draft only); call 1 returns `{ options: Step[][] }` (3); drop invalid ones and ones with `similarity >= 0.9` to any stored or hand sprite; call 2 sends the renders back for one fix pass; if fewer than 2 remain, one automatic retry with `kind` charged to the $ cap only. Store as a held draft for 24 hours.
- `POST /api/sprites/draft` body `{ dish }`: only for a live dish with `sprite` null that the caller is about to cook; `maxDuration = 300`.

- [ ] **Step 1: Failing tests (fake Model)**: three valid options returned; a near-copy option is dropped; a second request within 24 h returns the same draft without a model call; a dish that already has a sprite returns 409 `has_sprite`; the prompt for a proposal contains the draft name and not the player's raw input string.
- [ ] **Steps 2 to 4:** fail, implement, pass. **Step 5:** Commit.

### Task 6: Checkpoint: sprite spike with real calls

- [x] **Step 1:** Ask Jonny for the API key for local use (or set it in Vercel and run on a preview). Run `node tools/sprite_spike.mjs kimchi_jjigae japchae pho pad_thai tacos_al_pastor` (create this script: calls `spriteDraft` with the real model against memStore seeded from `dex.json`, writes `build/spike/<dish>.png` contact sheets with the three options next to hand sprites at 8x).
- [x] **Step 2:** Record real token use per call and update the spec's cost table.
- [ ] **Step 3:** Show Jonny the sheets and costs. Stop. Tune the prompt or vocabulary on his feedback before Task 7.

### Task 7: Logging endpoint with sprite pick

**Files:**
- Modify: `web/api/_lib/handlers.ts`, `web/api/_lib/handlers.test.ts`, `web/api/_lib/progress.ts`, `web/api/_lib/progress.test.ts`, `web/api/cooks/[id].ts`

**Interfaces:**
- `postCook` body `{ dish, at, note?, clientId, pick?: { draftId, option: number }, plate?: true }`. Order: same `clientId` returns the earlier result (200); dish must be live or pending (a pending dish id reaches a player only through their own proposal or a `join` verdict); dish with `sprite` null needs `pick` (else 409 `needs_sprite`) unless `plate` and `allowance(...)` for sprites is not `ok` right now; `pick` calls `setSpriteIfEmpty`; when it returns another sprite, respond 409 `{ error: 'picked_first', sprite }` and save nothing.
- Response 201 `{ cook, before: ProgressSummary, progress }` so the client can show what changed.
- `recompute` passes `pays: status === 'live'`, merges `awards` with `keptXp`, stores `xp` from `keptXp`.
- `deleteCook`: if the deleted cook was the player's last cook of their `avatarDish`, set it to null.
- `patchProfile`: `avatarDish` must be a live dish the player has cooked.
- `checkDish` and `submitDish` return 503 `proposals_closed` when the AI cap is fully used.

- [ ] **Step 1: Failing tests**: double submit with one clientId makes one cook; `needs_sprite`; `picked_first` saves no cook; plate allowed only when the sprite allowance is refused; deleting the only cook keeps XP and lowers stars; avatar reset; avatar cannot be a pending dish; a sprite-less dish logs with the plate when the player's 5 sets are used.
- [ ] **Steps 2 to 4:** fail, implement, pass. **Step 5:** Commit.

### Task 8: Aliases and search

**Files:**
- Create: `data/aliases.json` (hand-written, see below), `web/src/game/search.ts`, `web/src/game/search.test.ts`
- Modify: `tools/export_dex.py` (merge aliases into `dex.json` as a 7th field per dish)

**Interfaces:**
- Aliases and dish ingredient lists are hand-written per cuisine in `data/research/dish_facts/<cuisine>.txt` (`id|ingredients|aliases`, `=` keeps cuisine_data flavors), no API cost. `tools/merge_dish_facts.py` validates them and writes `data/aliases.json` (up to 10 each, drops another dish's name) and `data/dish_ingredients.json`.
- `norm(s: string): string` (lower case, NFKD without marks, punctuation and spaces removed, leading "the" dropped, final "es" or "s" dropped).
- `search(index: SearchIndex, q: string, limit = 6): Hit[]` with `Hit = { id: string; score: number; via: 'exact' | 'prefix' | 'words' | 'typo' | 'native' }`; typo allowance by normalized query length: 0 up to 4, 1 for 5 to 7, 2 above (Damerau-Levenshtein); native-script queries match native names by prefix; never more than `limit`.
- `buildIndex(dex: Dex, extra: PlayerDish[]): SearchIndex`.

- [ ] **Step 1: Failing tests**: `"kimchi jigae"` finds `kimchi_jjigae` (typo); `"kimc"` prefix finds kimchi first; `"spicy tofu stew"` finds sundubu via alias words; `"김치찌개"` finds kimchi jjigae; `"pho"` (3 letters) needs an exact or prefix hit, no typo hits; `"zzzzzz"` returns `[]`.
- [ ] **Steps 2 to 4:** fail, implement, pass.
- [x] **Step 5:** Run `python3 tools/merge_dish_facts.py`, `python3 tools/export_dex.py`, `python3 tools/seed.py`. Commit the facts files for Jonny's spot-check in the PR.

### Task 9: Dish check and proposals

**Files:**
- Create: `web/api/_lib/dishCheck.ts`, `web/api/_lib/dishCheck.test.ts`, `web/api/_lib/prompts/check.md`, `web/api/dishes/check.ts`, `web/api/dishes/submit.ts`

**Interfaces:**
- `checkDish(s, m, player, body: { name: string; description?: string }, now): Promise<Result>`:
  free exits first (name invalid by `BAD_NAME` or length: 400; exact normalized match of a live name or alias: `{ verdict: 'listed', dish }` with no AI; 5 pending already: 429 `pending_limit`); candidates = 40 best search hits catalog-wide (live, pending, rejected) plus every dish of their cuisines, capped at 300; AI answers `{ same_as, close_to, real_dish, reason, draft: { cuisine, name, native, roman, english, category, ingredients, untracked } }`; server drops unknown ids, unknown cuisine (none means `no_cuisine`), unknown ingredients.
  Returns one of `{ verdict: 'listed', dish }`, `{ verdict: 'join', dish }` (pending), `{ verdict: 'stop', reason }` (not a real dish, rejected name, no cuisine), `{ verdict: 'new', checkId, draft }`.
- `submitDish(s, m, player, body: { checkId, pick: { draftId, option }, at, note?, clientId }, now)`: check valid and owned and under 1 hour; rerun the exact-name and pending exact-match test (someone may have just submitted: return `join`); create the pending dish (`slugId`), set its sprite from the pick, insert the cook; all or nothing (on any failure delete what was created).
- Sprite drafts for proposals use key `proposal:<norm(draft.name)>:<cuisine>` so a restart reuses the pictures.

- [ ] **Step 1: Failing tests**: exact alias match costs no AI call; same_as live gives `listed`; same_as pending gives `join`; rejected name gives `stop`; unknown id in `close_to` is dropped; submit after someone else's identical submission returns `join` and creates nothing; restart reuses the held sprite draft.
- [ ] **Steps 2 to 4:** fail, implement, pass. **Step 5:** Commit.

### Task 10: Jonny's queue

**Files:**
- Create: `web/api/admin/pending.ts`, `web/api/admin/dishes/[id].ts`, `web/api/admin/sprites/[id].ts`
- Modify: `web/api/_lib/handlers.ts`, tests

**Interfaces:**
- `GET /api/admin/pending`: pending dishes with sprite, proposer, proposal (input, verdict, reason, close candidates), cook count, grouped by likely copies (same normalized name or `same_as` each other).
- `POST /api/admin/dishes/:id` `{ action: 'approve', edits?: Partial<NewDish> } | { action: 'merge', into: string } | { action: 'reject' }`: approve sets live (and generates aliases, kind `alias`, admin); merge moves cooks (`moveCooks`), deletes the dish, archives its sprite in `sprite_drafts`; reject sets `rejected`. Every affected player is recomputed and gets a notice.
- `POST /api/admin/sprites/:id` `{}` returns a new draft (kind `redraw`, unlimited); `{ draftId, option }` sets it with `setSprite`.
- `GET /api/me` also returns `notices` (from `takeNotices`) and, for admins, `pendingCount`.

- [ ] **Step 1: Failing tests**: non-admin gets 403; approve with a cuisine edit moves the proposer's stars to that cuisine; merge into a live dish moves cooks and pays them; reject keeps cooks with no pay; notices appear once.
- [ ] **Steps 2 to 4:** fail, implement, pass. **Step 5:** Commit.

### Task 11: Game UI: cooked it, new dish, history, queue

**Files:**
- Create: `web/src/cook.ts` (cooked-it panel, picker, reward pop-up, new-dish flow), `web/src/queue.ts` (admin panel), styles in the existing kit
- Modify: `web/src/hud.ts` (dock slot "Cooked it", admin badge), `web/src/ui.ts` (dish card: "Cooked it again", history with delete), `web/src/player.ts` (`logCook`, `checkDish`, `submitDish`, `spriteDraft`, `deleteCook`, notices), `tools/screenshot.js` (new views)

- [ ] **Step 1:** Panel: search box (Task 8 index, built from `dex.json` plus every live player-made dish and the player's own pending and joined dishes, read from Supabase at load), up to 6 rows with sprite and flag, last row "It's not on the list"; date (now, back to 7 days), note (500); save. Unsprited dish: picker of 1 to 3 options; closing saves nothing. `picked_first`: "Another chef picked first" with the winner and "Log my cook". `ai_unavailable`: save with `plate: true` and "sprite coming soon".
- [ ] **Step 2:** Reward pop-up from `before` and `progress`: XP gained, level up, new stars, staple, ingredient levels, "5 of 5 rewarded today" when nothing paid.
- [ ] **Step 3:** New dish: name and description, then the verdict screens (listed: log that; join: "Already proposed, waiting for approval"; stop: the reason; new: draft card with name, cuisine, ingredients, confirm, then picker), then date and note, then submit.
- [ ] **Step 4:** After a save the page reloads its player state and keeps the camera (store `V` in `sessionStorage`, restore on boot). Notices show once on load.
- [ ] **Step 5:** Dish book (`book.ts`) lists live player-made dishes in their cuisine. Dish card: history (date, note, delete with confirm; cooks of rejected dishes marked "not approved"). Admin: queue panel with the actions from Task 10 and redraw.
- [ ] **Step 6:** `npm run site`, `npm run shots` with new views (panel, picker, reward, new dish, queue, phone width); look at every image. Commit.

### Task 12: Checkpoint: deploy and hand-over

- [ ] **Step 1:** Jonny sets `ANTHROPIC_API_KEY` in Vercel (production and preview) and a monthly limit on the key in the Anthropic Console; set `AI_DAILY_USD`, `AI_MONTHLY_USD`. Set `maxDuration = 300` on the AI routes.
- [ ] **Step 2:** Push the branch, open the PR (body starts with the attribution lines), check the preview end to end: log a listed dish with a sprite, an unsprited one, propose a new dish, approve it from the queue.
- [ ] **Step 3:** Update PLAN.md status. Ask Jonny before merging. Remind him production is behind Vercel Authentication.
