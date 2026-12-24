// The Post page: what a signed-in chef sees of others and does there. Every answer goes through `openTo`, so private,
// hidden and blocked chefs look the same as chefs who do not exist.
import { personOf, publicPost, type Person, type PostView } from '../../src/game/publicPost.js';
import type { Result } from './handlers.js';
import { photoState } from './photoCheck.js';
import { isOpenChef } from './posts.js';
import { recompute } from './progress.js';
import type { PostRow, Profile, SocialAct, Store } from './store.js';

export const PAGE = 20;
/** How often a player may do each of these in a day: far above real use. */
export const ACTS: Record<SocialAct, number> = { follows: 100, likes: 500, saves: 200, reports: 20 };
/** Different chefs whose reports hide a postcard until an admin has looked. */
export const REPORTS_HIDE = 3;
export const REASONS = ['photo', 'words', 'person', 'other'];

const USERNAME = /^[a-z0-9_]{3,20}$/, PREFIX = /^[a-z0-9_]{2,20}$/, ID = /^[a-z0-9_]{1,64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ok = (body: unknown): Result => ({ status: 200, body });
const err = (status: number, error: string): Result => ({ status, body: { error } });
const NO_CHEF = err(404, 'no chef here'), NO_POST = err(404, 'that postcard is gone');
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
type OpenChef = Profile & { chefName: string; username: string };

/** Which of these chefs `uid` may see: open to others, and no block either way. */
async function openTo(s: Store, uid: string, ids: string[]): Promise<Map<string, OpenChef>> {
  if (!ids.length) return new Map();
  const [people, blocks] = await Promise.all([s.profilesById([...new Set(ids)]), s.blocks(uid)]), no = new Set([...blocks.mine, ...blocks.theirs]);
  return new Map(people.flatMap(p => (isOpenChef(p) && !no.has(p.id) ? [[p.id, p] as const] : [])));
}
async function chefNamed(s: Store, uid: string, name: unknown): Promise<OpenChef | null> {
  const u = typeof name === 'string' ? name.toLowerCase() : '';
  if (!USERNAME.test(u)) return null;
  const p = await s.profileByUsername(u);
  return p && p.id !== uid ? (await openTo(s, uid, [p.id])).get(p.id) ?? null : null;
}
/** A shown postcard of another chef this player may see. */
async function postSeen(s: Store, uid: string, id: unknown): Promise<PostRow | null> {
  if (typeof id !== 'string' || !UUID.test(id)) return null;
  const [p] = await s.postsById([id]);
  return p && p.postedAt && !p.hiddenAt && p.player !== uid && (await openTo(s, uid, [p.player])).has(p.player) ? p : null;
}
const spent = async (s: Store, uid: string, act: SocialAct, now: string) =>
  (await s.actsSince(uid, act, new Date(Date.parse(now) - 24 * 3600_000).toISOString())) >= ACTS[act];
const TOO_MANY = err(429, 'that is enough for today');

async function peopleOf(s: Store, chefs: OpenChef[]): Promise<Map<string, Person>> {
  const xp = new Map((await s.standings(chefs.map(c => c.id))).map(x => [x.player, x.xp]));
  return new Map(chefs.map(c => [c.id, personOf(c, xp.get(c.id) ?? 0)]));
}

/** Postcards as `uid` sees them; the ones they may not see are left out. */
async function viewsOf(s: Store, uid: string, posts: PostRow[]): Promise<PostView[]> {
  if (!posts.length) return [];
  const [cooks, dishes, likes, saves, following, sources] = await Promise.all([
    s.cooksById(posts.map(p => p.cook)), s.dishes([...new Set(posts.map(p => p.dish))]), s.likesOf(posts.map(p => p.id)), s.saves(uid), s.following(uid),
    s.postsById(posts.flatMap(p => p.after ?? [])),
  ]);
  const follows = new Set(following.map(f => f.player)), mine = new Set(posts.filter(p => p.player === uid).map(p => p.id));
  // your own card names everyone who liked it, any other only chefs you follow
  const named = likes.filter(l => l.player !== uid && (mine.has(l.post) || follows.has(l.player)));
  const open = await openTo(s, uid, [...posts.map(p => p.player), ...sources.map(p => p.player), ...named.map(l => l.player)]);
  const me = await s.profile(uid);
  const authors = [...new Set(posts.map(p => p.player))].flatMap(id => (id === uid ? (me ? [me as OpenChef] : []) : open.get(id) ?? []));
  const standing = new Map((await s.standings(authors.map(a => a.id))).map(x => [x.player, x]));
  const cookOf = new Map(cooks.map(c => [c.id, c])), dishOf = new Map(dishes.filter(d => d.status === 'live').map(d => [d.id, d]));
  const links = await s.photoLinks(posts.flatMap(p => { const c = cookOf.get(p.cook); return c?.photo && photoState(p, c) === 'ok' ? [c.photo] : []; }));
  const kept = new Set(saves.map(x => x.dish));
  return posts.flatMap((post): PostView[] => {
    const cook = cookOf.get(post.cook), dish = dishOf.get(post.dish), chef = authors.find(a => a.id === post.player);
    if (!cook || cook.private || !dish || !chef) return [];
    const st = standing.get(chef.id), src = sources.find(x => x.id === post.after), from = src && !src.hiddenAt ? open.get(src.player) : undefined, on = likes.filter(l => l.post === post.id);
    return [publicPost({
      post, cook, dish, chef: personOf(chef, st?.xp ?? 0), stars: st?.cuisines[dish.cuisines[0]]?.stars ?? 0,
      photo: cook.photo && photoState(post, cook) === 'ok' ? links.get(cook.photo) ?? null : null,
      likes: on.length, liked: on.some(l => l.player === uid), likers: named.filter(l => l.post === post.id).flatMap(l => open.get(l.player)?.chefName ?? []),
      saved: kept.has(dish.id), after: from ? { name: from.chefName, username: from.username } : null, mine: post.player === uid,
    })];
  });
}

const beforeOf = (x: string | null) => (x && !Number.isNaN(Date.parse(x)) ? new Date(x).toISOString() : null);
/** The start of the next page, or null at the end. */
const next = (posts: PostRow[]) => (posts.length === PAGE ? posts[PAGE - 1].postedAt : null);

/** GET feed?before= : postcards of the chefs you follow, newest first. */
export async function getFeed(s: Store, uid: string, before: string | null): Promise<Result> {
  const following = await s.following(uid), open = await openTo(s, uid, following.map(f => f.player));
  const posts = open.size ? await s.postsBy([...open.keys()], beforeOf(before), PAGE) : [];
  return ok({ posts: await viewsOf(s, uid, posts), next: next(posts), following: open.size });
}

/** GET mine?before= : your own postcards, and those of chefs who cooked something they saved from you. */
export async function getMine(s: Store, uid: string, before: string | null): Promise<Result> {
  const from = beforeOf(before), posts = await s.postsBy([uid], from, PAGE), views = await viewsOf(s, uid, posts);
  if (from) return ok({ posts: views, next: next(posts) });
  const [after, me] = await Promise.all([s.postsAfter(uid, 10), s.profile(uid)]);
  return ok({ posts: views, next: next(posts), after: (await viewsOf(s, uid, after)).filter(v => !v.mine), open: isOpenChef(me) });
}

/** GET mail: what is new since the last look, the saved dishes and your own numbers. Asked after the map is up. */
export async function getMail(s: Store, uid: string): Promise<Result> {
  const [seen, following, followers, saves] = await Promise.all([s.seenAt(uid), s.following(uid), s.followers(uid), s.saves(uid)]), since = seen ?? '1970-01-01T00:00:00.000Z';
  const fresh = followers.filter(f => f.at > since), open = await openTo(s, uid, [...following, ...fresh].map(f => f.player));
  const chefs = following.map(f => f.player).filter(id => open.has(id));
  const posts = chefs.length ? await s.countPosts(chefs, since) : 0;
  return ok({ posts, followers: fresh.filter(f => open.has(f.player)).length, saved: await savedOf(s, uid, saves), counts: { followers: followers.length, following: following.length } });
}
async function savedOf(s: Store, uid: string, saves: Awaited<ReturnType<Store['saves']>>) {
  if (!saves.length) return [];
  const [dishes, posts] = await Promise.all([s.dishes(saves.map(x => x.dish)), s.postsById(saves.flatMap(x => x.post ?? []))]), open = await openTo(s, uid, posts.map(p => p.player));
  return saves.flatMap(x => {
    const d = dishes.find(y => y.id === x.dish && y.status === 'live'), from = open.get(posts.find(p => p.id === x.post)?.player ?? '');
    return d ? [{ id: d.id, name: d.name, native: d.native, land: d.cuisines[0], from: from ? from.chefName : null }] : [];
  });
}

/** GET posted/<dish>: which of your cooks of a dish have a postcard. */
export async function getPosted(s: Store, uid: string, dish: string): Promise<Result> {
  return ID.test(dish) ? ok({ cooks: (await s.postsOfDish(uid, dish)).map(p => p.cook) }) : err(404, 'no such dish');
}

/** POST seen */
export async function postSeenNow(s: Store, uid: string, now: string): Promise<Result> {
  await s.setSeen(uid, now);
  return ok({ ok: true });
}

/** GET chefs?q= : open chefs whose username starts with this. */
export async function getChefs(s: Store, uid: string, q: string | null): Promise<Result> {
  const start = (q ?? '').trim().replace(/^@/, '').toLowerCase();
  if (!PREFIX.test(start)) return ok({ chefs: [] });
  const found = (await s.chefsStarting(start, 12)).filter(p => p.id !== uid), open = await openTo(s, uid, found.map(p => p.id)), people = await peopleOf(s, [...open.values()]);
  const follows = new Set((await s.following(uid)).map(f => f.player));
  return ok({ chefs: found.flatMap(p => { const x = people.get(p.id); return x ? [{ ...x, follows: follows.has(p.id) }] : []; }).slice(0, 8) });
}

/** GET people: your lists, which nobody else can read. */
export async function getPeople(s: Store, uid: string): Promise<Result> {
  const [following, followers, blocks] = await Promise.all([s.following(uid), s.followers(uid), s.blocks(uid)]);
  const open = await openTo(s, uid, [...following, ...followers].map(f => f.player)), people = await peopleOf(s, [...open.values()]), mine = new Set(following.map(f => f.player));
  const list = (of: { player: string }[]) => of.flatMap(f => { const p = people.get(f.player); return p ? [{ ...p, follows: mine.has(f.player) }] : []; });
  return ok({ following: list(following), followers: list(followers), blocked: (await s.profilesById(blocks.mine)).flatMap(p => (p.username ? [{ name: p.chefName ?? p.username, username: p.username }] : [])) });
}

/** GET look/<name>: how you and the chef whose map you are on stand. */
export async function getLook(s: Store, uid: string, name: string): Promise<Result> {
  const p = USERNAME.test(name.toLowerCase()) ? await s.profileByUsername(name.toLowerCase()) : null;
  if (!p || !isOpenChef(p)) return NO_CHEF;
  if (p.id === uid) return ok({ me: true, follows: false, blocked: false });
  const [blocks, following] = await Promise.all([s.blocks(uid), s.following(uid)]);
  if (blocks.theirs.includes(p.id)) return NO_CHEF;
  return ok({ me: false, follows: following.some(f => f.player === p.id), blocked: blocks.mine.includes(p.id) });
}

/** POST follow { name, on } */
export async function postFollow(s: Store, uid: string, body: unknown, now: string): Promise<Result> {
  if (!isObj(body) || typeof body.on !== 'boolean') return err(400, 'expected { name, on }');
  if (!body.on) {
    const p = typeof body.name === 'string' ? await s.profileByUsername(body.name.toLowerCase()) : null;
    if (p) await s.unfollow(uid, p.id);
    return ok({ follows: false });
  }
  const p = await chefNamed(s, uid, body.name);
  if (!p) return NO_CHEF;
  if (await spent(s, uid, 'follows', now)) return TOO_MANY;
  await s.follow(uid, p.id, now);
  return ok({ follows: true });
}

/** POST like { post, on }. The first like of a postcard pays, whatever happens to it later. */
export async function postLike(s: Store, uid: string, body: unknown, now: string): Promise<Result> {
  if (!isObj(body) || typeof body.on !== 'boolean') return err(400, 'expected { post, on }');
  const p = await postSeen(s, uid, body.post);
  if (!p) return NO_POST;
  if (!body.on) { await s.unlike(uid, p.id); return ok({ liked: false, coins: 0 }); }
  if (await spent(s, uid, 'likes', now)) return TOO_MANY;
  if (!(await s.like(uid, p.id, now))) return ok({ liked: true, coins: 0 });
  const before = (await s.progress(uid))?.awards ?? [], progress = await recompute(s, uid, now, undefined, { like: true });
  const count = (keys: string[]) => keys.filter(k => k.startsWith('like:')).length;
  return ok({ liked: true, coins: count(progress.awards) - count(before), progress });
}

/** POST save { post } or { dish, on: false } */
export async function postSave(s: Store, uid: string, body: unknown, now: string): Promise<Result> {
  if (!isObj(body)) return err(400, 'expected { post } or { dish, on: false }');
  if (body.on === false) {
    if (typeof body.dish !== 'string' || !ID.test(body.dish)) return err(400, 'expected { dish, on: false }');
    await s.unsaveDish(uid, body.dish);
  } else {
    const p = await postSeen(s, uid, body.post);
    if (!p) return NO_POST;
    if (await spent(s, uid, 'saves', now)) return TOO_MANY;
    await s.saveDish(uid, p.dish, p.id, now);
  }
  return ok({ saved: await savedOf(s, uid, await s.saves(uid)) });
}

/** POST block { name, on }: ends the follows both ways, and neither sees the other's cards from then on. */
export async function postBlock(s: Store, uid: string, body: unknown, now: string): Promise<Result> {
  if (!isObj(body) || typeof body.on !== 'boolean' || typeof body.name !== 'string') return err(400, 'expected { name, on }');
  const p = await s.profileByUsername(body.name.toLowerCase());
  if (!p || p.id === uid) return NO_CHEF;
  if (body.on) await s.block(uid, p.id, now); else await s.unblock(uid, p.id);
  return ok({ blocked: body.on });
}

/** POST report { post, reason } or { name, reason } */
export async function postReport(s: Store, uid: string, body: unknown, now: string): Promise<Result> {
  if (!isObj(body) || typeof body.reason !== 'string' || !REASONS.includes(body.reason)) return err(400, 'expected { post or name, reason }');
  const post = body.post !== undefined ? await postSeen(s, uid, body.post) : null, chef = post || body.post !== undefined ? null : await chefNamed(s, uid, body.name);
  if (!post && !chef) return body.post !== undefined ? NO_POST : NO_CHEF;
  if (await spent(s, uid, 'reports', now)) return TOO_MANY;
  await s.report({ reporter: uid, post: post?.id ?? null, chef: chef?.id ?? null, reason: body.reason, createdAt: now });
  if (post && new Set((await s.openReports({ post: post.id })).map(r => r.reporter)).size >= REPORTS_HIDE) await s.patchPost(post.id, { hiddenAt: now });
  return ok({ ok: true });
}

/** The follower numbers on a public profile. */
export async function countsFor(s: Store, chef: string): Promise<{ followers: number; following: number }> {
  const [a, b] = await Promise.all([s.followers(chef), s.following(chef)]);
  return { followers: a.length, following: b.length };
}
