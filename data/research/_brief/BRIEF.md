# Flavor Atlas, Phase 1 research brief (one helper per world region)

Current version: 2026-12-15. This replaces every earlier version and every earlier rule message.

**First: if WebSearch or WebFetch is unavailable to you, write nothing and reply only `NO WEB TOOLS`.**

You research the **signature dish list** and **pantry** for the cuisines you are assigned (named in
your task) in a cooking game. The player cooks at home, collects dishes on a world map and levels up ingredients.
Lists are names only (no recipes, no descriptions).

Inputs, in `data/research/_brief/` of the repo `/home/user/Flavor-Atlas`:
- `input_<region>.json`: the cuisines, each with `size` (1 to 5, how big and prominent the cuisine
  is), `mapTerritory` (where it sits on the map) and the player's already-cooked dishes
  (`jonnyDishes`).
- `existing_ingredients.json`: ingredient ids the game already uses. Reuse these ids exactly.
- `data/research/<region>.json`: an earlier, shorter pass (fixed list lengths, older rules). If your
  cuisine is in it, **start from it**: keep every entry that passes the rules below (you may reuse
  its sources), drop the ones that break them, drop any `home` field, then extend the list.

Output: **one file per cuisine**, `data/research/parts/<cuisine_id>.json`, shaped like one entry of
section 4 plus `"region"` and `"cuisine"` keys. Write it as soon as you have a first version of the
cuisine and rewrite it as you add, so it is always valid JSON. Do not touch any other repo file.
Helpers for other cuisines run at the same time and write their own part files.

## 1. Signature dishes

**No fixed number.** List every dish that is a genuine staple or common dish of the cuisine and
passes the rules below, as many as you can support with two sources. Do not pad to reach a number
and do not stop at a number. Size gives a rough idea only (a size 1 cuisine may have 10 to 20, a
size 5 cuisine 50 or more). Region sizes will be adjusted later from what you find.

What qualifies:
- **Staples and common dishes of the cuisine**: what people of this cuisine actually eat and cook,
  from everyday home food to well-known dishes usually eaten out. No quota either way, and no
  `home` field.
- **By cuisine, not by country.** A dish belongs if it is generally considered part of the cuisine,
  wherever it originated (a Chinese-origin dish now considered Korean, an Italian-American dish
  considered American). `mapTerritory` only shows where the cuisine sits on the map; no country or
  province needs a dish.
- **Cover the whole cuisine, minus the outrageous.** The list is not limited to home-style meals:
  restaurant, street, festive and hard dishes all belong. Leave out only outrageous showpieces a
  person could not realistically make in a home kitchen, even over several days: whole pig or whole
  animal roasts, pit or earth-oven feasts, dishes that need a tandoor, vertical spit or rotisserie.
  No flag for this: such dishes are simply not listed.
- **No baking.** Leave out oven-baked breads, cakes, cookies, pastries, pies and tarts (baguette,
  croissant, meat pie, lamington, pavlova, baklava, pide, khachapuri, pastel de nata, cornbread,
  biscuits). Stovetop or griddle breads and pancakes are in (roti, paratha, tortillas, arepas,
  injera, crepes, pajeon, gozleme), and so are oven dishes that are not baked goods (lasagna,
  moussaka, roasts, gratins, casseroles). Sweets must be unbaked (puddings, fried sweets, mochi,
  halva, haupia, ice desserts).
- **No drinks** (teas, coffees, juices, sodas, alcohol, thin dairy drinks such as ayran or doogh),
  except thick, hearty, food-like ones (lassi, atole, champurrado, salep).

Entry shape:

```json
{ "id": "kimchi_jjigae", "name": "Kimchi jjigae", "native": "김치찌개", "roman": "gimchi-jjigae",
  "tier": "core", "category": "stew", "rarity": "common", "abroad": false, "src": [0, 2] }
```

- `id`: lowercase snake_case ASCII from the common English or romanized name, unique across the
  whole game. If a `jonnyDishes` entry matches, use its id.
- Cross-region ids: a bare id belongs to the cuisine where the dish is most at home. If you list a
  dish whose home is another cuisine, suffix the id with your cuisine id and add an `Id:` note.
  Check `data/research/parts/*.json` too, since other helpers are adding ids right now.
  Known cases: laghman (home Xinjiang; `laghman_central_asian`), momo (home Tibetan;
  `momo_nepali`), plov (home Central Asian; others use their local name, `polo_xinjiang`),
  Hainanese chicken rice (`hainanese_chicken_rice` is Malaysian/Singaporean; Hainanese uses
  `wenchang_chicken`), dolma (home Turkish; others suffix). Check ids in the other
  `data/research/*.json` and `data/research/parts/*.json` files before adding one.
- `name`: what an English-speaking cook would search for ("Mapo tofu", "Pad kra pao").
- `native`: the name in the cuisine's own script. Mainland Chinese cuisines: simplified.
  Cantonese and Taiwanese: traditional. Two languages where both matter (`"A / B"`). Latin-script
  languages: local spelling.
- `roman`: standard romanization for non-Latin scripts; `null` when `native` is Latin script.
- `tier`: `core` (defines the cuisine; a food writer from it would name it among the first dishes)
  or `extended`. Roughly 40% core.
- `category`: `soup`, `stew`, `noodle`, `rice`, `dumpling`, `bread`, `grill`, `fried`, `braise`,
  `salad`, `street`, `snack`, `side`, `dessert`, `drink`, `other`. The dish's main identity.
- `rarity`: `common` (widely known), `rare` (regional, or little known outside the cuisine),
  `legendary` (deep cut, festive, or hard to make). Roughly 50 / 35 / 15 percent.
- `abroad`: true only when the dish is mainly known from restaurants outside its home region.
- `src`: indices into this cuisine's `sources`: **at least 2 from different publishers** that each
  name the dish as a typical or signature dish of the cuisine. Wikipedia can be at most one of them.

## 2. Pantry (flavor-defining ingredients only)

The pantry is the **flavor profile** of the cuisine: the ingredients that make food taste like this
cuisine, not everything that goes into it. `existing_ingredients.json` is the standard: soy sauce,
gochugaru, doubanjiang, fish sauce, lemongrass, makrut lime, coconut milk, pecorino, guanciale,
olive oil, butter, lemon, shallot, ginger, dashi, chicken stock.

- **Leave out**: garlic, scallion and onion (near-universal); main proteins (pork, beef, chicken,
  lamb, fish, shrimp, tofu, egg, beans or lentils as a main); staple starches (rice, flour,
  noodles, bread, potato, cassava, taro, corn, oats); ordinary vegetables and fruit eaten as food;
  plain milk and cream; salt, water, neutral oil, plain sugar.
- **Keep**: spices and blends, sauces and condiments, pastes, vinegars and cooking wines, herbs,
  flavor aromatics (ginger, galangal, lemongrass, shallot), chilies, souring agents (lime, lemon,
  tamarind, sumac, dried lime, pomegranate molasses), flavor fats (olive oil, sesame oil, ghee,
  butter, lard, coconut milk, mustard oil), stocks, pickles and fermented seasonings, dried or
  fermented seafood used as seasoning (dried shrimp, katsuobushi, terasi), cultured dairy used for
  flavor (yogurt, kashk, sour cream), seasoning cheeses and cured meats, distinctive sweeteners
  (palm sugar, jaggery, date syrup), nuts and seeds used for flavor.
- Size: as many as genuinely define the cuisine, usually 8 to 30.

```json
{ "id": "gochugaru", "name": "Gochugaru", "native": "고춧가루", "type": "spice", "src": [1, 4] }
```

- `type`: `spice` (including chilies, fresh or dried), `sauce` (liquid sauces, vinegars, cooking
  wines), `paste` (bean, chili and curry pastes, tamarind), `fat`, `stock`, `herb`, `aromatic`
  (ginger, galangal, lemongrass, shallot), `citrus`, `pickle`, `sweetener`, `nut` (nuts and seeds),
  `cheese`, `dairy` (yogurt, kashk, sour cream), `cured_meat`, `garnish` (aonori, fried shallots,
  nori), `other` (dried seafood and anything else).
- **Ids are shared across the game; near-duplicates merge.** Before adding an id, check
  `existing_ingredients.json`, every `data/research/*.json` and every `data/research/parts/*.json`, and reuse an id if it is
  essentially the same thing (coconut cream -> `coconut_milk`, light soy -> `soy_sauce`, Sichuan
  pepper -> `huajiao`, Thai chili -> `birds_eye_chili`, generic hot chili flakes or powder ->
  `chili_flakes`). Keep separate ids only for products a cook would not swap (gochugaru vs paprika,
  doenjang vs miso). Generic English snake_case, singular, no cuisine prefix; native names only when
  there is no good English one (`doubanjiang`, `garam_masala`, `berbere`, `za_atar`).
- `native`: the name in this cuisine's language and script.
- `src`: at least 2 indices from different publishers listing it as a staple or defining flavor.

## 3. Sources

Good sources: cookbook authors and food writers from the cuisine or long-time specialists (Fuchsia
Dunlop, Maangchi, Korean Bapsang, Just One Cookbook, The Woks of Life, Hot Thai Kitchen, Hebbars
Kitchen, Panlasang Pinoy), national culinary or tourism bodies, culinary encyclopedias, TasteAtlas,
Serious Eats, Saveur, BBC Good Food, Guardian food, Michelin Guide, university or museum food
history pages. List pages are efficient. Avoid unrelated corporate blogs (money transfer, travel
insurance) when a food source exists.

- **Cite only pages you opened and read during this task that actually say what you cite them
  for.** Never cite a URL from memory, and never cite a page that failed to load.
- If something belongs but cannot get two sources, leave it out and list it in `notes` as a
  candidate. Do not invent support.

## 4. File shape

```json
{
  "region": "east_asia",
  "cuisines": {
    "korean": {
      "dishes": [ ... ],
      "pantry": [ ... ],
      "sources": [ "https://...", "https://..." ],
      "matches": { "sundubu_jjigae": "sundubu_jjigae", "curry_udon": null },
      "notes": [ "Uncertain: ...", "Candidate: ...", "Scope: ...", "Id: ..." ]
    }
  }
}
```

- `matches`: every `jonnyDishes` entry of this cuisine -> the signature id of the same dish, or
  `null` (it stays an off-list dish). Kake udon -> "Udon" is a match; curry udon -> "Japanese curry"
  is not. Do not add a dish just because the player cooked it.
- `notes`: every judgement call a reviewer should check, prefixed `Uncertain:`, `Candidate:`,
  `Scope:` or `Id:`. Plain sentences, no em dashes.

## 5. Before you finish

Re-read your files and check per cuisine: no baked goods, no drinks (except thick ones), no
outrageous showpieces; core roughly 40%; rarity roughly 50/35/15; categories spread; pantry follows the
flavor-only rule and types; every entry has >= 2 `src` indices to different publishers; ids unique;
every `jonnyDishes` entry in `matches`.

Reply with a JSON block of counts per cuisine
(`{"korean": {"dishes": 34, "core": 13, "common": 17, "rare": 12, "legendary": 5,
"pantry": 21, "sources": 15}, ...}`), then the 3 most important uncertain calls in plain sentences. Under 300 words.
