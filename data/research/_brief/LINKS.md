# Links between dishes and cuisines

Agreed with Jonny on 2026-12-15. These rules decide where a dish lives when more than one cuisine
has a claim on it, and which links the game draws between cuisines (the lineage lines on the map).
They apply to the signature lists (`data/research/parts/*.json`, merged into `data/signatures.json`)
and to Jonny's own dishes (`data/cuisine_data.json`).

## The six cases

| Case | Where the dish lives | Link | Examples |
|---|---|---|---|
| Fusion | The cuisine whose people eat it as their own today | `fusion` to each source cuisine | Budae jjigae (Korean, from American), General Tso's chicken (American, from Hunan), chicken tikka masala (British, from North Indian), curry udon |
| Descends from | The newer cuisine | `descends` to the ancestor dish's cuisine, naming the ancestor dish | Ramen (from Chinese wheat noodle soup), jjajangmyeon (from zhajiangmian), lugaw (from congee), Hainanese chicken rice (from Wenchang chicken) |
| Shared, mostly one cuisine | One entry, in the cuisine where it is clearly most at home | none; copies in other cuisines are removed | Samosa (North Indian; not repeated under East African) |
| Shared, truly equal | One entry listed under every cuisine that shares it equally | none | Cendol (Malaysian and Indonesian) |
| Regional versions | A separate dish in each cuisine | `version` between them | Jjajangmyeon and zhajiangmian; Peruvian and Caribbean arroz con pollo |
| Same dish, two names in one cuisine | One entry under the most popular name; the other names become aliases | none | |

## Tests

- **Home test (fusion).** Ask who eats the dish today as part of their own cuisine, not where the
  inventor came from. General Tso's chicken was created by a Hunanese chef in Taiwan but lives in
  American Chinese restaurants and is barely known in Hunan, so it is American.
- **Fusion vs descends.** Fusion: the dish visibly combines two cuisines' ingredients or techniques
  because of contact (Spam and hot dogs in a gochujang stew; Indian spices in a British cream
  sauce). Descends: the dish grew out of one named foreign dish and became local over time (ramen).
  If it fits both, use fusion.
- **Name the ancestor.** A `descends` link needs a named ancestor dish or a named historical event
  (army bases, immigrant group, colonial kitchen). Vague influence ("shaped by traders", "spice
  routes", "Chinese influence") gets no link.
- **Versions vs one dish.** Two entries are separate versions only if they differ in a defining
  ingredient, technique or form that a cook would notice. A different name, garnish or serving
  style alone does not count: that is one dish.
- **Mostly vs equal.** "Equal" is the exception: use it only when no cuisine is clearly the home
  (sources describe it as a dish of both, and neither version is the reference). When in doubt,
  pick the home.
- **Sources.** A `fusion` or `descends` link needs at least one opened page that states the origin.
  A new dish still needs two publishers, as in BRIEF.md.

## Scoring (for the rules module)

- A truly equal shared dish counts toward the completion of each cuisine it is listed under, but a
  cook of it earns XP once.
- Links never carry points. They are shown on the map and in cards.

## Data shape

On a signature dish:

```json
{ "id": "budae_jjigae", "...": "...",
  "links": [ { "type": "fusion", "cuisine": "american", "dish": null,
               "note": "Post Korean War stew built on US army surplus", "src": [3] } ],
  "aliases": ["Johnson-tang"] }
```

- `type`: `fusion`, `descends` or `version`. `dish` is the linked dish id when it is on a list.
- A truly equal shared dish is listed in each cuisine's file with the same id and `"shared": true`;
  the merge keeps one entry with `"cuisines": [...]`.
- Jonny's dishes keep `lineage` (cuisine ids) and `lineageNote`, following the same tests.
