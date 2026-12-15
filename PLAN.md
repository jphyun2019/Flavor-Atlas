# Flavor Atlas plan

Last updated 2026-12-15. Work top to bottom; stop after each step for Jonny's review.

## Status

| Done | Item |
|---|---|
| Yes | Dataset: 67 cuisines, 68 tracked ingredients, Jonny's 35 dishes with counts |
| Yes | Map: Patterson projection, territories on real borders, 37 big lakes, painted pixel-art terrain at FS 1.7 |
| Yes | Art: leaf-clump trees with variants, cliffs and beaches at water level, sea life, birds, butterflies |
| Yes | UI: region focus with eased flights, draggable dishes that drift to an even spread, centred banners, regions dropdown |
| Yes | Port from the single-file Claude artifact to Vite + TypeScript (`web/`); renders and behaves the same |
| Yes | Phase 0: deployed on Vercel from GitHub main (https://flavor-atlas-taupe.vercel.app); real-phone check still open |
| Yes | Phase 1 research: 67 cuisines, about 2,670 dishes and 493 ingredients in `data/signatures.json`, with links between cuisines |
| Next | Review the lists and cuisine sizes region by region, then Phase 2 |

## Decisions already made

- Region progress uses researched signature dish lists with a percentage (option A).
- Chef ranks: the 8-rank brigade below. Currency is cosmetics only.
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

Supabase tables (row-level security: only Jonny writes; public profile reads go through a view):

| Table | Holds |
|---|---|
| `dishes` | Dishes Jonny has made real: id, cuisine, names, ingredients, signature id or null, sprite code reference, saved map position |
| `cooks` | One row per cook: dish id, date, note, photo path, created_at |
| `profile` | Chef name, avatar, title, card theme, home spot |
| `wallet_unlocks` | Owned cosmetics (Coin balance is derived, never stored) |
| `quests` | Generated monthly quests and their target definitions (progress is derived) |

- Move today's 35 dishes and their counts in (counts become dated cook rows; use a placeholder
  date range and mark them `imported`).
- UI: "Cooked it again" on dish cards (date, note, optional photo), add a dish (pick from the
  signature list or enter a new one), edit and delete, per-dish history, reward pop-up.
- Chat logging: Claude writes cook rows and new dishes; new sprites are added in `sprites.ts`.

## Phase 3: Game core (`web/src/game/rules.ts`, strict TypeScript, unit tested)

**Region exploration.** Points: core 2, extended 1, staple (3+ cooks) counts 1.5x; off-list dishes
0.5 each, capped at 15% of the cuisine total. Percentage = points / total list points.
Stars: 1 at 10%, 2 at 25%, 3 at 45%, 4 at 70%, 5 at 90% with at least 3 staples. World-region totals
like Genshin's region screen. Landmarks on the map, free with progress: stall at 1 star, market at
3, restaurant at 5.

**Chef rank.** 40 levels, 5 per rank: Dishwasher (1 to 5), Prep Cook, Commis, Line Cook, Chef de
Partie, Sous Chef, Chef de Cuisine, Executive Chef (36 to 40). Each level costs about 8% more XP than
the last; target about 2 years to Executive Chef at 2 or 3 cooks a week (tune after seeing real data).

| XP source | XP |
|---|---|
| New dish | 40 |
| Repeat cook | 15, then 5 once the dish is a staple |
| New cuisine charted | 100 |
| Region star | 50 x star number |
| Ingredient star | 20 x star number |
| Monthly quest | 60 to 150 |
| Seasonal event | 100 to 250 |
| Collection stamp | 25 per stamp |

UI: rank badge and XP bar in the header, promotion screen, stars and percentage on banners and cards.

## Phase 4: Pantry

A pixel-art pantry room (shelves, spice rack, hanging garlic and chilies, sacks, jars, a window).
Sort by type or by region (each cuisine's typical pantry on its own shelf). Unused ingredients are
labelled outline jars until first used, when they get real art.

Ingredient stars: score = cooks using it x 1 + distinct dishes x 3 + distinct cuisines x 5; stars at
3, 10, 25, 50, 90. Ingredient card: description, taste, use per cuisine, substitutes, your dishes,
listed dishes that would use it next.

## Phase 5: Collection book

A book with a tab per world region and a page per cuisine. Each signature dish is a card: cooked
cards show art, first-cooked date and count; uncooked cards show the name in a blank frame. Rarity
shown by border (common, rare, legendary). Cards flip for description and key ingredients. Stamps
at 25, 50, 75 and 100% of a cuisine page.

## Phase 6: Monthly quests, Coin, cosmetics, avatar

**Monthly quests:** three per month, chosen by the rules module from the month and current progress,
written specifically: "Cook a noodle dish from Southeast Asia", "Cook 2 Peruvian dishes", "Use sumac
for the first time", "Make bulgogi a staple". Unfinished quests expire with no penalty.

**Coin** (derived from the log, cosmetics only): new dish 10, region star 20 x star, ingredient star
5 x star, quests 30 to 100, stamps and events.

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

- Share cards rendered in the game's pixel style at 1080 x 1350 (post) and 1080 x 1920 (story),
  personalised with avatar, chef name, rank, card theme and cuisine colours, plus a copy-caption
  button: new dish (with photo), region charted, star-up, rank-up, monthly recap, year in review.
- Public chef profile at a real URL: map, rank, stars, collection, recent cooks, read-only, with
  link-preview images. Feeds, follows and likes wait until the game is public with accounts.

## Phase 9: "Tell the chef" in the site

A text box that sends Jonny's message to the server LLM endpoint with the fixed tool set (search
lists, propose entry, propose new dish or ingredient, propose sprite as a 24 x 24 palette grid).
The rules module validates and writes. If in-site sprites are weaker than hand-made ones, save a
placeholder and let Claude in chat draw the final sprite.

## Open questions and known uncertainties

- Phone performance with 4 MB of map images is untested on a real phone.
- XP curve and star thresholds are first guesses; tune after a month of real logs.
- Sprite quality from the in-site LLM (Phase 9) is unknown until tried.
- Lying about cooking cannot be fully prevented; the public version can require a photo for new
  dishes, judged by the model.
- Imported counts for the original 35 dishes have no real dates.
