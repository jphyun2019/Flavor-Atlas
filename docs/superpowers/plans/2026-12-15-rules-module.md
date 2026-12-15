# Rules Module Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A pure, unit-tested TypeScript module that derives region stars, XP, chef rank and ingredient stars from the cook log, fed today by `data/cuisine_data.json`, and shown on the map.

**Architecture:** `derive(dishes, cooks, data)` replays the cook log in time order once and returns a `GameState` plus an ordered event list (full recompute, nothing stored). Constants live in one table file. A small adapter turns today's data files into the module's inputs (each dish `count` becomes that many imported cooks); in Phase 2 Supabase rows replace the adapter and nothing else changes.

**Tech Stack:** TypeScript 5.6 (strict), Vite 5, Vitest (new dev dependency in `web/`).

**Spec:** `docs/superpowers/specs/2026-12-15-rules-module-design.md`

## Global Constraints

- New modules are strict TypeScript, no `// @ts-nocheck`.
- No stored point values anywhere (XP, stars, levels, scores). Everything comes from `derive`.
- `derive` is pure: no DOM, no `Date.now()`, no imports from `core.ts`, `state.ts` or other UI modules, so it can run on the server later.
- Every number comes from the spec tables; do not retune.
- Commits authored as `jphyun2019 <99457892+jphyun2019@users.noreply.github.com>`, no Claude co-author or session lines.
- Any visual change is checked with `npm run shots` and the images are looked at before reporting.

## Review Focus

1. A cook whose dish id is not in `dishes` (deleted or typo): ignore it, no crash. Test in Task 3.
2. Cooks given out of time order (backfilled): result must equal the sorted input. Test in Task 3.
3. Two cooks of one dish at the exact same timestamp: second is the 12-hour duplicate, not rewarded. Test in Task 3.
4. A dish with no `flavors` or a flavor id not in the reach table: counts as local tier, no crash. Test in Task 5.
5. XP exactly on a level boundary (e.g. 600): reports the new level (6) with 0 XP into it; XP past level 40 stays level 40. Test in Task 2.

---

## File structure

| File | Responsibility |
|---|---|
| `web/src/game/types.ts` | Input and output types shared by the game modules |
| `web/src/game/tables.ts` | Every constant from the spec, plus `levelFor(xp)` |
| `web/src/game/rules.ts` | `derive()`: cook guards, region points and stars, XP, ingredient stars, events |
| `web/src/game/fromData.ts` | Builds `derive` inputs from `cuisine_data.json` and `signatures.json` |
| `web/src/game/*.test.ts` | Vitest tests next to each module |
| `data/cuisine_data.json` | Sizes 1 to 3, new `sizeRule`, chicken stock out of tracked ingredients |
| `web/src/world.ts`, `draw.ts`, `ui.ts`, `index.html` | Show rank, XP bar and stars |

## Task 1: Data changes (sizes 1 to 3, chicken stock out)

**Files:** Modify `data/cuisine_data.json`, `web/src/world.ts`, `CLAUDE.md` (repository layout line says "size 1 to 5").

- [ ] **Step 1:** Write a throwaway script (not committed) that sets each cuisine's `size` from the "Agreed cuisine sizes" tables in the spec (column "New"), and sets `sizeRule` to `"size 1-3 = diversity (regional styles, range of techniques) and global prevalence; sets region star thresholds"`. Keep key order and formatting of the file (2-space JSON as it is now).
- [ ] **Step 2:** In the same script remove `chicken_stock` from `ingredients`, from every dish's `flavors` (append `"chicken stock"` to that dish's `also` if not present) and from every cuisine's `pantryOwned`.
- [ ] **Step 3:** Verify: `grep -c chicken_stock data/cuisine_data.json` prints `0`; a one-liner counting sizes prints `{3: 16, 2: 29, 1: 22}`.
- [ ] **Step 4:** In `web/src/world.ts` the empty-hub radius is `36+(c.size||2)*8` (tuned for 1 to 5). Change it to `36+(c.size||2)*13` so size 3 stays close to the old large hubs.
- [ ] **Step 5:** `npm run site` passes. `npm run dev` and `npm run shots`; look at the shots for broken banners or hubs.
- [ ] **Step 6:** Commit: `Set cuisine sizes 1 to 3; stop tracking chicken stock`.

## Task 2: Tables and rank curve

**Files:** Create `web/src/game/types.ts`, `web/src/game/tables.ts`, `web/src/game/tables.test.ts`. Modify `web/package.json` (add `vitest` dev dependency, script `"test": "vitest run"`), root `package.json` (script `"test": "npm --prefix web test"`), CLAUDE.md commands block (`npm test`).

**Interfaces (Produces):**
```ts
// types.ts
export type Size = 1 | 2 | 3;
export type Reach = 'local' | 'regional' | 'global';
export interface Dish { id: string; cuisines: string[]; flavors: string[] }   // cuisines: home, or several for a truly shared dish
export interface Cook { dishId: string; at: string | null; loggedAt: string | null; imported: boolean } // at/loggedAt ISO 8601; null only for imported
export interface RulesData { size: Record<string, Size>; reach: Record<string, number> } // reach = number of pantry lists naming the ingredient
// tables.ts
export const REGION_POINTS: readonly [number, number, number];          // [2, 1, 2]
export const STAR_POINTS: Record<Size, readonly number[]>;              // 1:[5,10,15,25,40] 2:[5,10,25,40,60] 3:[5,15,30,50,80]
export const STAR_STAPLES: Record<Size, readonly number[]>;             // per star 1..5: 1:[0,0,1,3,5] 2:[0,0,2,4,7] 3:[0,0,3,5,9]
export const COOK_XP: readonly [number, number, number];                // [30, 25, 25]
export const STAPLE_BONUS_XP = 40, REPEAT_XP = 5, NEW_CUISINE_XP = 50, REGION_STAR_XP = 25, INGREDIENT_STAR_XP = 20;
export const INGREDIENT_STARS: Record<Reach, readonly number[]>;        // local [10,25,50,80,120] regional [15,40,75,120,180] global [20,50,100,170,260]
export const DAILY_CAP = 3, DUPLICATE_HOURS = 12, BACKDATE_DAYS = 7;
export const RANKS: readonly string[];  // 8 names, Dishwasher .. Executive Chef, 5 levels each
export const LEVEL_COST: readonly number[]; // 39 entries, LEVEL_COST[n-1] = cost from level n to n+1 = Math.round(100 * 1.08 ** (n-1) / 10) * 10
export function reachTier(lists: number): Reach;  // 0..2 local, 3..6 regional, 7+ global
export function levelFor(xp: number): { level: number; rank: string; into: number; next: number | null }; // next null at level 40
```

- [ ] **Step 1: Failing tests** in `tables.test.ts`:
  - `LEVEL_COST.length === 39`, first five `[100,110,120,130,140]`, last `1860`, sum `23900`.
  - `levelFor(0)` → level 1, `'Dishwasher'`; `levelFor(599)` → level 5; `levelFor(600)` → `{level: 6, rank: 'Prep Cook', into: 0}`; `levelFor(2730).rank === 'Line Cook'`; `levelFor(17240)` → level 36 `'Executive Chef'`; `levelFor(23900)` and `levelFor(99999)` → level 40, `next === null`.
  - `reachTier(0) === 'local'`, `reachTier(2) === 'local'`, `reachTier(3) === 'regional'`, `reachTier(6) === 'regional'`, `reachTier(7) === 'global'`.
- [ ] **Step 2:** `npm --prefix web install -D vitest && npm test` → FAIL (module missing).
- [ ] **Step 3:** Implement `types.ts` and `tables.ts` as above.
- [ ] **Step 4:** `npm test` → PASS; `npm run site` → passes typecheck.
- [ ] **Step 5:** Commit: `Rules tables and rank curve`.

## Task 3: Cook replay with guards, region points and stars

**Files:** Create `web/src/game/rules.ts`, `web/src/game/rules.test.ts`.

**Interfaces (Produces):**
```ts
export interface DishState { cooks: number; rewarded: number; staple: boolean; first: string | null }
export interface CuisineState { points: number; staples: number; dishes: number; stars: number }
export type GameEvent =
  | { kind: 'new_dish' | 'staple'; dishId: string; cook: number }
  | { kind: 'new_cuisine'; cuisine: string; cook: number }
  | { kind: 'region_star'; cuisine: string; stars: number; cook: number }
  | { kind: 'ingredient_star'; ingredient: string; stars: number; cook: number }
  | { kind: 'level_up'; level: number; rank: string; cook: number };
export interface GameState {
  xp: number; level: ReturnType<typeof levelFor>;
  dishes: Record<string, DishState>; cuisines: Record<string, CuisineState>;
  ingredients: Record<string, { score: number; tier: Reach; stars: number }>;
  events: GameEvent[];   // in replay order; `cook` = index into the sorted cook list
}
export function derive(dishes: Dish[], cooks: Cook[], data: RulesData): GameState;
```

Replay order: imported cooks first (in input order), then dated cooks sorted by `at`, ties by input order. A cook is **rewarded** unless one of these holds (imported cooks skip all three):
- its `at` calendar day (`at.slice(0, 10)`) already has 3 rewarded cooks;
- the same dish has a rewarded cook less than 12 hours earlier (same timestamp counts);
- `at` is more than 7 days before `loggedAt`.

Only rewarded cooks count anywhere (`DishState.rewarded`, staples, points, XP). `DishState.cooks` counts all. A dish's nth rewarded cook (n = 1..3) adds `REGION_POINTS[n-1]` to **each** cuisine in `dish.cuisines`; `staple` when `rewarded >= 3`. Stars = highest k where `points >= STAR_POINTS[size][k-1]` and `staples >= STAR_STAPLES[size][k-1]`. Cooks for unknown dish ids are skipped. This task leaves XP and ingredients at zero/empty; Task 4 and 5 fill them.

- [ ] **Step 1: Failing tests** (`size` 1/2/3 cuisines `s`, `m`, `l` in a fixture `RulesData`):
  - one dish cooked once → cuisine points 2, stars 0; three different dishes once → points 6, stars 1 (size 1 needs 5).
  - one dish cooked 5 times (days apart) → points 5, staples 1, `rewarded` 5.
  - size 1, 5 dishes × 3 cooks → points 25, staples 5 → stars 4 (★5 needs 40). Size 3 with 14 dishes once and 2 dishes × 3 (38 points, 2 staples) → stars 2 (★3 needs 3 staples).
  - shared dish with `cuisines: ['m','l']` cooked once → both get 2 points.
  - 4 dated cooks of different dishes on one day → only 3 rewarded.
  - same dish at `T` and `T+11h` → second not rewarded; at `T+12h` → rewarded; identical timestamps → second not rewarded.
  - `at` 8 days before `loggedAt` → not rewarded; 7 days → rewarded.
  - imported cooks: 5 imported cooks of 5 dishes with `at: null` → all rewarded (cap skipped).
  - cooks in shuffled order give a `GameState` deep-equal to sorted order.
  - cook with unknown `dishId` → ignored, no throw.
  - events: first cook emits `new_dish` then (Task 4 adds `new_cuisine`); third rewarded cook emits `staple`; crossing ★1 emits `region_star` with `stars: 1`.
- [ ] **Step 2:** `npm test` → new tests FAIL.
- [ ] **Step 3:** Implement `derive` with the rules above.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit: `Rules: cook guards, region points and stars`.

## Task 4: XP and level

**Files:** Modify `web/src/game/rules.ts`, `web/src/game/rules.test.ts`.

XP per rewarded cook of a dish: nth = 1..3 → `COOK_XP[n-1]`, plus `STAPLE_BONUS_XP` on the 3rd; later → `REPEAT_XP`. A shared dish earns cook XP once. `NEW_CUISINE_XP` the first time any cuisine gets a rewarded cook (each cuisine of a shared dish). `REGION_STAR_XP * k` when a cuisine reaches star k; `INGREDIENT_STAR_XP * k` when an ingredient reaches star k (Task 5 emits those). `level_up` event each time `levelFor(xp).level` rises, after the cook's XP is all added.

- [ ] **Step 1: Failing tests:** one dish cooked once in a new cuisine → xp 80 (30 + 50); same dish 3 times → 30+25+25+40+50 = 170 plus 25 for ★1 (5 points) = 195; 4th and 5th cooks → 205; shared dish over 2 cuisines cooked once → 30 + 50 + 50 = 130; reaching ★1 then ★2 adds 25 then 50; a log that crosses 600 XP emits `level_up` with level 6 `'Prep Cook'`.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit: `Rules: XP and rank`.

## Task 5: Ingredient stars

**Files:** Modify `web/src/game/rules.ts`, `web/src/game/rules.test.ts`.

For each flavor id in a rewarded cook's dish: score = rewarded cooks using it × 1 + distinct dishes × 3 + distinct cuisines × 3 (cuisines of the dish). Tier = `reachTier(data.reach[id] ?? 0)`. Stars = count of `INGREDIENT_STARS[tier]` thresholds reached. Emits `ingredient_star` and adds XP (Task 4 rule).

- [ ] **Step 1: Failing tests:** global ingredient (reach 15) in one dish cooked once → score 7, stars 0; same in 2 dishes of 2 cuisines, 1 cook each → 2 + 6 + 6 = 14, stars 0 (global ★1 is 20); local ingredient (reach 1) at that log → 14 → stars 1, plus 20 XP; flavor missing from `reach` → tier `'local'`; dish with `flavors: []` → no ingredient entries, no throw.
- [ ] **Step 2–4:** FAIL, implement, PASS.
- [ ] **Step 5:** Commit: `Rules: ingredient stars`.

## Task 6: Adapter and Jonny's standing

**Files:** Create `web/src/game/fromData.ts`, `web/src/game/fromData.test.ts`.

**Interfaces (Produces):**
```ts
export function inputsFromData(cd: typeof import('../../../data/cuisine_data.json'), sig: typeof import('../../../data/signatures.json')):
  { dishes: Dish[]; cooks: Cook[]; data: RulesData };
export function currentState(): GameState; // derive(...inputsFromData(CD, SIG)), computed once
```
Each `cuisine_data.json` dish → `Dish { id, cuisines: [cuisine], flavors }` and `count` imported cooks (`at: null, loggedAt: null, imported: true`), in file order. `size` from each cuisine. `reach[id] = sig.ingredients[i].cuisines.length`.

- [ ] **Step 1: Failing test** pinning today's standing: Korean `points 36, stars 3`; Sichuan `19, 2`; Japanese `20, 2`; the set of cuisines with stars ≥ 2 is exactly `korean, sichuan, japanese`; `level.rank === 'Line Cook'`; `ingredients.soy_sauce.stars === 3`; no `chicken_stock` key. Record the exact XP and level the implementation produces in the test once it matches these (the spec's 3,200 estimate left out ingredient-star XP, so expect about 4,200 and level 19 or 20).
- [ ] **Step 2–4:** FAIL, implement, PASS.
- [ ] **Step 5:** Commit: `Rules: adapter from data files`.

## Task 7: Show it on the map

**Files:** Modify `web/index.html`, `web/src/ui.ts`, `web/src/draw.ts`, `web/src/styles.css`.

- [ ] **Step 1:** Header: rank name, level and an XP bar (`into / next`) from `currentState()`, styled like the existing `.stat` blocks.
- [ ] **Step 2:** Banners: a row of 5 small stars (filled to `cuisines[id].stars`) under each cuisine name; region card shows points to the next star and staples needed.
- [ ] **Step 3:** `npm run site` passes; `npm test` passes; `npm run shots` and look at the images (header, a starred banner like Korean, an unstarred one).
- [ ] **Step 4:** Commit: `Show rank, XP and region stars`. Stop and show Jonny the screenshots.
