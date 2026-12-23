# Sharing: postcards, public maps, following and recaps

Status: waiting for Jonny's approval. Phase 8 of PLAN.md, widened by him on 2026-12-23.
Mockups: project files `sharing/` (their throwaway source is in `sharing/src/`).

## Why

Jonny wants sharing "like spotify/beli/strava so a mix of sharable on social media and also within the platform".
Posting a cook should take no effort, look good outside the game, and bring people back into it.

**Goals**
- Every cook becomes a postcard that followers see and that can be posted on social media.
- Anyone with the link can open a chef's map.
- A monthly recap people want to post, built around their own photos.

**Not now:** comments, direct messages, leaderboards, push or email notices, contact import.

**It has failed if** someone's private cook, photo, home or real name reaches the public by surprise; if people stop
logging because others watch; or if likes and follows become a way to earn points.

## Decided with Jonny

- Cooks post automatically, with a "keep private" switch when logging.
- Everything already logged, photos included, stays out of the feed.
- Order: public profile, share cards, following with feed and likes, recaps.
- The look is postcards.
- The monthly recap uses photos and learns from Beli's Plated. The five pictures below are proposed, not yet approved.

Everything else here is Claude's call unless it says otherwise.

## Approaches

| Look | Gives | Costs |
|---|---|---|
| **Postcards (picked)** | One idea for feed, social picture, friends on the map and recap; room for photo, note, date and name | Small text is hard to read as a thumbnail; the most to draw |
| Collector cards | Easy to read, rare frames | Repeats the dish book; no map |
| Map posters | Boldest in a social feed | No room for a note; a photo would replace the map |

| Where pictures are made | Gives | Costs |
|---|---|---|
| **In the browser, link previews on the server (picked)** | Uses the game's own art code; photos stay on the device; no cost per picture | Two drawing paths, kept small by a simple preview |
| All on the server | One path | The art code draws on a browser canvas and would need porting |
| Browser draws, then uploads the preview | One path | A player could upload any image as this site's preview |

## 1. The postcard

One layout, drawn on a 360-wide pixel grid at 3x: post 1080 x 1350, story 1080 x 1920.

- **Edge:** airmail stripes in the two strongest colours of the land's flag. Gold at five stars.
- **Picture:** the cook's photo at full sharpness. Without one, the land's map with "Greetings from KOREA" and the dish large.
- **Stamp:** the dish's sprite on the land's colour, with the number of times cooked as its value.
- **Postmark:** the date cooked.
- **Writing:** dish name, native name, the cook's note (up to three lines, then cut with "...").
- **Foot:** flag, the land's stars, one line for what it earned (rank up, land charted, new star, new staple, new dish or
  cooked again; the first that applies), chef name, rank and level.
- **Below the card:** "Flavor Atlas" and "Cook with me @name".

"Greetings from" needs a place name for each of the 67 cuisines (Korea, the Levant, the American South). Jonny
approves the list in step 2. Scripts the pixel font lacks (Thai, Arabic, Devanagari and others) use the fallback
font the site already uses. No sun rays behind dishes: with red and white they read as the rising sun flag.

**Other cards on the same system**

| Card | Difference |
|---|---|
| Land charted | "First visit" postmark; the picture shows the whole land |
| New star | The land as it now looks, with its flowers, animals and buildings; stars large |
| New rank | A luggage label with the rank and level medal in place of the postcard |

**Share sheet.** Opens from the reward scene, any of your cooks on a dish card, your own posts, a land you charted and the
levels page. It shows the picture, Post or Story, "Use my photo" and "Show my note", then:
- **Share:** the phone's own share sheet with the picture attached, where the browser supports sharing files.
- **Save picture**, **Copy caption**, **Copy link**. On computers these come first.

Caption: "Doenjang jjigae (된장찌개), now a staple. My map: <link>". A private cook can still be shared by hand as a picture;
that does not publish it in the game, and the sheet offers no link for it.

## 2. Public map

Address: `/@name`. One postcard: `/@name/<post id>`, which opens the map with that card on top.

**What a visitor sees:** the real map, moving, with the chef's dishes, stars, flowers, buildings, boats and animals; chef
name, username, icon, rank, level, bunting, favorite cuisine, counts of cooks, dishes, cuisines and stars; the dish
book of what they cooked; their postcards. The toolbar holds only Dishes and Postcards. A bar at the top reads "Mina's map" with
Follow and Your map; signed out, it reads Follow and Start your own.

**What never leaves the server:** email, exact home pin, coins, quests, bounties, courses, pantry, private cooks, notes and
photos of cooks that were not posted, who they follow.

- **Private cooks leave no trace.** The server reruns the rules over the cooks that are not private and sends that map, so a
  dish cooked only in private, and any star it brought, is absent. Rank and level are the real ones. A card's
  earned line is left out when the star or land it names is not on the public map.
- **Old cooks** show on the map and in the dish book as dishes and counts, without their notes or photos.
- **The home** on the map would give the pin away, because a house stands in its country. It is left out unless the
  chef turns on "Show my home", and then stands at the middle of the land, never at the pin.
- **Weather, night and seasons** follow the owner's stars and the visitor's clock and switches.

**Who is public.** A profile setting: Everyone or Only me.
- The game fills chef name and username from the Google name today, so a real name could go public unnoticed. Everyone who signed up
  before this ships stays on Only me until they answer one question: "Let others visit your map?", which shows the
  name and username they would appear under, both editable.
- New players get the same question in the sign-up form, set to Everyone.
- Only me: the address shows "No chef here", the same as a name that does not exist. Cooks do not post.
- Pages ask search engines not to list them.
- Changing a username breaks old links; the form says so.

**Link previews** (1200 x 630): the land's map crop or the chef's icon, dish sprite, dish name, chef name, stars. Never the photo,
because previews are cached by other companies and could not be taken back.

## 3. Following and the Post page

A seventh toolbar button, a letter, opens Post. Its badge counts unseen postcards. Two tabs:

- **Following:** newest first, 20 at a time. Several cooks by one chef on one day are a tied bundle showing the top
  card; pressing it spreads them out.
- **Yours:** your postcards with their likes, new followers, chefs who cooked a dish after you, and your recaps.

Each postcard has three buttons:
- **Like:** presses a red heart stamp onto the card. The count shows; names show for chefs you follow.
- **Save dish:** adds it to a new Saved list on the travel page, also shown in the cook search before anything is typed.
- **Visit map:** closes the map in the cover, opens theirs.

**"After Mina".** Cook a dish you saved from someone and your postcard says "After Mina" with a link to theirs, unless they
have since gone private or blocked you. Mina sees it under Yours.

**Friends' boats.** When the map opens with unseen postcards, up to three chefs' boats sail in, each with a letter
above it and the chef's name. A chef's boat is the best one they bought, or a small sailboat with the land's flag. It comes from the
cooked land toward your home (your favorite cuisine if there is none) and anchors in open water. Pressing it opens that
card. Read cards send the boat away. With reduced motion it is already at anchor. An off switch sits with the night and weather
switches.

**Finding chefs:** search by exact username or the start of one, or open a link. Follow is one tap and needs no
approval, because public maps are public. Follower and following counts are public, the lists are only yours.

**No points.** Likes, followers, saves and visits give no XP, coins, stars or quest progress. Follow, like and save work from
level 1.

### When a cook posts

| Case | What happens |
|---|---|
| Normal cook, chef public | Posts when logged |
| "Keep private" on | Never posts. The switch is on the log form and later on the dish card, and remembers nothing: each cook starts as public |
| Import without a date | Never posts |
| Dish waiting for approval | Posts when approved, with the date it was cooked. Rejected: never |
| Sixth or later cook of the day (no reward) | Posts, without an earned line |
| Cook deleted, or made private later | Post, likes and its picture address go at once |
| Private turned off later | The dish joins the public map; no post, so an old cook does not appear as news |
| Photo added later | Appears on the post after the check below |
| Chef switches to Only me | All posts hidden; back if they switch again. Cooks logged meanwhile never post |

The log form's "only you see it" under Photo becomes "followers see it" or "only you see it", following the switch.

### Safety

- **Photos** on public cooks are checked by a small Claude model before others see them: is it food or a kitchen, and safe to
  show. Until it passes, others see the sprite version. A refused photo stays visible to its owner only. The calls count against the
  existing daily and monthly AI spending caps, under a new `ai_calls` kind, `photo`. If the cap is reached the photo waits.
- **Notes and names** use the existing length and character limits, are always shown as text, and links in them are not clickable.
- **Block:** neither sees the other's map, posts, likes or name in search; follows end both ways.
- **Report** on any post or profile: goes into the admin queue, where Jonny can hide the post or the chef. Three different reporters
  hide a post until he looks.
- **Limits per day:** 100 follows, 500 likes, 200 saves, 20 reports.

## 4. Recaps

Beli's yearly Plated works because of three things: a wall of the person's own photos, one dry paragraph made from their real
data, and an invitation with their name on every picture. Ours is monthly, uses the same three, and adds the map.

A recap opens on the 1st for the month before, if it has at least three dated cooks. It plays as five full-screen pictures, tapped through,
each with Share. It stays under Yours, and is worked out from the log each time, so nothing is stored.

1. **Calendar.** A wall calendar on a checked cloth. Each day cooked shows its photo, or the sprite on the land's colour; "+1" for more
   dishes that day. Below: most cooks in a day, and your usual day.
2. **Lands.** The real map with a dotted route through the lands in the order first cooked, and up to six photo cards with counts and a "New"
   tag. More than six: the top five and "and 3 more".
3. **Dish of the month.** Most cooked this month, then most liked, then with a photo, then newest. Its best photo full width, a postcard
   below with three facts.
4. **Letter.** The photo wall behind a typed letter.
5. **Scrapbook.** Up to five photos taped to a page, stickers of other dishes, and the totals: cooks, dishes, lands, stars. This is
   the picture to post if only one is posted, so it opens first in the share sheet.

**Choosing photos:** liked most first, then one per dish, then one per land. A star on any photo in the recap swaps it. **Few photos:** below
three, the wall, scrapbook and land cards use sprites on coloured tiles, and the recap offers to add photos to cooks.

**The letter** is filled in from written lines, not by an AI, so it cannot invent a fact. About 40 lines, each with a condition ("only if one
dish was cooked three times or more") and two or three wordings. It picks five to seven, most unusual first, and does not repeat a line from the last
two months. Dry and plain, no puns. Example:

> Hello from December. I cooked 19 times. Three of those were doenjang jjigae, so if you came over, you had doenjang jjigae.
> Sunday the 13th was the big one, with three dishes. Then I took two days off. I opened the gochugaru 9 times and the
> oyster sauce once. Back in January, Jonny.

Jonny approves the lines before they ship. Other chefs are named only if they are public and follow back.

**Private cooks** count in your own recap but are left out of every picture until "Include private cooks" is turned on.

**Year in review** (opens December 27, first for 2027): the same five for the year, with twelve small month pages in place of the calendar, plus two:
**Five moments** (first land, biggest day, a fifth star) and **Pen pals**, up to nine chefs around a table by likes and dishes cooked after each other.

## How it is built

**Database** (one migration per step). New tables have row-level security on and no client access at all; every read goes through the server.

| Table or column | Holds |
|---|---|
| `cooks.private` | boolean, default false |
| `profiles.visibility`, `profiles.show_home` | `public` or `private` (default `private`); boolean, default false |
| `posts` | id, cook (unique, deleted with it), player, dish, created_at, award keys this cook earned, after_post, photo state (`none`, `waiting`, `ok`, `refused`), hidden_at |
| `follows`, `blocks` | the two players, created_at |
| `likes`, `saves` | post or dish, player, created_at |
| `reports` | post or profile, reporter, reason, resolved_at |
| `post_seen` | player, last seen post time |

Posts keep award keys such as `star:korean:4`, never XP or coin values. Stars on a card are read from the chef's save when shown.

**Server.** One new function, `web/api/social.ts`, with rewrites for its routes, like `admin.ts`. There are 10 functions today and Vercel's free plan has
refused deployments with more than 12. It serves the public chef, posts, feed, follow, like, save, block, report, link page and preview picture.
- The link page returns the built `index.html` with the title, description and preview tags for that chef or post, and "noindex".
- The public chef response is cached 60 seconds at Vercel's edge, so going private takes up to a minute.
- Previews are drawn as plain pixels with the existing PNG writer, map crops made ahead by a new tool (one per cuisine, in full colour), and the pixel font
  exported as bitmaps. The feed's land pictures use the same crops, because a visitor's own map shows uncharted lands grey.
- Photos are sent as links that expire after an hour, made only for posts the caller may see.

**Browser.** The map modules read the player once at load, so a visit is a page load with a different player: `player.ts` gains `visiting`, set from the address, and a
separate `viewer` for who is signed in. While visiting, `signedIn` is false for the map's owner, which already hides logging, quests and the shop. `terrain.png`,
`info.png` and `bloom.png`, and Vite's own `base: './'`, are relative to the page and must become absolute, or `/@name/<post>` cannot find them. The site then only
works from the root of a domain, which is how it is hosted. Sign-in must return to the same address.

New strict modules: `postcard.ts` (layout and drawing), `sharesheet.ts`, `visit.ts`, `post.ts` (the page), `mailboats.ts`, `recap.ts` and `recapart.ts`; pure ones in
`game/`: `recap.ts` (facts from the log) and `letter.ts`. The public save is one pure function, `publicSave`, beside the rules, so what is left out is tested in one place.

`RULES_VERSION` does not change: no score changes.

## Steps

Each is its own pull request, shown with screenshots and confirmed before the next.

1. **Public map.** Visibility question, `cooks.private` and its switch, `/@name`, link previews.
2. **Share cards.** Postcard, its three relatives, share sheet, the place-name list for approval.
3. **Post page.** Posts, feed, follow, like, save, "After", boats, photo check, block, report.
4. **Monthly recap.** Five pictures and the letter lines for approval. Year in review later in 2027.

## Checks

- Unit: `publicSave` never contains a private cook, coin, pin or note (tested by listing every key allowed); every row of the posting table; block and Only me on
  every route; limits; recap facts for months with 0, 3 and 60 cooks and for time zones around midnight; no letter line can appear without its facts.
- Screens: card in both sizes for the longest dish name, no native name, no note, a tall and a wide photo, one and four flag colours; a
  visit at phone and computer size, signed in and out; recap with no photos, three and thirty.
- By hand, with Jonny: share to Instagram from a real phone; a link pasted into iMessage, Instagram and Discord.

## Needs Jonny

- A real phone test. The map's speed on phones is still unmeasured, and most visitors will arrive on one.
- Before inviting others: a check that Google sign-in is open to everyone and not only listed testers, and a short privacy page.
- Optional: a domain of his own. The address appears in every caption, and `flavor-atlas-taupe.vercel.app` is long.
