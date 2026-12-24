// Which cooks become postcards, and what is written on them. Spec: the table "When a cook posts" in
// docs/superpowers/specs/2026-12-23-sharing-design.md.
import { localDay } from '../../src/game/publicPost.js';
import { levelFor } from '../../src/game/tables.js';
import type { CookRow, Profile, ProgressRow, Store } from './store.js';

/** Takes part: public, or private with followers they accept. Who sees them is `openTo` in feed.ts. */
export const isChef = (p: Profile | null | undefined): p is Profile & { chefName: string; username: string } =>
  !!p && p.visibility !== null && !p.hiddenAt && !!p.chefName && !!p.username;

const SHOWN = new Set(['cook', 'staple', 'cuisine', 'star']);
/** What a cook earned, as keys the card words itself: never a point value. */
export function earnedBy(before: ProgressRow | null, after: ProgressRow): string[] {
  const had = new Set(before?.awards ?? []), keys = after.awards.filter(k => !had.has(k) && SHOWN.has(k.split(':')[0]));
  // a cook past the daily five, or one that paid nothing, has no line
  if (!keys.some(k => k.startsWith('cook:'))) return [];
  const rank = levelFor(after.xp).rank;
  return rank !== levelFor(before?.xp ?? 0).rank ? [...keys, `rank:${rank}`] : keys;
}

/** Makes the postcard of a cook that was just saved, if it gets one; true when followers can see it now. A failure here never loses the cook. */
export async function postFor(s: Store, cook: CookRow, status: string, before: ProgressRow | null, after: ProgressRow, now: string): Promise<boolean> {
  try {
    if (cook.imported || cook.cookedAt === null || cook.utcOffset === null) return false;
    const saved = (await s.saves(cook.player)).find(x => x.dish === cook.dish);
    if (saved) await s.unsaveDish(cook.player, cook.dish);
    // private, or dated before the day it is logged
    if (cook.private || localDay(cook.cookedAt, cook.utcOffset) !== localDay(now, cook.utcOffset)) return false;
    if (!isChef(await s.profile(cook.player))) return false;
    const live = status === 'live';
    await s.insertPost({
      cook: cook.id, player: cook.player, dish: cook.dish, createdAt: now, postedAt: live ? now : null,
      earned: live ? earnedBy(before, after) : [], nth: after.dishes[cook.dish]?.cooks ?? 1, after: saved?.post ?? null,
    });
    return live;
  } catch (e) {
    console.error('no postcard for cook', cook.id, e);
    return false;
  }
}

/** Sends the postcards that waited for a dish, once it is on the atlas; removes them when it was turned down. */
export async function releasePosts(s: Store, player: string, dish: string, before: ProgressRow | null, after: ProgressRow, now: string): Promise<void> {
  const held = (await s.postsOfDish(player, dish)).filter(p => p.postedAt === null);
  if (!held.length) return;
  const status = (await s.dishes([dish]))[0]?.status;
  if (status === 'pending') return;
  if (status !== 'live') { for (const p of held) await s.deletePost(p.cook); return; }
  const cooks = (await s.cooks(player)).filter(c => c.dish === dish).sort((a, b) => (a.cookedAt ?? '').localeCompare(b.cookedAt ?? ''));
  const earned = earnedBy(before, after);
  for (const [i, p] of held.entries()) {
    const nth = Math.max(1, cooks.findIndex(c => c.id === p.cook) + 1);
    // each card keeps its own cook; what the dish brought beyond that goes on the first
    const own = earned.filter(k => (k.startsWith(`cook:${dish}:`) ? k === `cook:${dish}:${nth}` : i === 0));
    // a millisecond apart, so a page of the feed can start between them
    await s.patchPost(p.id, { postedAt: new Date(Date.parse(now) + i).toISOString(), nth, earned: own });
  }
}
