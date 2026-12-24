// The recap of a month or a year: the player's own cooks with their photos, and what each brought. Asked only by the
// player it is about, and worked out from the log each time. What the pictures say of it is in src/game/recap.ts.
import { isPeriod, isYear, periodsOf, RECAP_MIN, type Pal, type Plate, type RecapData } from '../../src/game/recap.js';
import { localDay, type PostDish } from '../../src/game/publicPost.js';
import type { Result } from './handlers.js';
import { isChef } from './posts.js';
import { milestones } from './progress.js';
import type { CatalogDish, CookRow, Store } from './store.js';

/** More cooks than this in one recap: the newest are kept. */
const MOST = 1000;
/** Chefs on the poster of a year. */
const PALS = 9;
const dayOf = (c: CookRow): string | null => (c.imported || c.cookedAt === null || c.utcOffset === null ? null : localDay(c.cookedAt, c.utcOffset));
const dishOf = (d: CatalogDish): PostDish => ({ id: d.id, name: d.name, native: d.native, land: d.cuisines[0], flavors: d.ingredients, sprite: d.sprite });

/** The months and years this player has a recap of, private cooks aside; the page leaves out those that are not over. */
export async function recapsOf(s: Store, uid: string): Promise<{ period: string; cooks: number }[]> {
  return periodsOf((await s.cooks(uid)).flatMap(c => (c.private ? [] : dayOf(c) ?? [])));
}

/** GET recap/<YYYY-MM or YYYY>. Private cooks are left out: the pictures are made to be sent on. */
export async function getRecap(s: Store, uid: string, period: string): Promise<Result> {
  const none: Result = { status: 404, body: { error: 'no recap for that time' } };
  if (!isPeriod(period)) return none;
  const all = (await s.cooks(uid)).flatMap(c => { const day = dayOf(c); return day ? [{ c, day }] : []; }).sort((a, b) => a.c.cookedAt!.localeCompare(b.c.cookedAt!));
  const inside = all.filter(x => x.day.startsWith(period) && !x.c.private).slice(-MOST);
  const live = new Map((await s.dishes([...new Set(inside.map(x => x.c.dish))])).filter(d => d.status === 'live').map(d => [d.id, d])), cooks = inside.filter(x => live.has(x.c.dish));
  if (cooks.length < RECAP_MIN) return none;
  const [posts, marks, links] = await Promise.all([s.postsBy([uid], null, MOST), milestones(s, uid), s.photoLinks(cooks.flatMap(x => x.c.photo ?? []))]);
  const postOf = new Map(posts.map(p => [p.cook, p])), likes = await s.likesOf(cooks.flatMap(x => postOf.get(x.c.id)?.id ?? []));
  const dayOfCook = new Map(all.map(x => [x.c.id, x.day])), ids = new Set(cooks.map(x => x.c.id)), stars: Record<string, number> = {};
  // imports have no day and count as before
  for (const m of marks) if (m.stars !== null && (dayOfCook.get(m.cook) ?? '').slice(0, period.length) <= period) stars[m.land] = m.stars;
  const data: RecapData = {
    period, stars, marks: marks.filter(m => ids.has(m.cook)), dishes: Object.fromEntries([...live.values()].map(d => [d.id, dishOf(d)])),
    cooks: cooks.map(({ c, day }) => {
      const p = postOf.get(c.id);
      return { id: c.id, dish: c.dish, day, photo: c.photo ? links.get(c.photo) ?? null : null, plate: c.photo && p?.photoOk === c.photo ? p.plate : null, likes: p ? likes.filter(l => l.post === p.id).length : 0 };
    }),
    pals: isYear(period) ? await palsOf(s, uid, period) : [],
  };
  return { status: 200, body: { recap: data } };
}

/** Public chefs who liked this player's postcards of a year or cooked from them, or whose dishes the player cooked. */
async function palsOf(s: Store, uid: string, year: string): Promise<Pal[]> {
  const mine = (await s.postsBy([uid], null, MOST)).filter(p => p.postedAt!.startsWith(year)), [likes, after, from] = await Promise.all([s.likesOf(mine.map(p => p.id)), s.postsAfter(uid, 200), s.postsById(mine.flatMap(p => p.after ?? []))]);
  const by = new Map<string, { likes: number; after: number }>();
  const add = (id: string, k: 'likes' | 'after') => { if (id !== uid) { const b = by.get(id) ?? { likes: 0, after: 0 }; b[k]++; by.set(id, b); } };
  for (const l of likes) add(l.player, 'likes');
  for (const p of after) if (p.postedAt!.startsWith(year)) add(p.player, 'after');
  for (const p of mine) { const f = from.find(x => x.id === p.after); if (f) add(f.player, 'after'); }
  // the picture can go anywhere, so chefs with a private profile are left out of it
  const blocks = await s.blocks(uid), no = new Set([...blocks.mine, ...blocks.theirs]);
  const chefs = (await s.profilesById([...by.keys()])).flatMap(p => (isChef(p) && p.visibility === 'public' && !no.has(p.id) ? [p] : []));
  const top = chefs.map(p => ({ p, ...by.get(p.id)! })).sort((a, b) => b.likes + 3 * b.after - a.likes - 3 * a.after || a.p.username.localeCompare(b.p.username)).slice(0, PALS);
  const icons = new Map((await s.dishes(top.flatMap(x => x.p.avatarDish ?? []))).filter(d => d.status === 'live').map(d => [d.id, dishOf(d)]));
  return top.map(({ p, likes: n, after: k }) => ({ name: p.chefName, username: p.username, avatar: icons.get(p.avatarDish ?? '') ?? null, likes: n, after: k }));
}

/** Reads a plate as the photo check answers it: its edges in percent of the picture. Null when it is not a whole plate. */
export function plateOf(x: unknown): Plate | null {
  const b = x as Record<'left' | 'right' | 'top' | 'bottom', unknown> | null, v = [b?.left, b?.right, b?.top, b?.bottom];
  if (!v.every((n): n is number => typeof n === 'number' && Number.isFinite(n) && n >= -2 && n <= 102)) return null;
  const [l, r, t, d] = v.map(n => Math.min(100, Math.max(0, n)) / 100), rx = (r - l) / 2, ry = (d - t) / 2;
  if (rx < 0.12 || ry < 0.1) return null;
  return [l + rx, t + ry, rx, ry].map(n => Math.round(n * 1000) / 1000) as Plate;
}
