# Set course and bounties

Approved by Jonny 2026-12-22. Two ways to spend coins on progress. Set course is step 1 and is built;
bounties are step 2. Proposal with the simulations: https://claude.ai/artifact/BN4PcadgqmvgnJP7epTK8s

## Why

Coins only bought looks, and the travel page's "Set sail" only moved the map. A course gives a reason to stay
with one cuisine for a while. He asked for it to be a bit expensive and to give back XP more than coins.

New rule: coins can raise what cooking pays, but never buy XP, stars or levels directly. Without cooking, a
course or bounty gives nothing. The rank curve stays as it is.

## Set course

| | Coins | XP |
|---|---|---|
| Set course | -250 | |
| Each of 8 cooks | +10 | +20 |
| The 8th | | +100 |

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

## Bounties (step 2)

A board on the quests page with 3 bounties a month, picked like quests. Choose one for 150 coins; finish it within
30 days for 200 XP and no coins, or lose the price. One a month, one open at a time, 4 to 6 cooks each. Only
cooks made and logged after taking it count.

## Approaches considered

- **Pay per cook for a fixed length (chosen):** every cook feels rewarded and the total is known up front.
- One payout at 3 stars: nothing happens for weeks in a large land, and the length varies a lot.
- Double XP there for a month: rewards cramming and punishes a busy month.
