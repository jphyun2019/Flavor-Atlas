# Flavor Atlas

A Stardew-style pixel-art world map of every dish Jonny has cooked, growing into a cooking game:
cuisines are territories on a real world map, dishes are sprites living on them, and progress
(region stars, chef rank, pantry proficiency, collection book, quests) comes from a cooking log.
An LLM is part of the game loop: it turns "I made kimchi jjigae tonight" into an entry and draws
new sprites, but it never controls points. See PLAN.md for the roadmap and current status.

## Working with Jonny

- Go in the order of PLAN.md. Stop at the end of each step, show the result (screenshots for
  anything visual), and wait for his confirmation before starting the next step.
- Say immediately when something won't work with the actual tools or platform, rather than quietly
  designing around it. Flag ideas that look bad while there is still time to change them.
- Writing style, in chat, docs, UI copy and commit messages: never use em dashes; avoid
  "it's not X, it's Y" sentences; be comprehensive but concise; no flamboyant language.
- He is a very visual learner. Prefer a screenshot, a small diagram or a table over a long paragraph.
- Pages and UI are light mode only (no dark theme, no following the system theme).
- When something is uncertain (research coverage, a formula you guessed), say so plainly instead of
  filling the gap with assumptions.

## Repository layout

| Path | What it is |
|---|---|
| `data/cuisine_data.json` | Regions, 67 cuisines (names, native names, size 1 to 5, seed lat/lon), 68 ingredients, Jonny's 35 dishes |
| `geo/` | Node scripts: Patterson projection, territories (country, province and state to cuisine), climate zones, lakes, rasterization |
| `tools/sprites.py` | Tree, shrub, rock and floating-object sprites (leaf-clump canopies, 3 to 4 variants each) -> `build/props.png` |
| `tools/paint_map.py` | Paints the whole map at art-pixel resolution -> `dist/terrain.png`, `dist/info.png`, `build/art.json` |
| `tools/export_web.py` | Copies map outputs into the web app (`web/public/*.png`, `web/src/generated/*.json`) |
| `tools/check_places.py` | Checks about 190 reference places land in the right cuisine and that no territory has enclosed patches |
| `tools/screenshot.js` | Playwright screenshots of the site at fixed views; reports page errors |
| `web/` | The site: Vite + TypeScript |
| `legacy/` | The old single-file Claude artifact page and its build script, kept for reference only |

## Commands

```bash
npm install && npm --prefix web install      # once; also: pip install numpy scipy pillow; npx playwright install chromium
npm run dev                                   # Vite dev server on http://localhost:5173
npm run site                                  # typecheck + production build into web/dist
npm run shots [url]                           # screenshots into build/shot_*.png (default url: dev server with ?debug)
npm run sprites && npm run paint && npm run export   # after changing tree sprites or map painting
npm run all                                   # full map rebuild: geo + sprites + paint + export + check (about 4 minutes)
npm run check                                 # place and enclosed-patch checks
```

## Architecture

**Map pipeline (offline, run rarely).** `geo/*.mjs|js` project Natural Earth land, lakes and
territories with a Patterson projection (world 10200 x 4541 units, Antarctica cut), then rasterize
at one art pixel per `FS` world units (`FS = 1.7`, set in `geo/biomes.mjs`). `tools/paint_map.py`
paints every pixel by rule: biomes, grass motifs, flower meadows, cliffs under coasts that face
down the screen, sand at water level, depth bands, underwater decor, tree placements. It peaks at
about 2.5 GB of memory at FS 1.7 (4.4 GB at 1.2), so it frees arrays as it goes; keep it that way.

**Site (`web/src`).** Plain modules ported from the artifact page, with types to be added module by
module (they start with `// @ts-nocheck`; new modules must be strict TypeScript).

| Module | Role |
|---|---|
| `core.ts` | Data import, helpers (`esc`, `hsl`, `hash`), region and ingredient lookups |
| `sprites.ts` | 24 x 24 dish and ingredient sprite engine and every hand-made sprite (`DA`, `IA`) |
| `world.ts` | Hubs (one per cuisine) and dish objects; loads `generated/art.json` and `geo.json` |
| `physics.ts` | Dish motion, territory distance field, dish drift (even spread), banner anchors, drop handling |
| `land.ts` | Loads terrain and info PNGs, recolours territories (uncharted muted, cooked tinted, borders), stamps trees |
| `view.ts` | Camera (`V`), zoom limits, eased flights, clamping to the map |
| `input.ts` | Pointer, wheel, pinch, dish dragging, clicks |
| `ui.ts` | Region focus, regions dropdown, cards, sprite sheet |
| `draw.ts` | Per-frame drawing: sea life, birds, butterflies, lineage lines, dishes, banners |
| `boot.ts` | Frame loop and asset loading |
| `state.ts` | Mutable values shared across modules (`st.sel`, `st.anim`, ...) |

`window.__fa` (a debug hook used by test scripts) exists only in dev or with `?debug` in the URL.

## The rule that matters most: the LLM writes content, the game keeps score

- Points (XP, stars, percentages, Coin, quest progress, proficiency) are never stored. They are
  recomputed from the cook log by one pure rules module, so no entry, prompt or edit can set them.
- The model may only: search the signature lists, propose a cook-log entry, propose a new dish or
  ingredient (names, native script, ingredients, category), and propose a sprite. The rules module
  validates every proposal (daily cap of 3 rewarded cooks, same dish within 12 hours counts once,
  backdating at most 7 days, known cuisines and ingredients only, no duplicates).
- In dev mode Claude has full write access; the boundary is a convention until the server exists.
  Do not add stored point values anywhere, ever, even for convenience.

## Art conventions

- Every pixel is deliberate: shapes are cleaned (no lone pixels or 1 px spurs), texture comes from
  hand-designed motifs placed on a grid with a hash choosing the variant, never per-pixel noise.
- Outlines use the darkest tone of the same material, never black. Light comes from the upper left.
- Trees: leaf clumps with a bright upper-left rim, shaded underside and dark separation line;
  ground blend via two-level shadows and grass blades coloured from the ground under the tree.
- Dish sprites are 24 x 24, drawn in code in `sprites.ts` (templates `bowl`, `pot`, `plate`, `tray`
  plus per-dish details). A new dish gets its sprite only when Jonny first cooks it.
- Stardew Valley is the reference (see PLAN.md for what that means in practice). Check every visual
  change with `npm run shots` and look at the images before reporting it done.

## Gotchas

- Natural Earth land does not cut lakes; `geo/project.mjs` cuts 37 large lakes from
  `@geo-maps/earth-lakes-10km`. The painter's small-lake fill only closes ponds under 120 px (at FS 2).
- `npm install` at the root can pull a Playwright that does not match the installed browser; if a
  script says the browser executable is missing, run `npx playwright install chromium`.
- Region fit uses each territory's main landmass plus nearby pieces (so Alaska does not stretch
  American); archipelagos add the nearest islands until 70% of the territory is in view.
- Detroit sits on the US and Canada border; `check_places.py` may report it at some pixel sizes.
- Map changes need `npm run export` before the site sees them.
