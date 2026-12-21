# Cook logging and AI dish checks

Agreed with Jonny on 2026-12-17. Builds on the accounts and saves spec
(`2026-12-16-accounts-and-saves-design.md`): the endpoints, tables and rules module there stay as
they are unless this document says otherwise.

## Why

Players need to log what they cook from inside the game, and the shared dish list has to grow
without Jonny typing every dish in. Today only Jonny (admin) can add dishes, and only ~35 of the
2,780 catalog dishes have sprites; every other dish shows an empty plate. This step gives players a
fast way to find and log a dish, lets them propose a dish the list is missing, and has AI draw a
sprite the first time any dish is cooked. Jonny still approves every new dish.

## Goals

- A "Cooked it" flow: find a dish by typing, pick a date and an optional note, save, see the reward.
- Instant, forgiving search (Krillion-style aliases and typo tolerance) that costs nothing per search.
- Proposing a missing dish: AI checks it is not an existing dish under another name, judges whether
  it is a real dish, drafts its entry, and it waits in a queue for Jonny.
- AI-drawn sprites in the style of the current ones, three options to choose from, drawn the first
  time anyone cooks a dish without a sprite.
- Hard cost caps and no way for a player or a prompt to touch points.

## Non-goals (this step)

- Photos (Phase 8), quests and Coin (Phase 6).
- Sprites for ingredients (same machinery later).
- New cuisines (a new territory needs a map rebuild; Jonny does that offline).
- Parsing free sentences ("made kimchi jjigae tonight"): the search box replaces it.

## Anti-goals

- AI output that runs as code anywhere.
- AI or players setting XP, stars, levels or proficiency. The rules module stays the only scorer.
- Silent autocorrect that turns junk into a real (and possibly rare) dish, Krillion's known exploit.
- An AI bill that can grow without a hard stop.

## How Krillion does its autocorrect (research)

From a [reverse-engineering writeup](https://hn.today/s/reverse-engineering-krillions-autocorrect)
and a [fan site's explanation](https://krilliontoday.com/how-krillion-ai-works) (neither official):

- No AI at play time. Each answer has a display name and up to about 10 aliases, built ahead of time
  with an LLM pass plus hand review.
- Input is normalized: spaces ignored, a leading "The" dropped, a final "s" dropped.
- Typo tolerance by length: exact up to 4 letters, 1 edit for 5 to 7, 2 edits for longer.
- It corrects silently, so players type the same junk into every prompt and get corrected into rare
  answers; the creator [considered pulling it back](https://www.dexerto.com/twitch/krillion-creator-considers-scrapping-autocorrect-as-ludwig-gets-best-score-blindfolded-3431914/).

We copy the alias lists and the matching, and show suggestions to tap instead of correcting silently.

## The flow, as a player sees it

1. **Cooked it** opens from a dock slot and from any dish card ("Cooked it again", dish prefilled).
2. **Search box.** Each keystroke matches in the browser against names, aliases, native script and
   romanizations. Up to 6 suggestions show with sprite, name and cuisine flag. Tapping one selects it.
3. **Date and note.** Date defaults to now; the picker allows up to 7 days back (the existing rule).
   Note is optional, up to 500 characters.
4. **Save** calls the existing `POST /api/cooks`. A reward pop-up shows what changed (XP, level up,
   stars, staple, ingredient levels) from the before and after progress the endpoint returns.
5. **First cook of a dish with no sprite** (Jonny, 2026-12-17): the cook is saved only once a sprite is
   picked. Save opens the picker with three options; the player must pick one of the three (no redraw,
   Jonny 2026-12-17). Picking saves the sprite for every player and then the cook. Closing the picker, going back or closing the tab saves nothing; the three pictures
   are kept for that player for 24 hours, so trying again shows the same three at no new cost.
6. **Nothing matches**: a "It's not on the list" row at the bottom of the suggestions opens the
   new-dish form (see New dishes).
7. Each dish card gets a history of the player's cooks of it, with delete (existing
   `DELETE /api/cooks/:id`).

## Search

**Aliases.** A one-time job asks AI for each catalog dish's other names: alternate spellings and
romanizations, common English names ("spicy soft tofu stew" for sundubu jjigae), regional names, and
common misspellings. Up to 10 per dish, stored in a new `dishes.aliases text[]` column. It runs as a
local script (`tools/`, with the API key from the environment) that writes `data/aliases.json` in the
repo; Jonny spot-checks it in the PR, then `tools/seed.py` loads it. No admin UI needed. New dishes get aliases when Jonny approves them.

**Matching**, in a strict TypeScript module shared by the browser and the server:

- Normalize both sides: lower case, strip accents and punctuation, ignore spaces, drop a leading
  "the", drop a final "s" or "es".
- Rank: exact match on any name or alias, then prefix match (for typing as you go), then all typed
  words found in a name or alias ("tofu stew"), then typo matches with Krillion's length rule using
  Damerau-Levenshtein distance.
- Native-script input (Korean, Japanese, Chinese, Thai...) matches native names by prefix.
- Never auto-select. An empty result shows only the "not on the list" row.

**Data size.** The catalog with aliases is about 300 KB as JSON, about 80 KB compressed, loaded once
after the map. Live player-made dishes are not in the generated file, so the site also reads them
(with the player's own pending and joined dishes) from Supabase at load and adds them to the index.

## New dishes

**Form.** Name as the player knows it and an optional short description of what is in it (up to 200
characters). The player does not pick the cuisine; the AI decides it (Jonny, 2026-12-17).

**AI check** (`POST /api/dishes/propose`, one AI call):

- Server first gathers candidates without AI: the 40 best name and alias matches across the whole
  catalog, plus every dish in the cuisines those matches belong to (capped), and the list of cuisines.
- The model gets the player's text as data (clearly fenced, never as instructions) and the candidate
  list, and answers through a strict JSON schema:
  - `same_as`: a candidate dish id, or null.
  - `close_to`: up to 3 candidate ids that are related but different.
  - `accept`: true or false, with a one-line reason. It refuses made-up dishes, jokes, non-food, single
    ingredients, brand items, drinks (thick ones excepted), baked goods, showpieces, a listed dish with a
    small personal change (that is `same_as`), and anything offensive (Jonny, 2026-12-21).
  - `draft`: cuisine (one known cuisine id, or none if it fits no cuisine on the map), name, native,
    roman, English, category (from the fixed list), ingredient ids (only
    from the known ingredient list), and any flavour ingredients we do not track, as plain text.
- The server checks every id in the answer against the database and drops anything it does not know.
- Candidates also include other players' pending and rejected proposals (server reads with the service
  key). A `same_as` pointing at a pending one lets the player join it (see Joining a proposal); one
  pointing at a rejected one is refused. Nobody can propose a name Jonny rejected for that cuisine again (Jonny, 2026-12-17).

**What the player sees** (Jonny, 2026-12-17: the check gates everything; no overrides).

- `same_as` a live dish: "This is Sundubu jjigae", with a button to log that instead. The proposal stops.
- `same_as` a pending dish: they join it (see Joining a proposal).
- `same_as` a rejected dish, `accept` false, or no cuisine fits: "Can't add this dish", with the
  AI's one-line reason. The proposal stops.
- Otherwise: the AI's draft (name, cuisine, ingredients) is shown, the player confirms, and only then
  are the three sprite options generated from the **draft** (its cleaned name, category and
  ingredients), never from the player's raw text, so player wording never reaches the drawing prompt.

**A proposal is all or nothing (Jonny, 2026-12-17).** The dish is created (`status = 'pending'`, in
Jonny's queue) only when every step is done: check, confirm, sprite picked. Players cannot hold a
draft: if they leave partway, nothing is created and they start again from the search box. The new
attempt reruns the check, so if another player's proposal of the same dish went in meanwhile, it shows
up (see Joining a proposal). Only the three sprite pictures are kept, for 24 hours, for that player and
that dish name: if they start over and reach the sprite step again, they pick from the same three
instead of paying for new ones. The rerun check uses one more check from their daily allowance.

**Joining a proposal.** When the check finds someone else's pending proposal of the same dish, the
player sees "Already proposed, waiting for approval" with its sprite, and logs their cook on that
pending dish instead of making a copy. Their cook follows the same pending rules (takes a daily slot,
pays once approved). So a pending dish is visible to its proposer and to anyone who joined it.

**Two proposals at once.** If two players finish the same dish before either check sees the other,
both land in Jonny's queue, grouped as likely copies. Jonny approves one and merges the other into
it: the second player's cooks move over and their sprite is dropped.

**While pending** the dish is visible only to the player who proposed it, players who joined it, and
admins. It cannot be chosen as an avatar (profiles will be public later). They can log
cooks against it; those cooks are saved but earn nothing (no XP, stars or levels) until approval.

**Daily slots (Jonny, 2026-12-17).** A cook of a pending dish uses one of that day's rewarded slots,
first logged, first served, exactly like a cook of a listed dish; it just pays nothing while pending. So
approving, merging or rejecting it never moves points between other cooks: on approval (or merge)
that slot starts paying the dish's points, on rejection it stays used and pays nothing. A deleted
cook keeps its slot too, so deleting and relogging (even dated earlier that day) never frees one.

**Jonny's queue** (admin only, a panel in the game behind an admin check in the HUD, with a count badge; no email, Jonny 2026-12-17): each pending dish
with its sprite, the player's text, the AI's verdict and reason, the close candidates, and its draft.
Actions:

| Action | Effect |
|---|---|
| Approve | Optionally edit names, cuisine, category, ingredients first; status becomes `live`; aliases are generated (skipped if the budget is out, filled in later by the alias script); everyone with cooks of it is recomputed and notified; it joins every player's search and dish book |
| Merge into a dish | Into a live dish or another pending one: the cooks move to that dish, this one is deleted, progress is recomputed for everyone affected |
| Reject | Status becomes `rejected`; its cooks stay saved but never count |
| Redraw sprite | A new set of three options, which Jonny picks from; as many times as he likes (no per-player allowance, but each set counts toward the $ caps) |

Limits: the AI allowance below, and at most 5 pending dishes per player at once.

## Sprites

**Format.** Today's sprites are drawing code in `sprites.ts` (pot, bowl, plate, tray templates; ellipses,
rectangles, scattered topping motifs, noodle strands). The AI writes the same kind of drawing as **data**:
a JSON list of steps from a fixed vocabulary, which a strict TypeScript interpreter draws on the 24 x 24
grid, followed by the engine's usual outline. Nothing the model writes is executed.

- Vocabulary (final list is the builder's call): the existing templates with their options, ellipse,
  rectangle, single pixels, mound, strands, scatter of a named motif (the `K` motifs) or of a small
  custom patch, and shade (lighter or darker of a colour) as a colour helper.
- Bounds checked before drawing: at most 80 steps, coordinates on the grid, colours as `#rrggbb`,
  counts small, motifs from the known list. A step list that fails is dropped.
- Acceptance test: at least 5 of the existing hand-made sprites re-expressed as step lists draw
  pixel-identical to today.

**Generation** (`POST /api/sprites/:dish`, signed-in player who has a cook of that dish, or the proposer
of a pending dish):

1. Server builds the prompt: a style guide (Jonny's art rules from CLAUDE.md: light from the upper left,
   outlines from the darkest tone, no lone pixels), the step vocabulary, 8 existing sprites as step
   lists with their rendered pictures (style references), a house-style sheet of every drawn sprite
   ("must look like it belongs in this set"), and the renders of the 6 nearest dishes (same cuisine or
   category) marked "match their style, don't copy", plus the dish's catalog entry or the AI-checked
   draft (name, native name, category, ingredients). Player-typed text is never included.
2. Three independent calls with that same prompt run in parallel, each asked for the one best sprite;
   sampling makes them differ (Jonny's idea, 2026-12-17: asking one call for three different options
   pushed the second and third toward odd vessels). The first call counts as the player's sprite set.
3. Server draws all three and drops any that fail the step checks, have no vessel first, or are
   near-copies of an existing sprite (pixel comparison). Fewer than two left: one more call.
   (The earlier fix pass, where the model reviewed its own renders, was dropped with this change.)
4. The three are stored as a draft; the player picks one; it is saved to `dishes.sprite`
   (`{ v: 1, steps, model, chosen_by, created_at }`) and every player sees it.

**Rules.**

- Hand-made sprites in `sprites.ts` win over a stored one. The engine is split so the step interpreter
  runs in Node without a DOM (the server renders PNGs for the model and for the near-copy check).
- The first pick is final; players never redraw. Only Jonny can redraw, any dish, any number of times,
  from the admin panel. Sprites
  of listed dishes publish without review (their prompt contains no player text).
- Two players at once (Jonny, 2026-12-17): no lock; each gets their own three options (each uses their
  own allowance). The first pick to reach the server wins. When the other submits, their pick does not
  go through: they see "Another chef picked first" with the winning sprite and a button to log their
  cook with it. (Builder's call: the cook is not saved until they press that button.)
- If the AI budget is used up, the cook saves with the plain plate ("sprite coming soon") rather than
  blocking the player from logging; the next cook of that dish offers the picker again.
- Kept pictures live in the `sprite_drafts` table with an `expires_at`, not in Vercel's runtime cache:
  that cache is per region and can drop entries early, and a miss would mean paying twice.
- A player whose 5 sprite sets for the day are used up logs a sprite-less listed dish with the plain
  plate, the same as when the budget is out; the next cook of it offers the picker again.
- If a set comes back with fewer than three usable options, the player picks from those shown.
- Calls finish inside one request: Vercel's default function timeout is 300 seconds on every plan,
  and a sprite set should take well under that. Set `maxDuration` on the AI endpoints explicitly.

## Security and cost caps

- `ANTHROPIC_API_KEY` lives only in Vercel's server env (never `VITE_`). Jonny creates it in its own
  Anthropic Console workspace with a **monthly spend limit** set there, which is the hard stop even if
  our code is wrong.
- Every AI call is written to a new `ai_calls` table (player, kind, dish, model, input and output tokens,
  cost in micro-dollars, time) before and after the call. Before each call the server checks:
  - global caps: `AI_DAILY_USD` (default $2, Jonny 2026-12-17) and `AI_MONTHLY_USD` (default $10), from env;
  - per-player AI allowance per day, counted **when a call starts**, whether or not the player
    finishes (Jonny, 2026-12-17: abandoning must not be a way around the limits): 3 dish checks and
    5 sprite sets (Jonny, 2026-12-17). Resuming a held result is free. So one player can cost at most about $0.60 a day,
    and the global $2 a day cap bounds everyone together;
  - `AI_ENABLED` env switch to turn everything off at once.
  - Days: a player's allowance is a rolling 24 hours; the global daily cap resets at midnight UTC
    (7 PM in New York), the monthly cap on the 1st (UTC).
- When the budget runs short, new-dish checks win: sprites stop at 80% of the daily or monthly cap so
  the cheap checks keep working. If the cap is fully used, proposing is closed for the day ("try again
  tomorrow"): a proposal cannot finish without its check and sprite. Logging listed dishes still works.
- Only signed-in, onboarded players can call AI endpoints. The existing Vercel firewall rate limit applies.
- Prompt injection: player text reaches only the dish check, as quoted data, never the sprite prompt; answers come back as JSON (strict schemas for checks; sprite steps are plain JSON because their
  schema compiles to a grammar the API refuses as too large, and every step is checked by `validSteps`);
  ids are checked against the database; drawings are data with bounds. The worst an injected prompt can
  do is waste one capped call or put junk in Jonny's queue.
- Points: AI endpoints never write `cooks` or `progress` except through the existing recompute after
  Jonny's approve or merge.

## Expected costs

Prices from Anthropic's current list (per million tokens): Claude Opus 5.5 $4 in / $20 out,
Claude Sonnet 5.5 $2 / $10, Claude Haiku 5.5 $0.10 / $0.50. Batch jobs are half price. Sprite rows
are measured (spike on 2026-12-17, five dishes, input includes the reference images and the cache write);
the other rows are still estimates.

Measured sprite calls (Opus 5.5, medium effort):

| Dish | Draw call (in / out, cost) | Fix call (in / out, cost) | Set |
|---|---|---|---|
| kimchi jjigae | 4,276 / 1,532, $0.048 | 5,356 / 1,582, $0.053 | $0.10 |
| japchae | 3,898 / 1,772, $0.045 | 5,363 / 1,986, $0.055 | $0.10 |
| pho | 3,888 / 1,445, $0.039 | 5,067 / 1,729, $0.049 | $0.09 |
| pad thai | 3,905 / 2,384, $0.058 | 4,886 / 2,095, $0.055 | $0.11 |
| tacos al pastor | 3,741 / 3,198, $0.073 | 6,271 / 2,985, $0.079 | $0.15 |
| **Total** | | | **$0.55, about $0.11 a set, 27 to 51 s** |

Round 2 added the house-style sheet (every drawn sprite, about 1k more input tokens): japchae $0.12,
tacos $0.17, kimchi jjigae $0.09, pad thai $0.09 (after one malformed answer, now retried once).
Round 3 added the `noodles` and `fold` shapes: five dishes $0.53 ($0.09 to $0.13 a set).
Round 4 switched to three parallel single-sprite calls, no fix pass: five dishes $0.35, $0.06 to $0.10 a set,
4 to 12 s instead of 30 to 60 s.

| Item | Model | Tokens per call (in / out incl. thinking) | Cost |
|---|---|---|---|
| Alias lists, all 2,780 dishes, one time | Sonnet 5.5, batch, 50 dishes per request | 56 requests x 3k / 4k | about $1.50 (about $3 on Opus 5.5) |
| Aliases for one approved dish | Sonnet 5.5 | 1k / 0.5k | under $0.01 |
| New-dish check | Sonnet 5.5 (Opus 5.5) | 5k / 1.5k | about $0.03 (about $0.05) |
| Sprite set: 3 parallel single-sprite calls | Opus 5.5 | measured 3 x 5k / 0.3k to 1.1k | about $0.07 (up to $0.10) |
| Searching, logging and deleting cooks | none | 0 | $0 |

Monthly, by scenario:

| Scenario | AI | Vercel and Supabase |
|---|---|---|
| Jonny alone: ~3 cooks a week, ~5 dishes a month new to the map | under $1 | free tiers |
| 20 active players: ~100 first cooks of catalog dishes and ~30 proposals a month | about $10 to $12 (sprites for 100 first cooks and 30 proposals, plus the checks), so the $10 default cap would pause sprites partway through the month | free tiers |
| Worst case, every catalog dish sprited once | about $200 in total, spread over time and capped monthly | free tiers |

Vercel: a cook is one short function call; AI calls wait on the network (Fluid Compute bills active CPU,
not waiting). Supabase: a few small rows per cook. Both stay inside the free plans at these numbers.

Alternative not chosen: drawing all 2,780 sprites up front in a batch job (about $100 on Opus 5.5 at batch prices)
would remove the per-player choice and spend on dishes nobody cooks.

## Approaches considered

| Part | Options | Picked |
|---|---|---|
| Logging input | Free sentence read by AI on every cook; search box with AI only for missing dishes | Search box: free per cook, instant |
| Search | Plain fuzzy match; Krillion aliases + length-scaled typos with silent correction; same with tap-to-pick suggestions | Aliases with tap-to-pick (Jonny) |
| Duplicate check | Fuzzy names only; AI judge over gathered candidates | AI judge (Jonny: different names for the same dish need AI) |
| Sprite | Drawing steps as data; raw 24 x 24 pixel grid; image model shrunk down | Drawing steps (Jonny): closest to the current sprites, which Opus 5.5 also wrote as drawing code |
| Sprite choice | One result; three to pick from | Three (Jonny) |
| New dish visibility | Live at once; queue for Jonny | Queue; no points or stars until approved (Jonny) |

## Rules changes (Jonny, 2026-12-17)

- Daily cap of rewarded cooks goes from 3 to 5 (`DAILY_CAP` in `web/src/game/tables.ts`; also the
  rules spec and CLAUDE.md). Bump `RULES_VERSION`; every snapshot is recomputed on next load.
- The 12-hour same-dish rule is removed (`DUPLICATE_HOURS`); the 5-a-day cap is the only limit.
  A dish can now become a staple in one day.
- `derive` takes each cook's dish status: pending, rejected and hidden-dish cooks take a daily slot
  but award nothing.
- **Earned XP and gold are kept (Jonny, 2026-12-17).** Deleting a cook (or a rejection or hiding)
  lowers what is derived from the log, such as stars, staples, points and ingredient levels, but never
  takes back XP or gold already earned, so a player's level never drops. To stop the same award being
  paid twice, every award has a key, and each key pays once per player, ever:
  - `cook:<dish>:<n>` for the nth cook of a dish (30, 25, 25, then 5 each), so delete-and-relog of
    the same dish pays nothing new;
  - `staple:<dish>`, `cuisine:<cuisine>` (first cook in a cuisine), `star:<cuisine>:<k>`,
    `inglevel:<ingredient>:<k>`, and later the Phase 6 gold awards the same way.
  The server stores the set of paid keys per player (`progress.awards`, server-written like the rest
  of `progress`). XP = sum of the paid keys' amounts at today's table values (so a `RULES_VERSION`
  number change still applies to everyone). Recompute = derive from the log, add any new keys, keep old
  ones. Initial backfill: every player's current derived keys.
- This changes the CLAUDE.md rule "points are derived from the cook log" to "earned once from the cook
  log, kept after"; update CLAUDE.md and the rules spec to match.

## Schema changes

- `dishes`: add `aliases text[] default '{}'`; `status` allows `live`, `hidden` (kept, as today),
  `pending` and `rejected`; read policy
  becomes live, or pending and proposed or joined by the reader (a `dish_followers` link or a check on
  the reader's cooks).
- `sprite_drafts`: `dish` (or, for a proposal not yet created, the normalized name and cuisine), `player`, `options jsonb` (three step lists), `status` (`held`, `picked`, `expired`), `created_at`, `expires_at` (24 hours).
- `ai_calls`: as above. No client access.
- `recompute` passes each cook's dish status to `derive` (see Rules changes).
- `progress`: add `awards jsonb` (the paid award keys).

## Left to the builder

- Exact step vocabulary and prompt wording, tuned on a spike of about 5 dishes compared side by side
  with the hand-made sprites (shown to Jonny before building the rest).
- Where the dock slot goes and how the pop-ups look, checked with `npm run shots`.
- The near-copy threshold.
- Where the catalog with aliases is loaded from (Supabase read or a generated file).

## Needs Jonny

- An Anthropic API key in Vercel as `ANTHROPIC_API_KEY`, with a monthly limit set in the Console.
- Production is still behind Vercel Authentication; turn it off when others should play.
