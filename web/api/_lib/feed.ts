// The Post page: what a signed-in chef sees of others and does there. Every answer goes through `known` (chefs
// this player may find and ask) or `openTo` (chefs whose map and postcards they may see). Hidden and blocked chefs
// look the same as chefs who do not exist.
import { personOf, publicPost, type MailBoat, type Person, type PostView } from '../../src/game/publicPost.js';
import { SHOP_PRICE } from '../../src/game/tables.js';
import { kindOf } from '../../src/game/shop.js';
import type { Result } from './handlers.js';
import { photoState } from './photoCheck.js';
import { isChef } from './posts.js';
import { recapsOf } from './recap.js';
import { recompute } from './progress.js';
import { pageOf } from './social.js';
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

/** The blocks that count now. Blocking belongs to private profiles: a chef's blocks rest while their profile is public. */
async function blocksOf(s: Store, uid: string): Promise<{ mine: string[]; theirs: string[] }> {
  const all = await s.blocks(uid);
  if (!all.mine.length && !all.theirs.length) return all;
  const closed = new Set((await s.profilesById([uid, ...all.theirs])).filter(p => p.visibility === 'private').map(p => p.id));
  return { mine: closed.has(uid) ? all.mine : [], theirs: all.theirs.filter(id => closed.has(id)) };
}
/** Which of these chefs `uid` may find by name, ask to follow and see in a list: no block either way. */
async function known(s: Store, uid: string | null, ids: string[]): Promise<Map<string, OpenChef>> {
  if (!ids.length) return new Map();
  const [people, blocks] = await Promise.all([s.profilesById([...new Set(ids)]), uid ? blocksOf(s, uid) : { mine: [], theirs: [] }]), no = new Set([...blocks.mine, ...blocks.theirs]);
  return new Map(people.flatMap(p => (isChef(p) && !no.has(p.id) ? [[p.id, p] as const] : [])));
}
/** Which of these chefs let `uid` see their map and postcards: public ones, and private ones who accepted them. Null is anyone with a link. */
async function openTo(s: Store, uid: string | null, ids: string[]): Promise<Map<string, OpenChef>> {
  const all = await known(s, uid, ids);
  if (![...all.values()].some(p => p.visibility !== 'public')) return all;
  const follows = new Set(uid ? (await s.following(uid)).map(f => f.player) : []);
  return new Map([...all].filter(([id, p]) => p.visibility === 'public' || follows.has(id)));
}
async function chefNamed(s: Store, uid: string, name: unknown): Promise<OpenChef | null> {
  const u = typeof name === 'string' ? name.toLowerCase() : '';
  if (!USERNAME.test(u)) return null;
  const p = await s.profileByUsername(u);
  return p && p.id !== uid ? (await known(s, uid, [p.id])).get(p.id) ?? null : null;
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

/** Postcards as `uid` sees them (null: someone signed out); the ones they may not see are left out. */
async function viewsOf(s: Store, uid: string | null, posts: PostRow[]): Promise<PostView[]> {
  if (!posts.length) return [];
  const [cooks, dishes, likes, saves, following, sources] = await Promise.all([
    s.cooksById(posts.map(p => p.cook)), s.dishes([...new Set(posts.map(p => p.dish))]), s.likesOf(posts.map(p => p.id)), uid ? s.saves(uid) : [], uid ? s.following(uid) : [],
    s.postsById(posts.flatMap(p => p.after ?? [])),
  ]);
  const follows = new Set(following.map(f => f.player)), mine = new Set(posts.filter(p => p.player === uid).map(p => p.id));
  // your own card names everyone who liked it, any other only chefs you follow
  const named = likes.filter(l => l.player !== uid && (mine.has(l.post) || follows.has(l.player)));
  const [open, people] = await Promise.all([openTo(s, uid, [...posts, ...sources].map(p => p.player)), known(s, uid, named.map(l => l.player))]);
  const me = uid ? await s.profile(uid) : null;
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
      likes: on.length, liked: on.some(l => l.player === uid), likers: named.filter(l => l.post === post.id).flatMap(l => people.get(l.player)?.chefName ?? []),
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

/** One postcard by its link, or null: gone, hidden, or of a chef `uid` may not see (null: someone signed out). */
export async function onePost(s: Store, uid: string | null, id: string): Promise<PostView | null> {
  if (!UUID.test(id)) return null;
  const [p] = await s.postsById([id]);
  return p && p.postedAt && !p.hiddenAt ? (await viewsOf(s, uid, [p]))[0] ?? null : null;
}
/** GET view/<id> */
export async function getView(s: Store, uid: string, id: string): Promise<Result> {
  const post = await onePost(s, uid, id);
  return post ? ok({ post }) : NO_POST;
}

/** Chefs whose newest postcard you have not seen, for the boats that bring them: at most three. */
const BOATS = 3;
async function boatsOf(s: Store, open: Map<string, OpenChef>, since: string): Promise<MailBoat[]> {
  const fresh = (await s.postsBy([...open.keys()], null, PAGE)).filter(p => p.postedAt! > since);
  const first = fresh.filter((p, i) => fresh.findIndex(q => q.player === p.player) === i).slice(0, BOATS);
  if (!first.length) return [];
  const dishes = await s.dishes(first.map(p => p.dish));
  return (await Promise.all(first.map(async (p): Promise<MailBoat[]> => {
    const d = dishes.find(x => x.id === p.dish && x.status === 'live'), c = open.get(p.player)!;
    if (!d) return [];
    const own = ((await s.progress(p.player))?.shop ?? []).filter(o => o.out && kindOf(o.item) === 'boat').sort((a, b) => SHOP_PRICE[b.item] - SHOP_PRICE[a.item])[0];
    return [{ post: p.id, name: c.chefName, land: d.cuisines[0], boat: own?.item ?? null }];
  }))).flat();
}

/** GET mine?before= : your own postcards, and those of chefs who cooked something they saved from you. */
export async function getMine(s: Store, uid: string, before: string | null): Promise<Result> {
  const from = beforeOf(before), posts = await s.postsBy([uid], from, PAGE), views = await viewsOf(s, uid, posts);
  if (from) return ok({ posts: views, next: next(posts) });
  const [after, me] = await Promise.all([s.postsAfter(uid, 10), s.profile(uid)]);
  return ok({ posts: views, next: next(posts), after: (await viewsOf(s, uid, after)).filter(v => !v.mine), open: isChef(me) });
}

/** GET mail: what is new since the last look, the saved dishes and your own numbers. Asked after the map is up. */
export async function getMail(s: Store, uid: string): Promise<Result> {
  const [seen, following, followers, saves, { got }, recaps] = await Promise.all([s.seenAt(uid), s.following(uid), s.followers(uid), s.saves(uid), s.followRequests(uid), recapsOf(s, uid)]), since = seen ?? '1970-01-01T00:00:00.000Z';
  const fresh = followers.filter(f => f.at > since), asked = got.filter(f => f.at > since);
  const [open, people] = await Promise.all([openTo(s, uid, following.map(f => f.player)), known(s, uid, [...fresh, ...asked].map(f => f.player))]);
  const chefs = [...open.keys()], count = (of: { player: string }[]) => of.filter(f => people.has(f.player)).length;
  const posts = chefs.length ? await s.countPosts(chefs, since) : 0;
  return ok({ posts, recaps, boats: posts ? await boatsOf(s, open, since) : [], followers: count(fresh), requests: count(asked), saved: await savedOf(s, uid, saves), counts: { followers: followers.length, following: following.length } });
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

/** GET chefs?q= : chefs whose username starts with this. */
export async function getChefs(s: Store, uid: string, q: string | null): Promise<Result> {
  const start = (q ?? '').trim().replace(/^@/, '').toLowerCase();
  if (!PREFIX.test(start)) return ok({ chefs: [] });
  const found = (await s.chefsStarting(start, 12)).filter(p => p.id !== uid), people = await peopleOf(s, [...(await known(s, uid, found.map(p => p.id))).values()]);
  const how = await standingOf(s, uid);
  return ok({ chefs: found.flatMap(p => { const x = people.get(p.id); return x ? [{ ...x, ...how(p.id) }] : []; }).slice(0, 8) });
}

/** Whether `uid` follows a chef, or asked to. */
async function standingOf(s: Store, uid: string): Promise<(chef: string) => { follows: boolean; asked: boolean }> {
  const [following, { sent }] = await Promise.all([s.following(uid), s.followRequests(uid)]), a = new Set(following.map(f => f.player)), b = new Set(sent.map(f => f.player));
  return chef => ({ follows: a.has(chef), asked: b.has(chef) });
}
/** GET people: your lists, which nobody else can read. `following` starts with the chefs you asked. */
export async function getPeople(s: Store, uid: string): Promise<Result> {
  const [following, followers, blocks, { sent, got }, how, me] = await Promise.all([s.following(uid), s.followers(uid), blocksOf(s, uid), s.followRequests(uid), standingOf(s, uid), s.profile(uid)]);
  const people = await peopleOf(s, [...(await known(s, uid, [...following, ...followers, ...sent, ...got].map(f => f.player))).values()]);
  const list = (of: { player: string }[]) => of.flatMap(f => { const p = people.get(f.player); return p ? [{ ...p, ...how(f.player) }] : []; });
  return ok({ following: list([...sent, ...following]), followers: list(followers), requests: list(got), closed: me?.visibility === 'private', blocked: (await s.profilesById(blocks.mine)).flatMap(p => (p.username ? [{ name: p.chefName ?? p.username, username: p.username }] : [])) });
}

/**
 * GET look/<name>: how you and the chef whose map you are on stand. A private chef's map comes along here (`page`)
 * for the followers they accepted, since the open address never has it; anyone else gets the name to ask.
 */
export async function getLook(s: Store, uid: string, name: string): Promise<Result> {
  const p = USERNAME.test(name.toLowerCase()) ? await s.profileByUsername(name.toLowerCase()) : null;
  if (!p || !isChef(p)) return NO_CHEF;
  const me = p.id === uid, [blocks, how, viewer] = await Promise.all([blocksOf(s, uid), standingOf(s, uid), s.profile(uid)]);
  if (!me && blocks.theirs.includes(p.id)) return NO_CHEF;
  const at = { me, ...how(p.id), blocked: blocks.mine.includes(p.id), canBlock: viewer?.visibility === 'private', closed: p.visibility === 'private', name: p.chefName };
  if (!at.closed || !(me || at.follows)) return ok(at);
  return ok({ ...at, page: { chef: (await pageOf(s, p)).chef, ...(await countsFor(s, p.id)) } });
}

/** POST follow { name, on }: a private chef gets a request. Off ends either. */
export async function postFollow(s: Store, uid: string, body: unknown, now: string): Promise<Result> {
  if (!isObj(body) || typeof body.on !== 'boolean') return err(400, 'expected { name, on }');
  if (!body.on) {
    const p = typeof body.name === 'string' ? await s.profileByUsername(body.name.toLowerCase()) : null;
    if (p) await s.unfollow(uid, p.id);
    return ok({ follows: false, asked: false });
  }
  const p = await chefNamed(s, uid, body.name);
  if (!p) return NO_CHEF;
  if (await spent(s, uid, 'follows', now)) return TOO_MANY;
  await s.addAct(uid, 'follows', now);
  await s.follow(uid, p.id, now, p.visibility === 'private');
  return ok((await standingOf(s, uid))(p.id));
}

/** POST answer { name, accept }: accepts a chef's request, or turns it down; also takes away a follower you have. */
export async function postAnswer(s: Store, uid: string, body: unknown, now: string): Promise<Result> {
  if (!isObj(body) || typeof body.accept !== 'boolean' || typeof body.name !== 'string') return err(400, 'expected { name, accept }');
  const p = await s.profileByUsername(body.name.toLowerCase());
  if (!p) return NO_CHEF;
  if (body.accept) await s.acceptFollows(uid, now, p.id); else await s.unfollow(p.id, uid);
  return ok({ ok: true });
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
    await s.addAct(uid, 'saves', now);
    await s.saveDish(uid, p.dish, p.id, now);
  }
  return ok({ saved: await savedOf(s, uid, await s.saves(uid)) });
}

/** POST block { name, on }, for private profiles: ends the follows both ways, and neither sees the other from then on. */
export async function postBlock(s: Store, uid: string, body: unknown, now: string): Promise<Result> {
  if (!isObj(body) || typeof body.on !== 'boolean' || typeof body.name !== 'string') return err(400, 'expected { name, on }');
  const p = await s.profileByUsername(body.name.toLowerCase());
  if (!p || p.id === uid) return NO_CHEF;
  if (body.on && (await s.profile(uid))?.visibility !== 'private') return err(403, 'only a private profile can block');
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
  if (post) {
    // a chef whose report was settled before reaches the admin again, but no longer helps to hide the card
    const [open, settled] = await Promise.all([s.openReports({ post: post.id }), s.settledReporters(post.id)]);
    if (new Set(open.map(r => r.reporter).filter(r => !settled.includes(r))).size >= REPORTS_HIDE) await s.patchPost(post.id, { hiddenAt: now });
  }
  return ok({ ok: true });
}

/** The follower numbers on a public profile. */
export async function countsFor(s: Store, chef: string): Promise<{ followers: number; following: number }> {
  const [a, b] = await Promise.all([s.followers(chef), s.following(chef)]);
  return { followers: a.length, following: b.length };
}
