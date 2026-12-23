# Public map Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Anyone with the link `/@name` can open a chef's map, if that chef said yes.

**Architecture:** One pure function, `publicSave`, turns a profile and save into what strangers may see. `web/api/social.ts` serves it, plus a small page of preview tags for link crawlers and a preview picture. On the site a visit is an ordinary page load whose player is the chef from the address.

**Tech Stack:** TypeScript, Vite, Vercel functions, Supabase, Vitest, Python (Pillow) for the crops and the font.

**Spec:** `docs/superpowers/specs/2026-12-23-sharing-design.md` (step 1)

## Changes from the spec, found while planning

- The "keep private" switch and `cooks.private` move to step 3. Private cooks count on the public map, so until there is a feed the switch would do nothing.
- People get the plain `index.html` for `/@name`; only link crawlers (matched by user agent) are sent to the function. A visit then does not wait for a function, and the function does not need to find the built page.
- `profiles.visibility` may be null, which means "not asked yet" and counts as private.

## Global Constraints

- Never sent: email, home pin, coins, quests, bounties, courses, pantry, notes, photos, dates, pending or rejected dishes.
- Only `visibility = 'public'` is public. Private, not asked and unknown names give the same 404, "No chef here".
- Vercel: at most 12 functions (11 after this). Relative imports in `web/api` and `web/src/game` end in `.js`.
- New modules are strict TypeScript. No em dashes, no explaining subtitles in the interface.
- The live migration and the merge wait for Jonny.

## Review Focus

- A chef with a home bought and "Show my home" off: no home on the map, and nothing in the answer that hints at it.
- `/@Mina` in capitals or with a trailing slash opens the same map; `/@../x` or a broken escape gives "No chef here".
- A signed-in visitor: nothing they press changes or shows their own save as the other chef's.
- A chef name with letters the preview font lacks: the picture falls back to the username.
- The database without the new columns (code deployed first): everyone is private and saving a profile still works.

---

### Task 1: What a visitor may see

**Files:** create `web/src/game/publicSave.ts`, `web/src/game/publicSave.test.ts`

**Produces:** `publicSave(p: PublicProfile, s: PublicProgress | null, live: string[], homeLand: string | null): PublicChef`, `savedFrom(c: PublicChef)` for the browser.

- [ ] Tests: the exact list of keys at every level; no home item unless shown; pending dishes left out; star total kept; a chef with no save.
- [ ] Implement, run, commit.

### Task 2: Database, profile fields, endpoint

**Files:** create `supabase/migrations/20261224010000_public_profiles.sql`, `web/api/social.ts`, `web/api/_lib/social.ts`, `web/api/_lib/social.test.ts`; modify `store.ts`, `supabaseStore.ts`, `memStore.ts`, `handlers.ts`, `http.ts`, `web/vercel.json`

**Produces:** `Profile.visibility: 'public' | 'private' | null`, `Profile.showHome: boolean`; `getChef(s, name, landAt)`; `GET /api/social/chef/<name>`, `/api/social/page/<name>`, `/api/social/card/<name>.png`; `openRoute` in `http.ts` for callers who are not signed in.

- [ ] Tests: 404 for private, unasked, unknown and malformed names; capitals; patchProfile rules for `visibility` and `showHome`; preview page escapes the name.
- [ ] Implement, run, commit.

### Task 3: Preview picture

**Files:** create `tools/export_share.py` (writes `web/public/share/<cuisine>.png`, 400 x 210, `web/public/share/lands.png`, `lands.json`, `web/api/_lib/pixelfont.ts`), `web/api/_lib/card.ts`, `card.test.ts`; modify `png.ts`

**Produces:** `decodePng(bytes)`, `encodeRgba(px, w, h)`, `chefCard(c: PublicChef, avatar: Grid | null, crop): Uint8Array`, `landAt(x, y): string | null`.

- [ ] Tests: a PNG written by us reads back the same; card is 1200 x 630; a name the font lacks uses the username; `landAt` finds Korea at Seoul and the nearest land at sea.
- [ ] Implement, look at the picture, commit.

### Task 4: Visiting on the site

**Files:** create `web/src/visit.ts`, `web/src/visit.css`; modify `player.ts`, `boot.ts`, `vite.config.ts`, `hud.ts`, `profile.ts`, `ui.ts`, `menu.ts`, `fleet.ts`, `index.html`

**Produces:** `player().visiting: { username: string; found: boolean } | null`, `player().viewer: boolean`, `visitName(path): string | null`.

- [ ] Test `visitName` on the paths in Review Focus.
- [ ] Implement: top bar, public profile page, dish book, nothing else; "No chef here"; asset paths from the root.
- [ ] Commit.

### Task 5: Asking, settings, screenshots

**Files:** modify `menu.ts`, `profile.ts`, `hud.ts`, `tools/mock_game.ts`; create `tools/shots_visit.ts`

- [ ] Question for chefs who signed up before; Everyone or Only me and Show my home in the chef form; address with Copy link on the profile; warning when the username changes.
- [ ] Screenshots at computer and phone size, signed in and out, not found, the question, the form, the profile. Look at each.
- [ ] CLAUDE.md, PLAN.md, spec. Full tests and build. Commit, pull request, check the preview deployment.
