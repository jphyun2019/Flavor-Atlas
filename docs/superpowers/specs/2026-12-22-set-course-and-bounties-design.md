# Set course and bounties

Approved by Jonny 2026-12-22. Two ways to spend coins on progress. Set course came first,
then bounties. Proposal with the simulations: https://claude.ai/artifact/BN4PcadgqmvgnJP7epTK8s

Changed by Jonny 2026-12-23: a course pays only XP and a bounty pays only coins. The amounts below are the new
ones. Before, a course paid 260 XP and 80 coins, and a bounty 200 XP. Nobody had been paid for either yet, so
no save lost anything (rules version 7).

## Why

Coins only bought looks, and the travel page's "Set sail" only moved the map. A course gives a reason to stay
with one cuisine for a while. He asked for it to be a bit expensive and to give back XP rather than coins.

New rule: coins can raise what cooking pays (a course in XP, a bounty in coins), but never buy XP, stars or levels directly. Without cooking, a
course or bounty gives nothing. The rank curve stays as it is.

## Set course

| | Coins | XP |
|---|---|---|
| Set course | -250 | |
| Each of 8 cooks | | +30 |
| The 8th | | +150 |
| In all | -250 | +390 |

- For lands with 0 or 1 star. One course per land ever, one sailed at a time, no deadline.
- A cook counts when it is one of the first 3 of a dish of that land, dated on or after the day the course was
  set, and logged while it was the current course. Imports, cooks past the 5 a day and dishes waiting for
  approval do not count; the last count once approved.
- Turning to another land costs another 250. The old course waits, and going back to it is free.
- 8 cooks rather than a star count: 3 stars take about 8, 14 or 17 cooks by cuisine size.
- Award keys `course:<land>:<n>` and `coursedone:<land>`, paid once and kept if the cook is deleted.

Parts: `web/src/game/course.ts` (setting and counting), `rules.ts` (`derive` replays courses with the log),
`progress.courses` (land, when it was sailed, progress), `POST /api/me { course }`, `web/src/course.ts` (its look on
the travel, quests and cook pages), `chart.ts` (the boat moves with the cooks).

## Bounties

A board of three at the bottom of the quests page, new each month, the first in December 2026. The player pays
150 coins for one and the other two are gone. It has to be finished within 30 days and then pays 300 coins and no XP,
150 more than it cost; if it is not, the price is lost. One a month, one open at a time.

- 4 to 6 cooks each, three of these kinds: 4 new dishes of a cuisine they know, 5 new dishes from a part of the
  world they know, chart 5 new cuisines, make 2 new dishes and turn both into staples, 4 rare dishes, 6 parts of the
  world, 6 new dishes. None of last month's, unless a new player has too few others.
- Only cooks dated and logged after paying count, for 30 days with that day included. They count for quests and a
  course as well. A dish approved late still counts for the day it was cooked.
- A finished bounty waits to be claimed like a quest. Award key `bounty:<month>`.
- Left out: goals that depend on where the player stood when the board was made (such as "reach 3 stars"),
  because the board can be bought weeks later.

Parts: `web/src/game/bounty.ts` (the board and paying), a third kind of set in `quests.ts` so the same replay
follows it, `POST /api/me { bounty }`. Saved in `progress.quests`, so there is no new column; a taken bounty is
never dropped from it, because the coins left are worked out from what was taken.

## Looks

Jonny asked for quests, bounties and courses to look different and more thematic (2026-12-23). Quests are kitchen order
tickets on a steel rail (yellow when ready, stamped when claimed), bounties are wanted posters on a notice board, and
a course is a strip of sea chart whose boat moves one stop per cook. Drawn in `web/src/paperart.ts`.

## Approaches considered

- **Pay per cook for a fixed length (chosen):** every cook feels rewarded and the total is known up front.
- One payout at 3 stars: nothing happens for weeks in a large land, and the length varies a lot.
- Double XP there for a month: rewards cramming and punishes a busy month.
