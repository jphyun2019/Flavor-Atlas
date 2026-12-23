# What levels and stars unlock

Approved by Jonny 2026-12-23 ("Build all, levels first"). This spec covers step 1, the levels, and lists
the total star rewards that follow.

## Why

XP had no use beyond the rank, and one land's stars gave many small rewards. Now levels open features and shop items,
one land's stars change only that land, and the star total changes the whole map.

## Levels

| Level | Opens |
|---|---|
| 1 | Logging cooks, map, dish book, travel page, pantry by type |
| 2 | Weekly tasks |
| 3 | Photos on cooks |
| 4 | Shop: sampan, cat, dog |
| 5 | Longtail, outrigger, fox |
| 6 | Monthly quests |
| 7 | Trawler, red panda, capybara |
| 8 | Pantry by cuisine |
| 9 | Gondola, turtles, penguins |
| 10 | Tent |
| 11 | Set course |
| 12 | Reed boat, junk |
| 13 | Hot air balloon |
| 14 | Dhow, dolphins |
| 15 | Cranes |
| 16 | Bounties |
| 17 to 20 | Longship; caravan; dragon boat; cottage |
| 21 | Elephant, whale |
| 23 | Steamer |
| 25 | A second quest swap each month |
| 26 | Train |
| 28 | Turtle ship |
| 31 | Two courses at once |
| 36 | Farmhouse |

- The numbers live in `tables.ts` (`FEATURE_LEVEL`, `SHOP_LEVEL`); `game/levels.ts` answers what is open.
- The server refuses what is still locked: picking a week, month or board of quests, buying, setting a new
  course, taking a bounty, adding a photo.
- Levels never go down, so nothing closes again. Things a player already has always keep working: owned items
  can be moved, a paid course can be returned to, a taken bounty can be claimed, a photo can be removed.
- Quests are picked on the first load after their level. Cooks from earlier in that week or month count.
- With two courses at once, setting a third makes the one set longest ago wait.
- Prices, XP and coins do not change, so `RULES_VERSION` stays.
- Locked things stay visible with a lock and their level. The level-up scene lists what opened, and the profile
  shows what the next levels open.
- Imported cooks pay full XP and therefore open levels too.

## Stars on one land

The pantry jar (3 stars) and the golden dish (5 stars) are gone. What stays: 1 flowers, stall and boat; 2 animals and
profile bunting; 3 market; 4 crops and gold flag; 5 restaurant and gold coast.

## Total stars (step 2 and later, one at a time)

5 lighthouses; 10 day and night by local time; 20 weather; 35 northern lights and shooting stars; 50 seasons;
75 a sea serpent; 100 a gold compass. Night, weather and seasons each get an off switch.
A reward once reached stays, also when deleted cooks lower the stars: the total that counts is the number of
`star:<cuisine>:<k>` keys in the saved awards, which are never dropped.

Built first: lighthouses and day and night (`sky.ts`).

- Every charted land by the sea gets a lighthouse on one of its capes, and more stand round the world.
- The light follows the clock of the device with fixed hours: dawn from 5, day from 8:30, dusk from 18:30, night from 22:00 (Jonny asked for later evenings).
- Dishes, flags and names keep their colours at night, so the map stays readable.
- At night windows and boat lanterns are lit, lighthouse beams turn, birds and butterflies rest and fireflies come out.
- The off switch is on the profile and is kept on the device. The cook that reaches a reward shows it in its scene.

Built next: weather, northern lights, the sea serpent and the gold compass (`weather.ts`, `wonders.ts`).

- Weather: 15 fronts of rain, snow or fog drift over the world. Where they are follows the clock, and the kind follows
  the latitude and the month (`game/weather.ts`). Nothing about it is saved. Off switch next to the night's.
  Rain splashes on land, rings on water and leaves puddles; some rain fronts are storms with lightning, the others have
  a rainbow by day. Snow settles on the ground and the trees for a while. Lightning is small, never the whole screen, and off
  with reduced motion.
- Northern lights stand over the far north and the far south at night, and a shooting star falls now and then.
- The sea serpent has a new spot in the deep ocean every day; it comes up, swims a stretch and goes under again.
- The gold compass lies in the South Atlantic.
- Seasons (`seasons.ts`) follow the real month. In winter snow lies down to about Korea and the Mediterranean, thinning out in
  patches; leafy trees are bare, evergreens carry snow and the coldest coasts freeze. Spring brings blossom, autumn gold grass and
  red, orange and gold leaves. The south is six months apart and the tropics do not change. Uncharted lands stay grey, with
  paler ground under snow. On snow a land keeps its red and blue flowers; the others are back in spring. Off switch on the profile.
