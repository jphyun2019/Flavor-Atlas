# Rules module design

Agreed with Jonny on 2026-12-15. PLAN.md Phases 3 to 5 point here for
all scoring numbers. Module: `web/src/game/rules.ts` (strict TypeScript, unit tested).

## Intent

One pure module derives every score in the game from the cook log: region stars, XP and chef
rank, ingredient levels, and later quest progress and Coin. Nothing it computes is stored, and no
entry, prompt or edit can set a score directly (see CLAUDE.md).

The design aims for two different kinds of progress:

- **Region stars reward exploration.** You move up by cooking new dishes in a cuisine; repeats
  help only until a dish becomes a staple.
- **XP, rank and ingredient levels reward proficiency.** Every cook earns something, forever.

Pace: 5 stars in a favourite cuisine takes several months to about a year; 5 stars on the whole
map is a lifetime goal; Executive Chef takes about 5 years, so a seasoned home cook ends up close
to it. Numbers are meant to be final, so they are not retuned later and feel arbitrary.

## Goals, non-goals, anti-goals

- Goal: every number shown in the game comes from `rules.ts` applied to the log and static data.
- Goal: the same function runs in the browser now and on the server later.
- Non-goal now: how monthly quests are picked (Phase 6), Coin amounts (Phase 6, set together with
  cosmetic prices), seasonal event content (Phase 7).
- Anti-goal: stored point values of any kind, even as a cache that is trusted.
- Anti-goal: scores that depend on how long a cuisine's researched list is. List length reflects
  how many dishes the research found, not how diverse the cuisine is.

## Region stars

**Which dishes count.** Every distinct dish cooked in the cuisine counts the same, whether it is
on the signature list or off it. A truly shared dish (`"shared": true`, several `cuisines`)
counts toward each cuisine it is listed under. A fusion dish counts only in its home cuisine
(LINKS.md). A new off-list dish must pass the LINKS.md versions test (different defining
ingredient, technique or form), so renaming a dish does not create a new one.

**Points per dish:** 1st cook 2, 2nd cook 1, 3rd cook 2 (the staple bonus). A dish is a staple
after 3 cooks and then adds nothing more to region points; the maximum per dish is 5.

**Cuisine size** is 1 (small), 2 (medium) or 3 (large), replacing the old 1 to 5 scale. It is
judged on diversity (distinct regional styles, range of techniques) and global prevalence, not on
list length. The agreed sizes are in the table at the end.

**Star thresholds (region points):**

| Size | 1 star | 2 stars | 3 stars | 4 stars | 5 stars |
|---|---|---|---|---|---|
| 1 | 5 | 10 | 15 | 25 | 40 |
| 2 | 5 | 10 | 25 | 40 | 60 |
| 3 | 5 | 15 | 30 | 50 | 80 |

**Staples required in that cuisine** (no other conditions; 1 and 2 stars have none):

| Size | 3 stars | 4 stars | 5 stars |
|---|---|---|---|
| 1 | 1 | 3 | 5 |
| 2 | 2 | 4 | 7 |
| 3 | 3 | 5 | 9 |

Thresholds do not depend on list length; off-list dishes are expected. Fewest cooks to 5 stars:
about 23, 35 and 45 for sizes 1, 2 and 3. Stars never go down unless a cook is deleted.

## XP and chef rank

| Source | XP |
|---|---|
| 1st cook of a dish | 30 |
| 2nd cook | 25 |
| 3rd cook (becomes a staple) | 25 + 40 staple bonus |
| Every later cook | 5, always |
| New cuisine charted (first cook in it) | 50 |
| Region star | 25 x star number |
| Ingredient level | 10 x level number, at most 50 |
| Monthly quest | 60, 100 or 150 (`2026-12-22-quests-and-coins-design.md`) |
| Seasonal event | 100 to 250 (Phase 7) |

A truly shared dish earns cook XP once, though it counts toward each cuisine's region points.

**Rank curve.** 40 levels. Up to level 20, going from level n to n + 1 costs
`round(100 x 1.08^(n-1) / 10) x 10` XP: 100, 110, 120 ... 430. After that each level costs 20% more than
the one before: 520, 620, 750 ... 13,790. Total to level 40: 84,740. Made steeper on 2026-12-22 at
Jonny's ask, because play simulated at 3 cooks a week with quests reached Executive Chef in about 2 years.
The times below are estimates from that simulation, counted from Jonny's save of 2026-12-22 (level 20).

| Rank | Levels | XP to enter | From Jonny's save, 3 cooks a week |
|---|---|---|---|
| Dishwasher | 1 to 5 | 0 | passed |
| Prep Cook | 6 to 10 | 600 | passed |
| Commis | 11 to 15 | 1,470 | passed |
| Line Cook | 16 to 20 | 2,730 | now |
| Chef de Partie | 21 to 25 | 4,590 | weeks |
| Sous Chef | 26 to 30 | 8,440 | about half a year |
| Chef de Cuisine | 31 to 35 | 18,040 | about 1.5 years |
| Executive Chef | 36 to 40 | 41,910 | about 4.5 to 5 years (level 40 at about 10) |

## Ingredient levels

Changed from stars to levels by Jonny on 2026-12-16: one open-ended scale, the same for every
ingredient, with XP at every level.

**Score** = 1 per cook using it + 3 per distinct dish using it + 3 per distinct cuisine it was
used in. Repeat cooks count (this is about proficiency). No breadth gate.

**Levels** have no top. Going from level n to n + 1 costs 5 x (n + 2) score: level 1 at 10 (one
dish on its own does not reach it), then 25, 45, 70, 100, 135, 175, 220, 270, 325 for level 10.
**XP** for reaching level n is 10 x n, at most 50. With the imported dishes this puts Jonny at
4,120 XP, level 19 (Line Cook); soy sauce is level 5.

Which ingredients a cook used comes from the `flavors` of Jonny's own dish record (signature
dishes are names only). Plain basics are not tracked: chicken stock is removed from tracked
ingredients and moves to the dish's `also` list, next to garlic and scallion.

## Collection book

No stamps and no completion percentage. Each cuisine page shows cooked dishes (art,
first-cooked date, count) and blank frames for uncooked signature dishes; off-list dishes get a
card too. Rarity is shown by border. It carries no rewards.

## Guards on rewarded cooks

- At most 5 rewarded cooks per calendar day (3 until 2026-12-17); further cooks are kept in the log but earn nothing
  (no XP, no region or ingredient points) and do not advance the dish toward staple. *(builder
  call: whether a capped cook still advances the staple count was not discussed; this is the
  stricter reading.)*
- (Removed 2026-12-17: the same dish within 12 hours used to count once.)
- A cook of a pending, rejected or hidden dish takes a daily slot and earns nothing. Slots go to cooks
  in the order they were logged; a deleted cook keeps its slot.
- Earned XP is kept: every award has a key paid once per player ever (see
  `2026-12-17-cook-logging-and-ai-checks-design.md`, Rules changes).
- Backdating at most 7 days.
- Imported cooks (the 35 original dishes, marked `imported`, no real dates) are exempt from the guards and earn full XP and points.

## Where Jonny stands today (test fixture)

From the 35 imported dishes: 4,120 XP, level 19 (Line Cook). Korean 36 region points, 3 stars;
Sichuan 19 and Japanese 20, 2 stars each; no other cuisine starred. Soy sauce ingredient level 5,
ginger 4, sesame oil and black pepper 3. `web/src/game/fromData.test.ts` pins these.

## Approaches

1. **Full recompute (chosen).** `derive(log, data) -> GameState`: sort cooks by time, replay
   them once, return every score plus an ordered list of events (new dish, staple, star-up,
   level-up). The UI shows reward pop-ups by diffing the state before and after a new cook. A few
   hundred cooks a year replay in well under a millisecond, so caching is unnecessary.
2. Incremental reducer that applies each new cook to the previous state. Faster in theory, but
   the previous state becomes something kept around and trusted, which drifts from the log after
   edits and deletes. Rejected.
3. Scores as Supabase SQL views. Puts rules in a second language and away from the browser's
   instant feedback. Rejected.

## Left to the builder

- Module layout inside `web/src/game/` (one file or a few), type names, and the shape of
  `GameState` and events.
- Test framework (Vitest fits the Vite setup).
- Applying the data changes below, then checking the map with `npm run shots`, since size also
  drives empty-hub radius and banner order.

## Data changes to make at build time

- `data/cuisine_data.json`: set every cuisine's `size` to the 1 to 3 value below and update
  `sizeRule` to the new meaning.
- Remove `chicken_stock` from tracked ingredients and from dish `flavors` (move to `also`).

## Agreed cuisine sizes

List length is shown for reference only and was not used.

#### East Asia

| Cuisine | New | Old (1-5) | List | Why |
|---|---|---|---|---|
| Korean | **3** | 3 | 51 | Many regional and temple styles; now cooked and eaten worldwide |
| Japanese | **3** | 4 | 66 | Wide technique range (raw, simmered, grilled, fried, noodles); global reach |
| Northern Chinese | **3** | 4 | 32 | Beijing, Shandong, Shaanxi, Henan, Dongbei; dumplings and wheat noodles everywhere |
| Sichuan & Chongqing | **3** | 4 | 29 | Huge flavour range from one region; popular worldwide |
| Cantonese | **3** | 4 | 44 | Dim sum, roast meats, soups, seafood; the classic Chinese food abroad |
| Jiangnan | **2** | 3 | 31 | Shanghai, Hangzhou, Suzhou, Ningbo styles; moderate reach abroad |
| Hunan | **2** | 3 | 15 | Distinct and broad at home, less known abroad |
| Fujian | **2** | 2 | 30 | Fuzhou, Minnan and Hakka styles; low reach abroad (borderline 1) |
| Yunnan | **2** | 3 | 20 | Very diverse (many ethnic cuisines, mushrooms, cheeses); low reach abroad |
| Hainanese | **1** | 1 | 14 | Small island cuisine; chicken rice is the one global dish |
| Taiwanese | **2** | 2 | 35 | Night-market range plus Hakka and Indigenous; growing reach |
| Uyghur | **1** | 2 | 17 | Narrow core of lamb, noodles, naan and rice |
| Tibetan | **1** | 1 | 25 | Narrow by climate: barley, dairy, momo, thukpa |
| Mongolian | **1** | 1 | 22 | Narrow by climate: meat, dairy, dumplings |

#### Southeast Asia

| Cuisine | New | Old (1-5) | List | Why |
|---|---|---|---|---|
| Vietnamese | **3** | 3 | 58 | North, central and south styles; pho and banh mi everywhere |
| Thai | **3** | 4 | 65 | Four regional styles; one of the most cooked cuisines abroad |
| Lao | **1** | 1 | 22 | Close to Isan Thai; little reach abroad |
| Khmer | **1** | 1 | 29 | Moderate range, little reach abroad |
| Burmese | **1** | 2 | 34 | Shan, Mon, Rakhine variety but low reach abroad (borderline 2) |
| Malaysian & Singaporean | **2** | 3 | 67 | Malay, Chinese, Indian, Nyonya layers; moderate reach |
| Indonesian | **2** | 3 | 86 | Very diverse across islands; moderate reach abroad (borderline 3) |
| Filipino | **2** | 2 | 78 | Broad regional range; growing reach |

#### South Asia

| Cuisine | New | Old (1-5) | List | Why |
|---|---|---|---|---|
| Pakistani | **2** | 2 | 37 | Punjabi, Sindhi, Pashtun, Balochi styles; reach mostly through diaspora |
| North Indian | **3** | 5 | 74 | Punjabi, Mughlai, Rajasthani, Awadhi and more; the global default for Indian |
| Nepali | **1** | 1 | 19 | Small core: dal bhat, momo, achar |
| Bengali | **2** | 2 | 44 | Deep fish, sweets and vegetable tradition; modest reach abroad |
| South Indian | **3** | 4 | 83 | Tamil, Kerala, Karnataka, Andhra, Chettinad; dosa and idli widely known |
| Sri Lankan | **1** | 2 | 33 | Distinct but narrower range, low reach (borderline 2) |

#### West & Central Asia

| Cuisine | New | Old (1-5) | List | Why |
|---|---|---|---|---|
| Turkish | **3** | 4 | 59 | Ottoman range across regions; kebab and meze known everywhere |
| Georgian | **1** | 1 | 31 | Distinct but small: khachapuri, khinkali, walnut sauces |
| Levantine | **3** | 3 | 54 | Four countries; hummus, falafel, shawarma are global |
| Persian | **2** | 3 | 45 | Rich rice and stew tradition; modest reach abroad |
| Central Asian | **2** | 2 | 30 | Five countries, but a shared core of plov, laghman, manti |
| Afghan | **1** | 2 | 18 | Narrow core close to Central Asian and Pakistani |
| Arabian | **1** | 2 | 25 | Gulf and Yemen; rice-and-meat core, low reach (borderline 2) |

#### Africa

| Cuisine | New | Old (1-5) | List | Why |
|---|---|---|---|---|
| Moroccan | **2** | 2 | 24 | Tagines, couscous, pastilla, street food; well known abroad |
| Egyptian | **1** | 2 | 25 | Koshari, ful, molokhia; narrower and little reach |
| West African | **2** | 3 | 58 | Many countries; jollof and stews travel widely |
| Nigerian | **2** | 3 | 41 | Many ethnic cuisines; strong diaspora reach |
| Ethiopian & Eritrean | **2** | 2 | 37 | Distinct wot and injera system; well known abroad |
| East African (Swahili coast) | **1** | 2 | 31 | Swahili coast; narrow and little reach |
| South African | **2** | 2 | 29 | Cape Malay, Afrikaner, Zulu, Indian layers; modest reach |

#### Europe

| Cuisine | New | Old (1-5) | List | Why |
|---|---|---|---|---|
| British & Irish | **2** | 2 | 47 | Four nations, pub and home food; known through former empire |
| Nordic | **2** | 2 | 52 | Five countries; preserving, dairy, fish; modest reach |
| French | **3** | 5 | 59 | Regional and classic technique; foundation of Western cooking |
| German & Austrian | **2** | 3 | 46 | Regional range; moderate reach |
| Eastern European | **2** | 3 | 53 | Several countries sharing dumplings, soups, cabbage |
| Russian | **2** | 3 | 28 | Broad home cooking; moderate reach |
| Hungarian | **1** | 1 | 31 | Paprika-centred, narrower range |
| Spanish | **3** | 4 | 49 | Strong regional cuisines; tapas and paella known everywhere |
| Portuguese | **2** | 2 | 39 | Seafood and bacalhau range; moderate reach |
| Italian | **3** | 5 | 64 | Twenty regional cuisines; the most cooked foreign cuisine in the world |
| Balkan | **2** | 2 | 57 | Many countries, grill and pie tradition; modest reach |
| Greek | **2** | 2 | 40 | Mezze, grills, oven dishes; well known but narrower than Turkish |

#### Americas

| Cuisine | New | Old (1-5) | List | Why |
|---|---|---|---|---|
| American | **3** | 4 | 59 | Regional and immigrant range; everywhere |
| Southern & Soul | **2** | 3 | 33 | Broad Southern home cooking; well known in the US |
| Cajun & Creole | **1** | 2 | 26 | One region, distinct but narrow |
| Mexican | **3** | 5 | 69 | Oaxaca, Yucatan, Puebla, north and more; global reach |
| Caribbean | **2** | 3 | 92 | Many islands and languages; moderate reach |
| Jamaican | **1** | 2 | 32 | One island; jerk and patties travel, range narrow |
| Peruvian | **2** | 3 | 37 | Coast, Andes, Amazon, Nikkei, Chifa; rising reach |
| Brazilian | **2** | 3 | 50 | Regional range (Bahia, Minas, south); moderate reach |
| Argentine | **1** | 2 | 48 | Grill and Italian-influenced home food; narrower |
| Canadian | **1** | 2 | 25 | Small distinct core (poutine, tourtiere); mostly shared with American |
| Inuit | **1** | 1 | 18 | Narrow by climate |

#### Oceania

| Cuisine | New | Old (1-5) | List | Why |
|---|---|---|---|---|
| Pacific Islander | **1** | 1 | 28 | Island cuisines with a small shared core |
| Australian | **1** | 2 | 31 | Small distinct core; mostly shared with British |
