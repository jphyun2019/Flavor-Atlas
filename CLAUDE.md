# Flavor Atlas

A Stardew-style cozy rpg pixel-art world map of every dish Jonny has cooked, growing into a cooking game:
cuisines are territories on a real world map, dishes are sprites living on them, and progress
(region stars, chef rank, pantry proficiency, collection book, quests) comes from a cooking log.
An LLM is part of the game loop: it turns "I made kimchi jjigae tonight" into an entry and draws
new sprites, but it never controls points. See PLAN.md for the roadmap and current status.


- Go in the order of PLAN.md. Stop at the end of each step, show the result (screenshots for
  anything visual), and wait for his confirmation before starting the next step.
- Say immediately when something won't work with the actual tools or platform, rather than quietly
  designing around it. Flag ideas that look bad while there is still time to change them.


## Repository layout

| Path | What it is |
|---|---|
| `data/cuisine_data.json` | Regions, 67 cuisines (names, native names, size 1 to 3, seed lat/lon), 67 ingredients, Jonny's 35 dishes |
| `geo/` | Node scripts: Patterson projection, territories (country, province and state to cuisine), climate zones, lakes, rasterization |
| `tools/sprites.py` | Tree, shrub, rock and floating-object sprites (leaf-clump canopies, 3 to 4 variants each) -> `build/props.png` |
| `tools/paint_map.py` | Paints the whole map at art-pixel resolution -> `dist/terrain.png`, `dist/info.png`, `build/art.json` |
| `tools/plan_land.py` | Plans what each territory grows with its stars: building plot, animal and crop spots -> `web/src/generated/plots.json`; flowers -> `web/public/bloom.png` |
| `tools/export_web.py` | Copies map outputs into the web app (`web/public/*.png`, `web/src/generated/*.json`) |
| `tools/export_share.py` | Pictures of each land (`web/public/share`), the coarse land grid and the pixel font the server draws link previews with (`web/api/_lib/assets`) |
| `tools/check_places.py` | Checks about 190 reference places land in the right cuisine and that no territory has enclosed patches |
| `tools/screenshot.js` | Playwright screenshots of the site at fixed views; reports page errors |
| `tools/mock_game.ts` | The site with a pretend backend (cooks scored by the real rules), shared by `shots_cook.ts`, `shots_photo.ts`, `shots_quests.ts`, `shots_shop.ts` and `film.ts` |
| `tools/film.ts` | Films the animations by stepping the page's clock -> `build/film/<scene>.mp4` and its frames |
| `web/` | The site: Vite + TypeScript |
| `legacy/` | The old single-file Claude artifact page and its build script, kept for reference only |
| `supabase/migrations/` | Database schema and row-level security (apply with the Supabase connector) |
| `web/api/` | Vercel functions: every database write (`_lib/handlers.ts` holds the logic, tested with `memStore`) |
| `tools/seed.py` | Upserts the shared catalog into Supabase; `--player <id>` rewrites a player's imported cooks |
| `data/research/dish_facts/` | Hand-written per-cuisine dish ingredients and search aliases (`id|ingredients|aliases`, plus an optional 4th field for what else is in it); `tools/merge_dish_facts.py` turns them into `data/dish_ingredients.json`, `data/aliases.json` and `data/dish_also.json` |
| `data/extra_ingredients.json` | Pantry ingredients added after the research pass (amchur, Old Bay, sage) |

## Commands

```bash
npm install && npm --prefix web install      # once; also: pip install numpy scipy pillow; npx playwright install chromium
npm run dev                                   # Vite dev server on http://localhost:5173
npm run site                                  # typecheck + production build into web/dist
npm test                                      # rules module unit tests (Vitest)
npm run shots [url]                           # screenshots into build/shot_*.png (default url: dev server with ?debug)
npx --prefix web vite-node tools/shots_cook.ts # cook, new-dish and queue screens against a mocked backend (see the file for the dev server line)
npx --prefix web vite-node tools/shots_photo.ts # cook photos: add, view, replace, remove, and a failed upload (same dev server)
npx --prefix web vite-node tools/shots_quests.ts # quests page, swap, dropdown and the reward scene with coins (same dev server)
npx --prefix web vite-node tools/shots_shop.ts # shop: buying, flags, bought things on the map (same dev server)
npx --prefix web vite-node tools/shots_course.ts # setting a course, sailing it and finishing it (same dev server)
npx --prefix web vite-node tools/shots_bounty.ts # choosing a bounty, working on it and claiming it (same dev server)
npx --prefix web vite-node tools/shots_levels.ts # locks for a new chef, the level-up scene and what is next (same dev server)
npx --prefix web vite-node tools/shots_sky.ts # lighthouses, the map through a day, the star rewards on the profile (same dev server)
npx --prefix web vite-node tools/shots_visit.ts # another chef's map at /@name, and who may visit yours (same dev server)
npx --prefix web vite-node tools/shots_share.ts # share sheet and every card, with awkward names and notes (same dev server)
npx --prefix web vite-node tools/shots_post.ts [desktop|phone] # Post page, keep private, following, blocks and reports; checks what each press sends (same dev server)
npx --prefix web vite-node tools/shots_mail.ts # boats with postcards, one card from a boat and from its link (same dev server)
npx --prefix web vite-node tools/shots_recap.ts [desktop|phone] [busy plain few year] # every recap picture and its viewer; your own photos go in build/recap_photos (same dev server)
npx --prefix web vite-node tools/shots_pages.ts # every page at one size, levels and stars pages, dish pictures in lists (same dev server)
npx --prefix web vite-node tools/film.ts [scene] # animation clips: newdish again feast rooms sprites map hud title queue phone (needs ffmpeg)
AUDIT=1 npx --prefix web vite-node tools/shots_<any>.ts # the same pictures, and tools/ui_audit.ts lists squashed fields, cut-off words, uneven sprites and the like in build/audit.txt
npm run sprites && npm run paint && npm run export && npm run plan && npm run share   # after changing tree sprites or map painting
npm run all                                   # full map rebuild: geo + sprites + paint + export + plan + share + check (about 4 minutes)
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
| `menu.ts` | Title screen and the chef form (sign-up after first Google sign-in, and editing) |
| `profile.ts` | Profile page from the avatar: rank, stats, favorite cuisine, home, icon picker |
| `levelpages.ts` | Levels page from the name tag (what each level opens, by rank) and stars page from the star count (what the total gives the map, with its off switches) |
| `dishpics.ts` | Picture of any dish in a list: the player's own, drawn in code, or asked from the catalog; dark plate when nobody drew it yet |
| `flagpole.ts` | Map icon of a cuisine: its flag on a pole and the row of five star slots |
| `grow.ts`, `houses.ts` | What a land shows for its stars: flowers, crops and gold coast (painted in by `land.ts`), animals, and the stall, market or restaurant on its planned plot |
| `unlocks.ts`, `game/unlocks.ts` | What each star unlocks on its own land: 1 boat with the land's flag, 2 profile bunting, 3 market, 4 gold flag, 5 restaurant and gold coast |
| `opens.ts`, `game/levels.ts` | What each chef level opens: features and shop items (`FEATURE_LEVEL`, `SHOP_LEVEL` in `tables.ts`). The server refuses what is still locked, pages show it with a lock and its level, the level-up scene lists what opened and the levels page lists everything. Nothing a player already has closes |
| `sky.ts`, `game/mapstars.ts`, `game/daylight.ts` | What the star total gives the whole map (`MAP_STARS`): lighthouses at 5, day and night by the player's clock at 10, with lit windows, boat lanterns and fireflies. The total counts the `star:` award keys, so a deleted cook takes nothing back. The night's off switch is on the stars page and kept on the device; `?debug&hour=22` holds the clock |
| `weather.ts`, `game/weather.ts` | Rain, storms, snow and fog from 20 stars: fronts placed by the clock, the month and the latitude, with an off switch like the night's (`SWITCHES` in `sky.ts`). `drawWet` lays shadows, puddles and snow on the ground and on the trees (`planted` in `land.ts`), `drawWeather` the clouds and what falls, `drawLightning` goes over the dusk |
| `seasons.ts`, `game/seasons.ts` | The four seasons at 50 stars, by the real month: snow, blossom, autumn colours (south six months apart, tropics unchanged). `land.ts` asks it for each pixel's colour and each tree's look while it puts the map together, so nothing runs per frame but falling leaves. The colours in `LAND` must match the climate palettes of `tools/paint_map.py`. `st.season` is the month painted or null; `?debug&month=10` holds it |
| `wonders.ts` | Northern lights and shooting stars at 35 stars, the sea serpent at 75 (a new spot in the deep ocean each day) and the gold compass at 100 |
| `visit.ts`, `game/publicSave.ts` | Another chef's map at `/@username` (`visitName` in `visitname.ts`): the page loads with that chef as the player, `signedIn` false and `player().visiting` set. `publicSave` is the only place that decides what strangers see; add nothing to it without its test. `visit.ts` also asks chefs from before this who may visit |
| `sharesheet.ts`, `postcard.ts`, `landpic.ts`, `game/postcard.ts` | Share cards for social media: a postcard for a cook or a land, a luggage label for a rank, as a post (1080 x 1350) or a story (1080 x 1920). `postcard.ts` draws on a grid 360 wide shown at 3x, `landpic.ts` a stretch of the painted map in full colour, `game/postcard.ts` holds the words and `PLACES` (what each land is called on a card). Made in the browser and never uploaded; the link and @name appear only when the map is public |
| `post.ts`, `social.ts`, `report.ts`, `heart.ts` | The Post page: postcards of followed chefs, your own, and the Chefs tab (search, following, followers, blocked). `social.ts` holds every call and what is new (badge, saved dishes); cards are drawn by `drawPaper` in `postcard.ts` as they scroll into view |
| `game/publicPost.ts`, `game/likes.ts` | What another chef sees of one cook (`publicPost`, the only place that decides it, with its test) and the award key of a like: 1 coin each, 20 a day, once per postcard (`like:<day>:<n>`) |
| `mailboats.ts` | Up to three boats of followed chefs that bring a postcard not seen yet (`boatsOf` in `api/_lib/feed.ts` picks them); pressing one opens the card (`openCard` in `post.ts`, also used by the link `/@name/<post>`). Off switch on the stars page |
| `recap.ts`, `recapart.ts`, `recapscenes.ts`, `recapworld.ts`, `recaptexture.ts`, `recappage.ts`, `recaptype.ts`, `game/recap.ts` | Recap of a month (once it is over, from 3 dated cooks) and of a year (from December 27, first 2027), opened from the calendar leaves on the Yours tab. `game/recap.ts` works out every fact from the cooks `api/_lib/recap.ts` sends (never private ones); `recapart.ts` draws the calendars and the atlas at 1080 x 1920, `recapscenes.ts` the places (stall, pantry, picnic, trail, harbor) on a stage of 270 x 480 map pixels, `recapworld.ts` their islands, trees and boards, `recaptexture.ts` every surface (wood grain with knots, turf in clumps, cobbles, earth, gingham, canvas, waves, sky, slate, paper, willow): add no flat fills or per-pixel noise there, busy patches lie beside calm ones, `recappage.ts` what they share (`Page.food` cuts a photo along its plate, or shows it as a print, or the drawn dish). Every picture is a place in the game made of the map's own houses, boats, animals and trees; do not bring back printed-poster designs. Lettering in `recaptype.ts`: Bagel Fat One for years, months and hangul, Dela Gothic One for names, Kanit for Thai, Rubik for small print; `letters` sets the large faces on the pixel grid with light and shade. The viewer only turns pages and shares; the game picks everything. Only words a sign there would carry: no taglines |
| `photo.ts` | Photos on cooks: choosing, shrinking before the upload, thumbnails on the dish card and the large view |
| `minimap.ts` | Small world map for picking and showing a home (map units, same as the endpoint) |
| `motion.ts`, `motion.css` | UI motion: `play`, `pop`, `hop`, `stagger`, `fillBar`, button presses; panels enter and leave in CSS |
| `fx.ts` | Particles over the page (sparks, dust, steam, stars, XP orbs, confetti) |
| `pages.ts`, `icons.ts` | The page leaf between rooms (every page has the class `pg`, which gives them all the same size; keep it so); animated toolbar icons and waiting pictures |
| `quests.ts`, `game/quests.ts` | Weekly tasks and monthly quests: the dropdown by the name and the quests page; picking, counting and wording in `game/` (`questbook.ts` is generated by `tools/export_dex.py`). The server saves each pick in `progress.quests` and pays a finished one only once it is claimed; an unfinished card opens the page that helps (`openGoal` in `hud.ts`) |
| `shop.ts`, `game/shop.ts` | The shop page: buying (two taps, one of each thing), flags and lands for what is owned, putting things away. The server saves `progress.shop`; coins left are earned minus spent |
| `fleet.ts` | Everything bought on the map: where boats, animals, the balloon, caravan and train go, the track, and the home (`st.home`, which dishes and trees keep clear of) |
| `shopart.ts`, `lifeart.ts`, `homeart.ts` | Their pixels as plain grids: boats and first animals; more animals and travel; the home |
| `travel.ts`, `chart.ts` | Travel page: the sea chart, courses and dish ideas for new lands (`game/ideas.ts` picks them from `generated/ideas.json`, good first dishes from `data/research/first_dishes.txt` ahead of the rest; they never give points) |
| `course.ts`, `game/course.ts` | Set course: coins commit the player to a land with 0 or 1 star, and their next 8 cooks there pay extra XP (no coins). One at a time, two from level 31. The server saves it in `progress.courses`; `offer` says what a land allows |
| `game/bounty.ts` | Bounties: three a month on the quests page, one of them bought with coins and finished within 30 days, paying coins back (no XP). A third kind of set in `progress.quests`, followed by the quest replay; taken ones are never dropped (they are the record of the price) |
| `paperart.ts`, `chartart.ts` | What each kind is written on: quests on order tickets under a steel rail, bounties on wanted posters on a notice board, courses on strips of sea chart; the same papers in the short list and the reward scene |
| `dex.ts` | Loads the signature lists; names and pictures of any ingredient (a plain container until it has a sprite) |
| `cover.ts` | Loading cover: the pot and the pixel iris, also closed over the reload after a save |
| `celebrate.ts`, `game/party.ts` | Reward scene after a cook, and on the next load after a queued dish is approved (`approvalRewards` in `api/_lib/progress.ts` reruns the rules with the dish still waiting to get the save before it); `partyOf` lists what changed between two server snapshots (XP and the awards that paid it, region and ingredient bars) |
| `arrive.ts`, `mapfx.ts` | Back on the map after a cook: the dish lands, colour spreads, stars pop; map particles and dish poses |

`window.__fa` (a debug hook used by test scripts) exists only in dev or with `?debug` in the URL.

## The rule that matters most: the LLM writes content, the game keeps score

- Points (XP, stars, percentages, Coin, quest progress, proficiency) come from the cook log through
  one pure rules module (`web/src/game/rules.ts`). Stars, staples and levels of ingredients follow the
  log; XP and coins are earned once per award key (`cook:<dish>:<n>`, `star:<cuisine>:<k>`...)
  and kept even if a cook is later deleted (`keptXp`). The only stored copy is each player's
  `progress` snapshot (with its paid `awards`), written by the server right after it reruns the
  rules over that player's log; clients can read it and never write it. No entry, prompt or edit can
  set points.
- The model may only: search the signature lists, propose a cook-log entry, propose a new dish or
  ingredient (names, native script, ingredients, category), and propose a sprite. The rules module
  validates every proposal (daily cap of 5 rewarded cooks, cooks of pending dishes pay nothing,
  backdating at most 7 days, known cuisines and ingredients only, no duplicates).
- Never store point values anywhere else, and never let a client write `progress`, even for
  convenience. Bump `RULES_VERSION` in `tables.ts` when any rule or number changes; outdated
  snapshots are recomputed on the player's next load (or all at once via `POST /api/admin/recompute`).

## Art conventions

- Every pixel is deliberate: shapes are cleaned (no lone pixels or 1 px spurs), texture comes from
  hand-designed motifs placed on a grid with a hash choosing the variant, never per-pixel noise.
- Outlines use the darkest tone of the same material, never black. Light comes from the upper left.
- Trees: leaf clumps with a bright upper-left rim, shaded underside and dark separation line;
  ground blend via two-level shadows and grass blades coloured from the ground under the tree.
- Dish sprites are 24 x 24. Every dish sits on one of the shared serving pieces in `sprite/engine.ts`
  (plate, bowl, pot, tray, glass, skillet, board, basket, steamer, sleeve); only the food is drawn
  freely. Do not add one-off containers. Hand-drawn dishes are in `sprite/hand.ts`; other dishes get
  theirs from the AI when first cooked (`api/_lib/spriteGen.ts`: one call plans three designs, three
  draw them). Try the AI with `tools/sprite_spike.ts` (costs about $0.25 a dish).
- Motion: 90 to 320 ms with a small overshoot, squash and stretch on sprites, moves on the 2 px grid.
  Particles are hand-drawn frames that shrink away (no blur, no fading dots, no rotated pixels).
  Everything must work with reduced motion (`RM`: end states straight away). Animations only show
  what the server snapshot says; they never compute points. Check motion with `tools/film.ts`.
- Stardew Valley is the reference (see PLAN.md for what that means in practice). Check every visual
  change with `npm run shots` and look at the images before reporting it done.

## Accounts and saves

Spec: `docs/superpowers/specs/2026-12-16-accounts-and-saves-design.md`. Supabase project
`ktdpboebplopievogazj` (free plan). Google sign-in through Supabase Auth.

- Catalog tables (`cuisines`, `dishes`, `ingredients`) are public read; `profiles`, `cooks`,
  `progress` are readable only by their owner. Clients have no write grants at all; the endpoints
  write with `SUPABASE_SERVICE_ROLE_KEY`, which must never get a `VITE_` prefix.
- Abuse limits live in `web/api/_lib/handlers.ts` (`COOKS_PER_DAY`, body and note size). Adding
  dishes and ingredients is admin-only (`ADMIN_USER_IDS`) until the AI check exists.
- `profiles.visibility`: `public` opens `/@username` to anyone; `private` only to followers the chef accepted (`follows.pending` until then), and
  their map comes with the signed-in `look` answer, never the public one; null means not asked yet. Only private profiles can block; blocks rest
  while a profile is public. `known` and `openTo` in `api/_lib/feed.ts` are where this is decided. `api/social.ts` serves it without a
  sign-in, kept 60 seconds at the edge. Link crawlers are sent to its preview page by user agent (`web/vercel.json`); people get the game.
- Posts: `api/_lib/feed.ts` holds every route under `/api/social` for a signed-in chef, `posts.ts` when a cook becomes a
  postcard (profile public or private, cooked the day it was logged, not private, not imported, dish approved). `posts`, `follows`, `likes`, `saves`,
  `blocks`, `reports` have no client access at all. A photo is looked at by the AI (`photoCheck.ts`) before others see it;
  until then the card shows the drawn dish. The same check finds the plate (`posts.plate`, an ellipse) for the recap pictures. Reports land in the dish queue (`reports.ts`); three hide a postcard until decided.
- `recompute` saves only over the save it read and starts over when another request was first, so what it is handed (`shop`, `course`, `bounty`)
  may run more than once. Read `progress` before the cook log there. Follows and saves are also noted in `acts`, which the daily limits count.
- Files a function reads at run time are found from `import.meta.url`: on Vercel the working directory is not `web`.
- `web/api` has 11 function files and the free plan allows 12: add routes to an existing one.
- Cook photos live in the private bucket `cook-photos` (path in `cooks.photo_path`), written only by
  `PATCH /api/cooks/:id` (`_lib/photo.ts`), read through links that expire. They never affect points.
- The site loads the session and save in `web/src/player.ts` before the map modules import.
  `npm run dev` has no `/api`; use `vercel dev` or mock the API (signed out works without it).

## Gotchas

- Natural Earth land does not cut lakes; `geo/project.mjs` cuts 37 large lakes from
  `@geo-maps/earth-lakes-10km`. The painter's small-lake fill only closes ponds under 120 px (at FS 2).
- `npm install` at the root can pull a Playwright that does not match the installed browser; if a
  script says the browser executable is missing, run `npx playwright install chromium`.
- Region fit uses each territory's main landmass plus nearby pieces (so Alaska does not stretch
  American); archipelagos add the nearest islands until 70% of the territory is in view.
- Detroit sits on the US and Canada border; `check_places.py` may report it at some pixel sizes.
- Flowers are not in `terrain.png`; a land has none until its first star. Flowers, animals and buildings are planned once for all
  67 territories by `npm run plan` (after `npm run export`) and shown by star count.
- The site only works from the root of a domain (`/@name` loads the same files), so asset paths start with `/`.
- Map changes need `npm run export` before the site sees them.
- Vercel runs `web/api` as plain Node ESM without bundling, so relative imports in `web/api` and
  `web/src/game` must end in `.js` (TypeScript and Vite map them to the `.ts` files).
