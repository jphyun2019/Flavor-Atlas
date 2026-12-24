# Flavor Atlas plan

Last updated 2026-12-15. Work top to bottom; stop after each step for Jonny's review.

## Status

| Done | Item |
|---|---|
| Yes | Dataset: 67 cuisines, 67 tracked ingredients, Jonny's 35 dishes with counts |
| Yes | Map: Patterson projection, territories on real borders, 37 big lakes, painted pixel-art terrain at FS 1.7 |
| Yes | Art: leaf-clump trees with variants, cliffs and beaches at water level, sea life, birds, butterflies |
| Yes | UI: region focus with eased flights, draggable dishes that drift to an even spread, centred banners, regions dropdown |
| Yes | Port from the single-file Claude artifact to Vite + TypeScript (`web/`); renders and behaves the same |
| Yes | Phase 0: deployed on Vercel from GitHub main (https://flavor-atlas-taupe.vercel.app); real-phone check still open |
| Yes | Phase 1 research: 67 cuisines, about 2,670 dishes and 493 ingredients in `data/signatures.json`, with links between cuisines |
| Yes | Rules design agreed: stars, XP, rank, ingredient levels, cuisine sizes 1 to 3 (`docs/superpowers/specs/2026-12-15-rules-module-design.md`) |
| Yes | Rules module (`web/src/game/`) and the game UI redesign |
| Yes | Accounts and saves: Supabase schema, Google sign-in, shared catalog, endpoints (`docs/superpowers/specs/2026-12-16-accounts-and-saves-design.md`) |
| Yes | Game feel pass: motion for the whole UI and map, reward scene, landing on the map (see Motion in CLAUDE.md) |
| Yes | Cook logging with the AI checks, dish queue and AI sprites; photos on cooks; star unlocks; travel page |
| Yes | Phase 6 step 1: monthly quests, weekly tasks and coins (`docs/superpowers/specs/2026-12-22-quests-and-coins-design.md`) |
| Yes | Phase 6 step 2: the shop with twelve boats, eleven animals, a balloon, a caravan, a train and a home in three sizes (same spec) |

## Decisions already made

- Region progress uses stars from distinct dishes cooked, scaled by cuisine size 1 to 3 (rules design).
- Chef ranks: the 8-rank brigade below. Currency buys looks, courses that raise the XP of cooking and bounties that pay more coins back (never XP or stars directly).
- In: collection book (with rarity), monthly quests (specific), seasonal events, sharing.
  Out for now: technique skills, fusion crafting, streaks.
- Profile audience: anyone on the internet. Home spot on the map: Atlanta (Duluth, GA).
- Research runs as parallel helpers; lists are names only; sprites are made only when a dish or
  ingredient is first cooked.
- The game will eventually be public; for now it is single-player dev mode for Jonny.

## Target architecture

| Part | Choice |
|---|---|
| Frontend | Vite + TypeScript (`web/`), canvas renderer |
| Hosting | Vercel or Cloudflare Pages, deploying from GitHub (project root `web`, build `npm run build`, output `dist`) |
| Data, auth, photos | Supabase: Postgres with row-level security, auth (just Jonny for now), storage for photos |
| Rules | One pure TypeScript module (`web/src/game/rules.ts`) that derives every score from the cook log; runs in the browser for instant feedback and later on the server as the authority |
| LLM in the loop | A server endpoint calling the Anthropic API with a fixed tool set; the API key never reaches the browser. Until it exists, Claude in chat does the same job by writing to Supabase |

Costs to keep in mind: hosting and Supabase free tiers are enough for now; Anthropic API calls are
billed per use, which matters once other players exist.

## Phase 0: Deploy the site (needs Jonny)

1. In Vercel: Add New Project, import `jphyun2019/Flavor-Atlas`, set Root Directory to `web`
   (build settings come from `web/vercel.json`). Every push to main then deploys.
2. The site is read-only and matches today's page; Supabase is not used until Phase 2.
3. Check the live site on his phone. The map images are about 4 MB; if the phone struggles, add a
   lighter image set for small screens.

## Phase 1: Signature dish and pantry research

For each of the 67 cuisines, two lists, stored as names only in `data/signatures.json`.

**Signature dishes**: no fixed number. Every genuine staple or common dish of the cuisine that two
sources support goes on the list; region sizes get adjusted afterwards from what was found. Each entry:

```json
{ "id": "kimchi_jjigae", "name": "Kimchi jjigae", "native": "김치찌개", "roman": "gimchi-jjigae",
  "tier": "core", "category": "stew", "rarity": "common", "abroad": false }
```

- `tier`: `core` (defines the cuisine, weight 2) or `extended` (well loved, weight 1). Aim for
  roughly 40% core.
- `category`: one of `soup`, `stew`, `noodle`, `rice`, `dumpling`, `bread`, `grill`, `fried`,
  `braise`, `salad`, `street`, `snack`, `side`, `dessert`, `drink`, `other`.
- `rarity`: `common` (core and widely known), `rare` (regional or less known outside the cuisine),
  `legendary` (deep cut, festive, or hard to make). About 50 / 35 / 15 percent.
- `abroad`: true when the dish is mainly known from restaurants outside its home region.
- The whole cuisine (home, restaurant, street, festive), minus outrageous showpieces a home kitchen
  cannot do (whole animal roasts, pit or earth-oven feasts, tandoor, vertical spit). No flag field.
- No baked goods: no oven-baked breads, cakes, cookies, pastries, pies or tarts. Stovetop breads,
  pizza and oven dishes that are not baked goods (lasagna, roasts, flan, bread pudding) are fine.
- No drinks, except thick, food-like ones (lassi, atole, champurrado, salep).
- Lists are by cuisine, not by country: a dish belongs if it is generally considered part of the
  cuisine, wherever it originated, and no country in the territory needs a dish.

**Typical pantry**: the flavor-defining ingredients only (spices, sauces, pastes, herbs, aromatics,
fats, stocks, pickles, souring agents, seasoning cheeses and cured meats), never basics: no garlic,
scallion or onion, main proteins, staple starches, ordinary vegetables, plain milk or cream.
Usually 8 to 30, as many as genuinely define the cuisine.

```json
{ "id": "gochugaru", "name": "Gochugaru", "native": "고춧가루", "type": "spice" }
```

- `type`: one of `spice`, `sauce`, `paste`, `fat`, `stock`, `herb`, `aromatic`, `citrus`, `pickle`,
  `sweetener`, `nut`, `cheese`, `dairy`, `cured_meat`, `garnish`, `other` (close to the types in
  `data/cuisine_data.json`).
- Ingredient ids are shared across cuisines (one `soy_sauce`), and near-duplicates merge into one id
  (coconut cream into `coconut_milk`, light soy into `soy_sauce`).
- Each entry also carries `src` (indices into the cuisine's `sources`, at least two publishers).
  Anything that could not get two is left off and named in the cuisine's notes as a candidate.

**Links between cuisines** (fusion, descends from, shared dishes, regional versions, synonyms)
follow `data/research/_brief/LINKS.md`.

**Method.** Helpers on Sonnet, one cuisine per file in `data/research/parts/`, following
`data/research/_brief/BRIEF.md`; `tools/merge_signatures.py` merges and checks them. A dish or ingredient goes on a
list only when at least two independent sources agree it is central: cookbook authors and food
writers from the cuisine, national culinary or tourism bodies, culinary encyclopedias, TasteAtlas.
Lists must span categories. Record sources per cuisine (`sources`: URLs). Match Jonny's 35 existing
dishes to entries (`data/cuisine_data.json` dish id -> signature id); unmatched ones stay as off-list
dishes. Flag uncertain calls in a `notes` field instead of guessing.

**Review.** Present one world region at a time (start with East Asia), as a table per cuisine.
Jonny approves or edits each before it is locked.

## Phase 2: Data layer and logging

Built 2026-12-16 as accounts for every player (see the accounts and saves spec): tables `cuisines`,
`dishes` (shared catalog), `ingredients`, `profiles`, `cooks`, `progress` (server-written snapshot).
Photos on cooks were built 2026-12-22 (one private photo per cook, see the cook photos spec).
The original plan below is kept for the parts still to build (cosmetics):

| Table | Holds |
|---|---|
| `dishes` | Dishes Jonny has made real: id, cuisine, names, ingredients, signature id or null, sprite code reference, saved map position |
| `cooks` | One row per cook: dish id, date, note, photo path, created_at |
| `profile` | Chef name, avatar, title, card theme, home spot |
| `wallet_unlocks` | Owned cosmetics (Coin balance is derived, never stored) |

- Move today's 35 dishes and their counts in (counts become dated cook rows; use a placeholder
  date range and mark them `imported`).
- UI: "Cooked it again" on dish cards (date, note, optional photo), add a dish (pick from the
  signature list or enter a new one), edit and delete, per-dish history, reward pop-up.
- Chat logging: Claude writes cook rows and new dishes; new sprites are added in `sprites.ts`.

## Phase 3: Game core (`web/src/game/rules.ts`, strict TypeScript, unit tested)

Scoring is fixed in `docs/superpowers/specs/2026-12-15-rules-module-design.md` (agreed 2026-12-15). In short:

- **Region stars** reward exploration: each distinct dish (on-list or off) earns 2, 1 and 2 points
  for its first three cooks, then nothing once it is a staple. Cuisine size 1 to 3 sets the star
  thresholds and staple requirements; list length plays no part.
- **XP and chef rank** reward proficiency: 30, 25, 25 + 40 staple bonus, then 5 for every later
  cook. 40 levels, Executive Chef at about 5 years of 3 cooks a week.
- World-region totals like Genshin's region screen. Landmarks on the map, free with progress:
  stall at 1 star, market at 3, restaurant at 5.

UI: rank badge and XP bar in the header, promotion screen, stars on banners and cards.

## Phase 4: Pantry

A pixel-art pantry room (shelves, spice rack, hanging garlic and chilies, sacks, jars, a window).
Sort by type or by region (each cuisine's typical pantry on its own shelf). Unused ingredients are
labelled outline jars until first used, when they get real art.

Ingredient levels: score = cooks x 1 + distinct dishes x 3 + distinct cuisines x 3, one open-ended
level scale for every ingredient, XP at each level (see the rules design). Ingredient card: description, taste, use per cuisine, substitutes, your dishes,
listed dishes that would use it next.

## Phase 5: Collection book

A book with a tab per world region and a page per cuisine. Each signature dish is a card: cooked
cards show art, first-cooked date and count; uncooked cards show the name in a blank frame. Rarity
shown by border (common, rare, legendary). Cards flip for description and key ingredients. Off-list
dishes you cook get cards too. No stamps or completion percentage: stars already measure progress.

## Phase 6: Monthly quests, Coin, cosmetics, avatar

Step 1 (quests, weekly tasks and coins) follows `docs/superpowers/specs/2026-12-22-quests-and-coins-design.md`.
Set course and bounties (both built) follow `docs/superpowers/specs/2026-12-22-set-course-and-bounties-design.md`.
What levels open and what the star total gives the map (built: lighthouses, day and night, weather, northern lights, sea serpent, seasons, gold compass) follow
`docs/superpowers/specs/2026-12-23-level-unlocks-design.md`.

**Monthly quests:** three per month, chosen by the rules module from the month and current progress,
written specifically: "Cook a noodle dish from Southeast Asia", "Cook 2 Peruvian dishes", "Use sumac
for the first time", "Make bulgogi a staple". Unfinished quests expire with no penalty.

**Coin** (derived from the log, spent on looks, courses and bounties): new dish 10, region star 20 x star, ingredient level
5 x level, weekly tasks 10 each, quests 30 to 100, bounties 300, events. Shop prices are in the spec.

**Cosmetics to build first:**
- Map: restaurant styles for landmarks (noodle bar, trattoria, taco truck, hanok tea house), boats
  (sampan, junk, sailboat, trawler), critters (koi, a wandering cat, cranes), weather and seasons
  (snow, blossom, rain, lantern nights), day and night cycle, banner styles (wood, silk, brass),
  a home in Atlanta that upgrades from tent to cottage to farmhouse
- Chef avatar: toques, aprons, bandanas, held tools (wok, cleaver, whisk), pets
- Pantry: shelf woods, jar sets, wall tiles, lighting, window views
- Sharing: titles ("Kimchi Whisperer"), card themes (parchment, night market, risograph,
  chalkboard), frames and stamp designs
- Celebrations: fireworks and confetti styles for star-ups and rank-ups

## Phase 7: Seasonal events

Short events with themed quests, map decorations and one exclusive cosmetic: Lunar New Year,
Nowruz, Songkran, Eid iftar (date shifts yearly), summer grill, Chuseok and Mid-Autumn, Diwali,
Día de Muertos, Thanksgiving, winter baking.

## Phase 8: Sharing

Design: `docs/superpowers/specs/2026-12-23-sharing-design.md` (approved 2026-12-23). Phase 7 is skipped for now. One pull request per step:

1. Public map at `/@username`: done, live 2026-12-23 (PR 25, migration `public_profiles` applied).
2. Share cards: the postcard and its relatives, share sheet. Done, live 2026-12-23 (PR 26).
3. Post page: feed, follow, like, save, the "keep private" switch, photo check, block and report. Done, live 2026-12-23
   (PR 27, migration `posts` applied). Public and private profiles (follow requests,
   blocking only for private ones): done, live 2026-12-23 (PR 28, migration `follow_requests` applied). Second part, a link to one
   postcard (`/@name/<post id>`) and the boats of chefs you follow on your map: done, live 2026-12-23 (PR 29).
4. Monthly recap (five pictures with the cook photos) and year in review (seven, first for 2027): done, live since 2026-12-24 (PR 30, migration `post_plate`). Second pass on Jonny's review: new lettering on the pixel grid, no choices left to the player, and scenes from the game world (market stall, pantry, picnic, island trail, harbor) in place of printed things. Every surface repainted with detailed textures. Approved 2026-12-23 and merged (PR 31, no database change).
   Still to see on real photos: how well the photo check finds plates.

## Phase 9: "Tell the chef" in the site

A text box that sends Jonny's message to the server LLM endpoint with the fixed tool set (search
lists, propose entry, propose new dish or ingredient, propose sprite as a 24 x 24 palette grid).
The rules module validates and writes. If in-site sprites are weaker than hand-made ones, save a
placeholder and let Claude in chat draw the final sprite.

## Open questions and known uncertainties

- Phone performance with 4 MB of map images is untested on a real phone.
- Sprite quality from the in-site LLM (Phase 9) is unknown until tried.
- Lying about cooking cannot be fully prevented; the public version can require a photo for new
  dishes, judged by the model.
- Imported counts for the original 35 dishes have no real dates.
