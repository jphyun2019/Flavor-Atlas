# Quests, weekly tasks and coins

Approved by Jonny 2026-12-22 (monthly quests give XP as well as coins). Built in two steps: this spec
is step 1; the shop is step 2 and its prices are listed at the end.

## Why

The map and ranks reward years of cooking. Quests give a reason to pick something specific this week
or this month, and coins give those cooks something to spend. Coins only ever buy looks.

## Goals and limits

- Quests are specific ("Cook 2 Peruvian dishes") and picked from the player's own progress.
- Unfinished quests expire with no penalty. No streaks, no reminders.
- The server picks quests and pays them. A client can only ask for the month's one swap and to
  claim a finished quest.
- No new points are stored: progress on a quest is worked out from the log every time.

## Monthly quests

Three a month, one of each size, of different kinds and about different things. None repeats the
month before.

| Size | Fewest cooks | Coins | XP |
|---|---|---|---|
| Small | 1 | 30 | 60 |
| Medium | 2 | 60 | 100 |
| Big | 3 to 5 | 100 | 150 |

Kinds: make a started dish a staple; use an ingredient for the first time; a kind of dish from a part of
the world; the first dish from a part of the world; a rare dish of a cuisine with a star; 2 dishes of a
cuisine with no star; raise an ingredient a level; chart 3 new cuisines (while 10 or more are
uncharted); 2 or 4 never-made dishes; the next star of a cuisine. A quest is only offered when 5 cooks can finish it.

One unfinished quest a month can be swapped for another of the same size. Only cooks logged after the
swap count toward the new one.

## Weekly tasks

Monday to Sunday, three tasks at 10 coins each and 10 more for all three. No XP.

1. Cook 3 times.
2. One about variety: 2 cuisines, 2 parts of the world, a dish never made, or a dish made only once.
3. One prompt: a kind of dish, or an ingredient the player already uses.

## Claiming

Added 2026-12-22 at Jonny's ask. A finished quest pays only when the player claims it on the quests
page; a week's extra 10 coins come with its third claim. Rewards wait as long as it takes: a set with an
unclaimed reward is kept, and shows under "From before" once its week or month is over.
The server checks that the quest is finished and not yet claimed (`POST /api/me { claim }`).

## The page

Cards like the travel page's, three to a row, each with a picture of what it asks for. A finished card has a
gold frame and a Claim button; the reward flies to the coin counter and the XP bar. A card that is not finished
turns to the page that helps with it: the cook page (with the dish filled in), the travel page at that land, the dish
book for rare dishes, or the pantry at that ingredient. The toolbar and the chip show how many rewards wait.

## What counts

- The cook's own local date decides its week and month, up to 7 days late like any cook.
- Undated imports never count. Cooks over the daily cap of 5 do not count.
- A cook of a dish waiting for approval counts once it is approved, for the week it was cooked.
  Sets are kept for at least 92 days for this.
- Every reward has an award key that is paid once and kept even if the cook is deleted:
  `quest:<month>:<size>`, `task:<monday>:<1 to 3>`, `week:<monday>`.

The first week is 2026-12-28 and the first month 2027-01 (`FIRST_WEEK`, `FIRST_MONTH` in `quests.ts`).

## Coins

| Source | Coins |
|---|---|
| New dish | 10 |
| Region star | 20 x star |
| Ingredient level | 5 x level, at most 25 |
| Weekly tasks | 10 each, 10 for all three |
| Monthly quest | 30, 60 or 100 |

Coins are the sum over the paid award keys (`coinsOf`), so past cooks count too: Jonny starts with 1,165.

## Rank curve

Quests add XP, and the old curve already reached Executive Chef in about 2 years instead of the
planned 5. Jonny asked for it to take longer. Levels 1 to 20 cost what they did, so nobody drops a
level; each level after 20 costs 20% more than the one before it instead of 8%. The table is in the
rules module spec.

## Approaches considered

- **Pick on the server and save the pick (chosen).** The pick depends on progress at that moment, so it
  has to be saved to stay put. It lives in `progress.quests`, which the server already writes.
- Work the pick out again on every load: nothing to save, but quests would change after each cook.
- A `quests` table: one more table to keep in step with the snapshot, with no gain at this size.

## Parts

- `web/src/game/quests.ts`: picking, counting and wording. Picks use a seed of player and period.
- `web/src/game/questbook.ts`: regions, kinds of dishes, rare counts and first-use ingredients, written
  by `tools/export_dex.py`.
- `web/src/game/rules.ts`: `derive` replays the quests with the log and adds their award keys.
- `web/api/_lib/progress.ts`: picks new sets when a week or month starts, on load or on a cook.
  `GET /api/me?today=` gives the player's local date; `POST /api/me` claims and swaps.

## Step 2: the shop

Boats: sampan 150, market longtail 200, outrigger canoe 200, fishing trawler 250, gondola 300, reed boat 350,
junk with red sails 400, dhow 450, viking longship 600, dragon boat 700, paddle steamer 900, turtle ship 1,200.
Animals: wandering cat 150, wandering dog 150, fox 200, red panda 250, capybara 250, sea turtles 300, penguin
family 300, dolphins 400, flock of cranes 500, elephant 600, whale 800.
Travel: hot air balloon 400 (in a flag's colours or plain), camel caravan 600, steam train 1,000 (its track fades in
ahead and out behind). The caravan and the train go anywhere over land.
Up to 3 of each of these, at the same price each time.
Home: tent 500, cottage 1,500, farmhouse 4,000, each needing the one before. It stands at the home pin (or in the best
land without one), with the chef in front.
Looks: bandana 100, straw hat 150, beret 150, chef's hat 250, golden hat 400; white apron 100, striped 150, denim 200,
checked 250; icon frames rope 100, bamboo 150, porcelain 200, laurel 300, tomato vine 400. One of each to buy, one
home, hat, apron and frame in use at a time. The chef's skin and hair are free (`profiles.look`).
Purchases are final.

- A boat flies the flag of any land with a star and sails off its coast, or flies none and roams. An
  animal lives in (or off) any charted land; it starts in the best one, or it
  can wander anywhere. Moving a thing and putting it
  away are free.
- Coins left are always the coins the awards paid minus the prices of what is owned (`game/shop.ts`).
  The server saves what is owned in `progress.shop`; `POST /api/me` takes `buy` and `arrange`.
- Plain boats went from 28 to 10, since lands with a star and the shop add their own.
- `web/src/shopart.ts` holds the drawings, `fleet.ts` puts them on the map, `shop.ts` is the page.
