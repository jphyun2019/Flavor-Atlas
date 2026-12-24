# Sharing: postcards, public maps, following and recaps

> 2026-12-23, after step 3: Jonny asked for two kinds of profile. Public: anyone sees the map and follows, no blocking.
> Private: only followers the chef accepted see the map and postcards, and the chef can block. Where this spec says
> "only me" or lets every chef block, this note goes first.

Status: approved by Jonny on 2026-12-23, except the look of the monthly recap (redrawn, waiting for him). Phase 8 of PLAN.md, widened by him on 2026-12-23.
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
logging because others watch; or if likes become a way to farm gold.

## Decided with Jonny

- Cooks post automatically, with a "keep private" switch when logging.
- Everything already logged, photos included, stays out of the feed.
- Order: public profile, share cards, following with feed and likes, recaps.
- The look is postcards.
- The monthly recap uses photos and learns from Beli's Plated. The five pictures below are proposed, not yet approved.
- Private cooks count on the public map and only stay out of the feed.
- Imports and backlogged cooks never go in the feed.
- Each like gives the player who likes 1 gold.
- No short explaining subtitles on the pictures.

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

**What never leaves the server:** email, exact home pin, coins, quests, bounties, courses, pantry, which cooks are private, notes and
photos of cooks that were not posted, who they follow.

- **Private cooks count.** The public map is the chef's real map: a private cook adds its dish and its stars there. Its note, photo and
  date are never sent, and it never becomes a postcard.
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

**Gold for liking.** Liking a postcard gives the liker 1 gold, through the rules module as the award `like:<post>`, so liking the same card again
pays nothing and an unlike takes nothing back. At most 20 gold a day come from likes (Claude's limit, told to Jonny), and liking your own card is not possible.
Being liked, followed, saved or visited gives nothing. No XP or stars come from any of it. Follow, like and save work from level 1.

### When a cook posts

| Case | What happens |
|---|---|
| Normal cook, chef public | Posts when logged |
| "Keep private" on | Never posts. The switch is on the log form and later on the dish card, and remembers nothing: each cook starts as public |
| Imported, or dated before the day it is logged | Never posts, also when dated yesterday |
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

Beli's yearly Plated works because it is built from the person's own photos and real data, with their name on every picture. Ours is monthly, does the
same, and adds the map.

A recap opens on the 1st for the month before, if it has at least three dated cooks. It plays as five full-screen pictures, tapped through,
each with Share. It stays under Yours, and is worked out from the log each time, so nothing is stored.

Printed things in the style of receipts, packets and posters were built first and read as "random canva designs" (Jonny, 2026-12-23), so each picture is
now a place in the game, made of the map's own houses, boats, animals, trees and wood, with the lettering on the same pixels. The words are the words
a sign there would carry. No headlines about the data, no one-line comments.

1. **Wall calendar.** On the wooden wall of the kitchen. Tin strip and nail, the most cooked land's map as its picture, and each cook's plate cut out and placed on its day. Several cooks in a day overlap. Cooks without a photo use the drawn dish.
2. **Road atlas page.** The real map with grid letters, folds, the route in the order lands were first cooked, plates tied to their lands by string, and far lands in an inset box. Below, the index: every dish under its land, with its count and map square. More than about 16 dishes: the most cooked of each land, then "and 4 more".
3. **Market stall.** The most cooked dish on a stall in its land: native name on the sign with the land's stars and flag, awning in the flag's colours, the plate on the counter, its ingredients in crates, the count and dates on a slate, houses and trees of that land behind. Ties: most liked, then with a photo, then newest. A dish without a native name uses its name.
4. **Pantry.** Shelves with up to 16 signature ingredients, more jars of what was used more, a paper tag with each name and count. Below on the counter a slate with the totals (cooks, dishes, lands, new stars) and three plates. With few ingredients a window looks out on the land cooked most.
5. **Picnic.** Up to nine plates on a checked cloth in a meadow, with the trees of the land cooked most; the cloth changes with the month.

**Cutting out plates.** The AI photo check (step 3) also returns where the plate or pot sits, as an ellipse, stored with the photo's state. The browser cuts along it.
In the mockups the ellipses were set by hand, so **try this on 20 real photos before building the recap**. When there is no clear plate, the photo is used as a
square print with a white edge in the same place. Private photos are not sent to the check, so in the chef's own recap they are square prints.

**Choosing photos:** liked most first, then one per dish, then one per land. The player is not asked to pick. **Few photos:** sprites fill in, and
with none the picnic and stall use large sprites. The recap offers to add photos to cooks.

**Private cooks** are never in a recap, and there is no choice about it: the server leaves them out (Jonny, 2026-12-23).

**Year in review** (opens December 27, first for 2027): the same five for the year, with twelve small month pages in place of the calendar, plus two:
**Moments**, a trail over an island from a tent to a farmhouse with a stop for each (first cook, first new land, highest star, busiest day, most liked cook),
and **Chefs**, up to nine public chefs sailing into the player's harbor at sunset, the closest by likes and dishes cooked after each other in front.

## How it is built

**Database** (one migration per step). New tables have row-level security on and no client access at all; every read goes through the server.

| Table or column | Holds |
|---|---|
| `cooks.private` | boolean, default false |
| `profiles.visibility`, `profiles.show_home` | `public`, `private` or null (not asked yet, treated as private); boolean, default false |
| `posts` | id, cook (unique, deleted with it), player, dish, created_at, award keys this cook earned, after_post, photo state (`none`, `waiting`, `ok`, `refused`), hidden_at |
| `follows`, `blocks` | the two players, created_at |
| `likes`, `saves` | post or dish, player, created_at |
| `reports` | post or profile, reporter, reason, resolved_at |
| `post_seen` | player, last seen post time |

Posts keep award keys such as `star:korean:4`, never XP or coin values. Stars on a card are read from the chef's save when shown.

**Server.** One new function, `web/api/social.ts`, with rewrites for its routes, like `admin.ts`. There are 10 functions today and Vercel's free plan has
refused deployments with more than 12. It serves the public chef, posts, feed, follow, like, save, block, report, link page and preview picture.
- People get the built `index.html`. Link crawlers, told apart by their user agent, get a small page with the title, description and preview tags for that chef or post. Both carry "noindex".
- The public chef response is cached 60 seconds at Vercel's edge, so going private takes up to a minute.
- Previews are drawn as plain pixels with the existing PNG writer, map crops made ahead by a new tool (one per cuisine, in full colour), and the pixel font
  exported as bitmaps. The feed's land pictures use the same crops, because a visitor's own map shows uncharted lands grey.
- Photos are sent as links that expire after an hour, made only for posts the caller may see.

**Browser.** The map modules read the player once at load, so a visit is a page load with a different player: `player.ts` gains `visiting`, set from the address, and a
separate `viewer` for who is signed in. While visiting, `signedIn` is false for the map's owner, which already hides logging, quests and the shop. `terrain.png`,
`info.png` and `bloom.png`, and Vite's own `base: './'`, are relative to the page and must become absolute, or `/@name/<post>` cannot find them. The site then only
works from the root of a domain, which is how it is hosted. Sign-in must return to the same address.

New strict modules: `postcard.ts` (layout and drawing), `sharesheet.ts`, `visit.ts`, `post.ts` (the page), `mailboats.ts`, `recap.ts` and `recapart.ts`; pure ones in
`game/`: `recap.ts` (facts from the log). The public save is one pure function, `publicSave`, beside the rules, so what is left out is tested in one place.

`RULES_VERSION` goes up in step 3, for the gold from likes. Nothing else changes a score.

## Steps

Each is its own pull request, shown with screenshots and confirmed before the next.

1. **Public map.** Visibility question, `/@name`, link previews.
2. **Share cards.** Postcard, its three relatives, share sheet, the place-name list for approval.
3. **Post page.** `cooks.private` and its switch (private cooks count on the map, so it does nothing before there is a feed), posts, feed, follow, like, save, "After", boats, photo check, block, report.
4. **Monthly recap.** Five pictures, after the plate cutting test. Year in review later in 2027.

## Checks

- Unit: `publicSave` never contains a coin, pin, note or date, nor says which cooks are private (tested by listing every key allowed); every row of the posting table; block and Only me on
  every route; limits; recap facts for months with 0, 3 and 60 cooks and for time zones around midnight; gold from likes is paid once per card and stops at 20 a day.
- Screens: card in both sizes for the longest dish name, no native name, no note, a tall and a wide photo, one and four flag colours; a
  visit at phone and computer size, signed in and out; recap with no photos, three and thirty.
- By hand, with Jonny: share to Instagram from a real phone; a link pasted into iMessage, Instagram and Discord.

## Needs Jonny

- A real phone test. The map's speed on phones is still unmeasured, and most visitors will arrive on one.
- Before inviting others: a check that Google sign-in is open to everyone and not only listed testers, and a short privacy page.
- Optional: a domain of his own. The address appears in every caption, and `flavor-atlas-taupe.vercel.app` is long.
