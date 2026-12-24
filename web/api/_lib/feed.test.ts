import { describe, expect, it } from 'vitest';
import type { AiRequest, Model } from './ai.js';
import { awardCoin } from '../../src/game/rules.js';
import { LIKES_PAID } from '../../src/game/tables.js';
import type { PostView } from '../../src/game/publicPost.js';
import { countsFor, getChefs, getFeed, getLook, getMail, getMine, getPeople, getPosted, onePost, postAnswer, postBlock, postFollow, postLike, postReport, postSave, postSeenNow } from './feed.js';
import { deleteCook, patchProfile, postCook, setPrivate } from './handlers.js';
import { memStore } from './memStore.js';
import { PHOTO_TRIES, checkPhoto, retryPhotos } from './photoCheck.js';
import { recompute } from './progress.js';
import { adminDish } from './queue.js';
import { adminReport, reportsOf, waitingFor } from './reports.js';
import { cardOfPost, findChef, linkPage } from './social.js';
import type { CatalogDish } from './store.js';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const MINA = id(1), THEO = id(2), ANA = id(3), ADMIN = id(99);
// 20:00 in UTC is 15:00 where they cook
const NOW = '2026-12-23T20:00:00.000Z', AT = '2026-12-23T14:00:00-05:00';
const later = (min: number) => new Date(Date.parse(NOW) + min * 60_000).toISOString();
const LIVE = { status: 'live' as const, source: 'research' as const, addedBy: null, sprite: { v: 0 as const, handmade: true as const } };
const PENDING = { status: 'pending' as const, source: 'player' as const, addedBy: MINA, sprite: { v: 0 as const, handmade: true as const }, category: 'stew' };
const DISHES: Partial<CatalogDish>[] = [
  ...['bulgogi', 'japchae', 'pho', 'laksa', 'ramen', 'tacos', 'pozole'].map(x => ({ id: x, name: x, cuisines: ['korean'], ingredients: ['soy_sauce'], ...LIVE })),
  { id: 'new_stew', name: 'New stew', cuisines: ['korean'], ingredients: ['soy_sauce'], ...PENDING },
];
async function world() {
  const s = memStore({ dishes: DISHES as never });
  for (const [uid, name] of [[MINA, 'Mina'], [THEO, 'Theo'], [ANA, 'Ana']] as const) {
    await s.upsertProfile({ id: uid, chefName: name, username: name.toLowerCase(), visibility: 'public' });
  }
  await postFollow(s, THEO, { name: 'mina', on: true }, NOW);
  return s;
}
type S = Awaited<ReturnType<typeof world>>;
const cook = async (s: S, uid: string, dish: string, over: Record<string, unknown> = {}, now = NOW) => {
  const r = await postCook(s, uid, { dish, at: AT, clientId: crypto.randomUUID(), ...over }, now);
  expect(r.status).toBe(201);
  return r.body as { cook: { id: string }; posted: boolean };
};
const feed = async (s: S, uid = THEO, before: string | null = null) => ((await getFeed(s, uid, before)).body as { posts: PostView[] }).posts;
const mine = async (s: S, uid = MINA) => (await getMine(s, uid, null)).body as { posts: PostView[]; after: PostView[] };

describe('which cooks post', () => {
  it('posts a cook of today with what it earned, and nothing that is not meant to be seen', async () => {
    const s = await world();
    expect((await cook(s, MINA, 'bulgogi', { note: 'good crust' })).posted).toBe(true);
    const [p] = await feed(s);
    expect(p).toMatchObject({ chef: { name: 'Mina', username: 'mina' }, dish: { id: 'bulgogi', land: 'korean' }, note: 'good crust', date: '2026-12-23', nth: 1, likes: 0, mine: false, photo: null });
    expect(p.earned).toContain('cook:bulgogi:1');
    expect(p.earned).toContain('cuisine:korean');
    expect(Object.keys(p).sort()).toEqual(['after', 'chef', 'date', 'dish', 'earned', 'id', 'liked', 'likers', 'likes', 'mine', 'note', 'nth', 'photo', 'posted', 'saved', 'stars']);
    expect(Object.keys(p.chef).sort()).toEqual(['avatarDish', 'level', 'name', 'rank', 'username']);
    expect(JSON.stringify(p)).not.toMatch(/00000000|19:00:00/);
  });
  it('keeps a private cook on the map and out of the feed, also when it is opened later', async () => {
    const s = await world(), { cook: c, posted } = await cook(s, MINA, 'bulgogi', { private: true });
    expect(posted).toBe(false);
    expect((await findChef(s, 'mina'))!.chef.dishes.bulgogi.cooks).toBe(1);
    await setPrivate(s, MINA, c.id, false);
    expect(await feed(s)).toEqual([]);
  });
  it('never posts an import or a cook dated before the day it is logged', async () => {
    const s = await world();
    expect((await cook(s, MINA, 'bulgogi', { imported: true })).posted).toBe(false);
    expect((await cook(s, MINA, 'japchae', { at: '2026-12-22T20:00:00-05:00' })).posted).toBe(false);
    expect(await feed(s)).toEqual([]);
  });
  it('goes by the day where the cook is, not the UTC one', async () => {
    const s = await world();
    expect((await cook(s, MINA, 'bulgogi', { at: '2026-12-23T18:00:00-05:00' }, '2026-12-24T03:00:00.000Z')).posted).toBe(true);
    expect((await feed(s))[0].date).toBe('2026-12-23');
  });
  it('posts for the followers of a private profile, and for nobody before the chef chose', async () => {
    const s = await world();
    await cook(s, MINA, 'bulgogi');
    await patchProfile(s, MINA, { visibility: 'private' }, NOW);
    expect((await cook(s, MINA, 'japchae', {}, later(1))).posted).toBe(true);
    expect((await feed(s)).map(p => p.dish.id)).toEqual(['japchae', 'bulgogi']);
    await s.upsertProfile({ id: ANA, visibility: null });
    expect((await cook(s, ANA, 'pho')).posted).toBe(false);
  });
  it('posts a sixth cook of the day without what it earned', async () => {
    const s = await world();
    for (const [i, d] of ['bulgogi', 'japchae', 'pho', 'laksa', 'ramen', 'tacos'].entries()) await cook(s, MINA, d, {}, later(i));
    const posts = await feed(s);
    expect(posts).toHaveLength(6);
    expect(posts[0].dish.id).toBe('tacos');
    expect(posts[0].earned).toEqual([]);
    expect(posts[1].earned).toContain('cook:ramen:1');
  });
  it('takes the card and its likes away when the cook is deleted or made private', async () => {
    const s = await world(), a = await cook(s, MINA, 'bulgogi'), b = await cook(s, MINA, 'japchae', {}, later(1));
    await deleteCook(s, MINA, a.cook.id, NOW);
    expect((await feed(s)).map(p => p.dish.id)).toEqual(['japchae']);
    expect((await getPosted(s, MINA, 'japchae')).body).toEqual({ cooks: [b.cook.id] });
    expect((await setPrivate(s, THEO, b.cook.id, true)).status).toBe(404);
    await setPrivate(s, MINA, b.cook.id, true);
    expect(await feed(s)).toEqual([]);
    expect(s.postRows).toEqual([]);
  });
});

describe('dishes that wait for approval', () => {
  const model = (): Model => ({ async call(req: AiRequest) { return { json: { aliases: [] }, inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, model: req.model }; } });
  it('posts on approval with the day it was cooked', async () => {
    const s = await world();
    expect((await cook(s, MINA, 'new_stew')).posted).toBe(false);
    expect(await feed(s)).toEqual([]);
    const at = later(3 * 24 * 60);
    await adminDish(s, model, ADMIN, 'new_stew', { action: 'approve' }, at, true);
    const [p] = await feed(s);
    expect(p).toMatchObject({ date: '2026-12-23', posted: at, nth: 1 });
    expect(p.earned).toContain('cook:new_stew:1');
  });
  it('posts under the dish it was merged into', async () => {
    const s = await world();
    await cook(s, MINA, 'new_stew');
    await adminDish(s, model, ADMIN, 'new_stew', { action: 'merge', into: 'bulgogi' }, later(5), true);
    expect((await feed(s)).map(p => p.dish.id)).toEqual(['bulgogi']);
  });
  it('never posts when it is turned down', async () => {
    const s = await world();
    await cook(s, MINA, 'new_stew');
    await adminDish(s, model, ADMIN, 'new_stew', { action: 'reject' }, later(5), true);
    expect(await feed(s)).toEqual([]);
    expect(s.postRows).toEqual([]);
  });
});

describe('the feed', () => {
  it('comes a page at a time without missing or repeating a card', async () => {
    const s = await world();
    await cook(s, MINA, 'bulgogi');
    const base = s.postRows[0], row = s.cookRows[0];
    for (let i = 1; i < 45; i++) {
      s.cookRows.push({ ...row, id: id(1000 + i), clientId: null });
      s.postRows.push({ ...base, id: id(2000 + i), cook: id(1000 + i), postedAt: later(i) });
    }
    const got: string[] = [];
    let before: string | null = null;
    do {
      const r = (await getFeed(s, THEO, before)).body as { posts: PostView[]; next: string | null };
      got.push(...r.posts.map(p => p.id)); before = r.next;
    } while (before);
    expect(got).toHaveLength(45);
    expect(new Set(got).size).toBe(45);
  });
  it('shows only chefs you follow, and counts what is new until you look', async () => {
    const s = await world();
    await cook(s, MINA, 'bulgogi'); await cook(s, ANA, 'pho');
    expect((await feed(s)).map(p => p.chef.username)).toEqual(['mina']);
    expect((await getMail(s, THEO)).body).toMatchObject({ posts: 1, followers: 0, counts: { followers: 0, following: 1 } });
    expect((await getMail(s, MINA)).body).toMatchObject({ posts: 0, followers: 1 });
    await postSeenNow(s, THEO, later(1));
    expect((await getMail(s, THEO)).body).toMatchObject({ posts: 0, followers: 0 });
  });
});

describe('likes', () => {
  it('pays one coin the first time only, and never for your own card', async () => {
    const s = await world();
    await cook(s, MINA, 'bulgogi');
    const post = (await feed(s))[0].id, like = (uid: string, on: boolean) => postLike(s, uid, { post, on }, NOW);
    expect((await like(THEO, true)).body).toMatchObject({ liked: true, coins: 1, progress: { gold: 1, xp: 0 } });
    expect((await feed(s))[0]).toMatchObject({ likes: 1, liked: true });
    await like(THEO, false);
    expect((await feed(s))[0]).toMatchObject({ likes: 0, liked: false });
    expect((await like(THEO, true)).body).toEqual({ liked: true, coins: 0 });
    expect((await s.progress(THEO))!.gold).toBe(1);
    expect((await like(MINA, true)).status).toBe(404);
    expect((await recompute(s, THEO, NOW)).gold).toBe(1);
  });
  it('stops paying after the daily number and starts again the next day', async () => {
    const s = await world();
    await cook(s, MINA, 'bulgogi');
    const base = s.postRows[0];
    for (let i = 0; i < LIKES_PAID + 3; i++) s.postRows.push({ ...base, id: id(3000 + i), cook: id(4000 + i) });
    for (let i = 0; i < LIKES_PAID + 2; i++) await postLike(s, THEO, { post: id(3000 + i), on: true }, NOW);
    expect((await s.progress(THEO))!.gold).toBe(LIKES_PAID);
    await postLike(s, THEO, { post: id(3000 + LIKES_PAID + 2), on: true }, later(24 * 60));
    expect((await s.progress(THEO))!.gold).toBe(LIKES_PAID + 1);
  });
  it('gives nothing for keys no like could have', () => {
    expect(['like:2026-12-23:1', 'like:2026-12-23:20', 'like:2026-12-23:21', 'like:2026-12-23:0', 'like:x'].map(awardCoin)).toEqual([1, 1, 0, 0, 0]);
  });
  it('names likers you follow, and everyone on your own card', async () => {
    const s = await world();
    await cook(s, MINA, 'bulgogi');
    const post = s.postRows[0].id;
    await postLike(s, ANA, { post, on: true }, NOW);
    expect((await feed(s))[0].likers).toEqual([]);
    expect((await mine(s)).posts[0].likers).toEqual(['Ana']);
    await postFollow(s, THEO, { name: 'ana', on: true }, NOW);
    expect((await feed(s))[0].likers).toEqual(['Ana']);
  });
});

describe('saved dishes', () => {
  it('names whose card a cook came from, once, and tells them', async () => {
    const s = await world();
    await cook(s, MINA, 'bulgogi');
    await postFollow(s, MINA, { name: 'theo', on: true }, NOW);
    const r = await postSave(s, THEO, { post: s.postRows[0].id }, NOW);
    expect(r.body).toEqual({ saved: [{ id: 'bulgogi', name: 'bulgogi', native: null, land: 'korean', from: 'Mina' }] });
    await cook(s, THEO, 'bulgogi', {}, later(5));
    expect((await feed(s, MINA))[0].after).toEqual({ name: 'Mina', username: 'mina' });
    expect((await mine(s)).after.map(p => p.chef.username)).toEqual(['theo']);
    expect((await getMail(s, THEO)).body).toMatchObject({ saved: [] });
    await cook(s, THEO, 'bulgogi', {}, later(6));
    expect((await feed(s, MINA))[0].after).toBeNull();
    // the name goes when that chef's profile is private, for those they have not accepted
    await patchProfile(s, MINA, { visibility: 'private' }, NOW);
    await postFollow(s, ANA, { name: 'theo', on: true }, NOW);
    expect((await feed(s, ANA)).map(p => p.after)).toEqual([null, null]);
  });
  it('can be taken off the list', async () => {
    const s = await world();
    await cook(s, MINA, 'bulgogi');
    await postSave(s, THEO, { post: s.postRows[0].id }, NOW);
    expect((await postSave(s, THEO, { dish: 'bulgogi', on: false }, NOW)).body).toEqual({ saved: [] });
  });
});

/** Every way Theo could reach Mina. */
async function reach(s: S, post: string) {
  return {
    feed: (await feed(s)).length,
    search: ((await getChefs(s, THEO, 'min')).body as { chefs: unknown[] }).chefs.length,
    like: (await postLike(s, THEO, { post, on: true }, NOW)).status,
    save: (await postSave(s, THEO, { post }, NOW)).status,
    report: (await postReport(s, THEO, { post, reason: 'other' }, NOW)).status,
    follow: (await postFollow(s, THEO, { name: 'mina', on: true }, NOW)).status,
    people: ((await getPeople(s, THEO)).body as { following: unknown[] }).following.length,
  };
}
const NOTHING = { feed: 0, search: 0, like: 404, save: 404, report: 404, follow: 404, people: 0 };

describe('closed and blocked chefs', () => {
  it('are the same as chefs who do not exist, on every route', async () => {
    for (const close of [
      (s: S) => s.upsertProfile({ id: MINA, visibility: null }),
      (s: S) => adminReport(s, MINA, { kind: 'chef', action: 'hide' }, NOW, true),
      async (s: S) => { await patchProfile(s, MINA, { visibility: 'private' }, NOW); await postBlock(s, MINA, { name: 'theo', on: true }, NOW); },
    ]) {
      const s = await world();
      await cook(s, MINA, 'bulgogi');
      await close(s);
      expect(await reach(s, s.postRows[0].id)).toEqual(NOTHING);
      expect((await getLook(s, THEO, 'mina')).status).toBe(404);
    }
  });
  it('a block works both ways, ends the follows and can be undone', async () => {
    const s = await world();
    await cook(s, MINA, 'bulgogi');
    await patchProfile(s, THEO, { visibility: 'private' }, NOW);
    await postBlock(s, THEO, { name: 'mina', on: true }, NOW);
    expect(await reach(s, s.postRows[0].id)).toEqual(NOTHING);
    expect((await getLook(s, THEO, 'mina')).body).toMatchObject({ follows: false, asked: false, blocked: true });
    expect((await getPeople(s, THEO)).body).toMatchObject({ blocked: [{ name: 'Mina', username: 'mina' }] });
    expect((await getPeople(s, MINA)).body).toMatchObject({ followers: [], blocked: [] });
    await postBlock(s, THEO, { name: 'mina', on: false }, NOW);
    expect((await getLook(s, THEO, 'mina')).body).toMatchObject({ follows: false, blocked: false });
    expect(await countsFor(s, MINA)).toEqual({ followers: 0, following: 0 });
  });
  it('cannot follow, block or find yourself', async () => {
    const s = await world();
    expect((await postFollow(s, MINA, { name: 'mina', on: true }, NOW)).status).toBe(404);
    expect((await postBlock(s, MINA, { name: 'mina', on: true }, NOW)).status).toBe(404);
    expect((await getChefs(s, MINA, '@Mi')).body).toEqual({ chefs: [] });
  });
});

describe('private profiles', () => {
  const shut = async () => {
    const s = await world();
    await patchProfile(s, MINA, { visibility: 'private' }, NOW);
    await cook(s, MINA, 'bulgogi');
    return s;
  };
  const people = async (s: S, uid: string) => (await getPeople(s, uid)).body as Record<'following' | 'followers' | 'requests', { username: string; follows: boolean; asked: boolean }[]>;
  const look = async (s: S, uid: string) => (await getLook(s, uid, 'mina')).body as Record<string, unknown>;
  it('lets a stranger find and ask, and see nothing until they are accepted', async () => {
    const s = await shut(), post = s.postRows[0].id;
    expect(await findChef(s, 'mina')).toBeNull();
    expect((await getChefs(s, ANA, 'min')).body).toMatchObject({ chefs: [{ username: 'mina', follows: false, asked: false }] });
    expect((await postFollow(s, ANA, { name: 'mina', on: true }, later(1))).body).toEqual({ follows: false, asked: true });
    expect((await postFollow(s, ANA, { name: 'mina', on: true }, later(2))).body).toEqual({ follows: false, asked: true });
    expect(await feed(s, ANA)).toEqual([]);
    for (const r of [await postLike(s, ANA, { post, on: true }, NOW), await postSave(s, ANA, { post }, NOW), await postReport(s, ANA, { post, reason: 'other' }, NOW)]) expect(r.status).toBe(404);
    expect(await look(s, ANA)).toEqual({ me: false, follows: false, asked: true, blocked: false, canBlock: false, closed: true, name: 'Mina' });
    expect(await countsFor(s, MINA)).toEqual({ followers: 1, following: 0 });
    expect((await getMail(s, MINA)).body).toMatchObject({ requests: 1 });
    expect((await people(s, MINA)).requests.map(p => p.username)).toEqual(['ana']);
    await postAnswer(s, MINA, { name: 'ana', accept: true }, later(3));
    expect((await feed(s, ANA)).map(p => p.dish.id)).toEqual(['bulgogi']);
    expect(await look(s, ANA)).toMatchObject({ follows: true, asked: false, page: { chef: { username: 'mina', dishes: { bulgogi: { cooks: 1 } } }, followers: 2 } });
    expect((await people(s, MINA)).requests).toEqual([]);
  });
  it('can turn a request down and take a follower away', async () => {
    const s = await shut();
    await postFollow(s, ANA, { name: 'mina', on: true }, NOW);
    await postAnswer(s, MINA, { name: 'ana', accept: false }, NOW);
    expect(await look(s, ANA)).toMatchObject({ follows: false, asked: false });
    expect(await feed(s, THEO)).toHaveLength(1);
    await postAnswer(s, MINA, { name: 'theo', accept: false }, NOW);
    expect(await feed(s, THEO)).toEqual([]);
    expect(await look(s, THEO)).not.toHaveProperty('page');
  });
  it('cannot be let in by the one who asks', async () => {
    const s = await shut();
    await postFollow(s, ANA, { name: 'mina', on: true }, NOW);
    await postAnswer(s, ANA, { name: 'mina', accept: true }, NOW);
    await postAnswer(s, ANA, { name: 'ana', accept: true }, NOW);
    expect(await feed(s, ANA)).toEqual([]);
  });
  it('lets everyone who asked in when the profile turns public', async () => {
    const s = await shut();
    await postFollow(s, ANA, { name: 'mina', on: true }, NOW);
    await patchProfile(s, MINA, { visibility: 'public' }, later(1));
    expect(await feed(s, ANA)).toHaveLength(1);
    expect(await countsFor(s, MINA)).toEqual({ followers: 2, following: 0 });
  });
  it('are the only ones who can block, and their blocks rest while they are public', async () => {
    const s = await world();
    await cook(s, MINA, 'bulgogi');
    expect((await postBlock(s, MINA, { name: 'theo', on: true }, NOW)).status).toBe(403);
    expect(await feed(s)).toHaveLength(1);
    await patchProfile(s, MINA, { visibility: 'private' }, NOW);
    expect((await postBlock(s, MINA, { name: 'theo', on: true }, NOW)).status).toBe(200);
    expect((await getLook(s, THEO, 'mina')).status).toBe(404);
    await patchProfile(s, MINA, { visibility: 'public' }, NOW);
    expect((await getLook(s, THEO, 'mina')).status).toBe(200);
    expect((await getPeople(s, MINA)).body).toMatchObject({ blocked: [] });
    await patchProfile(s, MINA, { visibility: 'private' }, NOW);
    expect((await getLook(s, THEO, 'mina')).status).toBe(404);
  });
});

describe('limits', () => {
  it('stops follows after a day\'s worth', async () => {
    const s = await world();
    for (let i = 0; i < 101; i++) await s.upsertProfile({ id: id(500 + i), chefName: `Chef ${i}`, username: `chef_${i}`, visibility: 'public' });
    const codes = [];
    for (let i = 0; i < 101; i++) codes.push((await postFollow(s, ANA, { name: `chef_${i}`, on: true }, NOW)).status);
    expect(codes.filter(c => c === 200)).toHaveLength(100);
    expect(codes[100]).toBe(429);
  });
  it('refuses what is not a request', async () => {
    const s = await world();
    for (const f of [postFollow, postAnswer, postLike, postSave, postBlock, postReport]) for (const b of [undefined, null, [], 'x', {}, { on: 'yes' }, { post: '../x', on: true, reason: 'other' }]) {
      expect((await f(s, THEO, b, NOW)).status).toBeGreaterThanOrEqual(400);
    }
  });
});

describe('reports', () => {
  it('three different chefs hide a card until the admin has looked', async () => {
    const s = await world();
    await cook(s, MINA, 'bulgogi', { note: 'rude' });
    const post = s.postRows[0].id;
    await s.upsertProfile({ id: id(4), chefName: 'Bo', username: 'bo_x', visibility: 'public' });
    await postReport(s, THEO, { post, reason: 'words' }, NOW);
    await postReport(s, THEO, { post, reason: 'words' }, NOW);
    await postReport(s, ANA, { post, reason: 'words' }, NOW);
    expect(await feed(s)).toHaveLength(1);
    await postReport(s, id(4), { post, reason: 'other' }, NOW);
    expect(await feed(s)).toEqual([]);
    expect(await reportsOf(s)).toMatchObject([{ kind: 'post', id: post, chef: 'Mina', note: 'rude', hidden: true, reasons: ['words', 'words', 'other'] }]);
    expect(await waitingFor(s)).toBe(2); // and the proposed dish
    expect((await adminReport(s, post, { kind: 'post', action: 'keep' }, NOW, false)).status).toBe(403);
    await adminReport(s, post, { kind: 'post', action: 'keep' }, NOW, true);
    expect(await feed(s)).toHaveLength(1);
    expect(await reportsOf(s)).toEqual([]);
  });
});

describe('photos', () => {
  const says = (json: unknown) => { const reqs: AiRequest[] = []; return { reqs, model: (): Model => ({ async call(req) { reqs.push(req); return { json, inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, model: req.model }; } }) }; };
  const withPhoto = async () => {
    const s = await world(), { cook: c } = await cook(s, MINA, 'bulgogi'), path = `${MINA}/${c.id}/a.jpg`;
    await s.putPhoto(path, new Uint8Array([1])); await s.setCookPhoto(MINA, c.id, null, path);
    return { s, cook: c.id, path };
  };
  it('are shown only after they passed', async () => {
    const { s, cook: c } = await withPhoto();
    expect((await feed(s))[0].photo).toBeNull();
    const m = says({ food: true, safe: true });
    await checkPhoto(s, m.model, c, NOW);
    expect((await feed(s))[0].photo).toMatch(/^https:/);
    expect(m.reqs).toHaveLength(1);
    // a new photo waits again
    await s.putPhoto('b', new Uint8Array([2])); await s.setCookPhoto(MINA, c, s.cookRows[0].photo, 'b');
    expect((await feed(s))[0].photo).toBeNull();
  });
  it('stay hidden when refused, and are not asked about again', async () => {
    for (const no of [{ food: false, safe: true }, { food: true, safe: false }]) {
      const { s, cook: c } = await withPhoto(), m = says(no);
      await checkPhoto(s, m.model, c, NOW);
      await retryPhotos(s, m.model, MINA, NOW);
      expect((await feed(s))[0].photo).toBeNull();
      expect(m.reqs).toHaveLength(1);
    }
  });
  it('are tried a few times when the check fails', async () => {
    const { s, cook: c } = await withPhoto(), m = says(null);
    await checkPhoto(s, m.model, c, NOW);
    for (let i = 0; i < 8; i++) await retryPhotos(s, m.model, MINA, NOW);
    expect(m.reqs).toHaveLength(PHOTO_TRIES);
    expect((await feed(s))[0].photo).toBeNull();
  });
  it('wait when the AI is off', async () => {
    const { s, cook: c } = await withPhoto();
    await checkPhoto(s, () => { throw new Error('off'); }, c, NOW);
    expect(s.postRows[0]).toMatchObject({ photoOk: null, photoNo: null, photoTries: 0 });
  });
});

describe('the link to one postcard', () => {
  it('opens for anyone while the chef is public, and only for accepted followers once they are private', async () => {
    const s = await world();
    await cook(s, MINA, 'bulgogi', { note: 'secret sauce' });
    const post = s.postRows[0].id, out = await onePost(s, null, post);
    expect(out).toMatchObject({ dish: { id: 'bulgogi' }, liked: false, saved: false, mine: false, likers: [] });
    const page = linkPage((await findChef(s, 'mina'))!.chef, 'https://x.test', out!);
    expect(page).toContain(`https://x.test/api/social/card/mina/${post}.png`);
    expect(page).not.toContain('secret');
    expect([...cardOfPost(out!).slice(1, 4)]).toEqual([80, 78, 71]);
    await patchProfile(s, MINA, { visibility: 'private' }, later(1));
    expect(await onePost(s, null, post)).toBeNull();
    expect(await onePost(s, ANA, post)).toBeNull();
    expect(await onePost(s, THEO, post)).toMatchObject({ id: post });
  });
  it('is gone with a hidden, private or unknown card', async () => {
    const s = await world(), { cook: c } = await cook(s, MINA, 'bulgogi'), post = s.postRows[0].id;
    for (const x of ['nope', id(7)]) expect(await onePost(s, null, x)).toBeNull();
    await s.patchPost(post, { hiddenAt: NOW });
    expect(await onePost(s, null, post)).toBeNull();
    await s.patchPost(post, { hiddenAt: null });
    await setPrivate(s, MINA, c.id, true);
    expect(await onePost(s, THEO, post)).toBeNull();
  });
});

describe('boats', () => {
  const boats = async (s: S, uid = THEO) => ((await getMail(s, uid)).body as { boats: { name: string; post: string; boat: string | null }[] }).boats;
  it('bring the newest unseen card of each followed chef, and none once it was seen', async () => {
    const s = await world();
    await postFollow(s, THEO, { name: 'ana', on: true }, NOW);
    expect(await boats(s)).toEqual([]);
    await cook(s, MINA, 'bulgogi', {}, later(1));
    await cook(s, MINA, 'pho', {}, later(2));
    await cook(s, ANA, 'laksa', {}, later(3));
    expect(await boats(s)).toMatchObject([{ name: 'Ana', land: 'korean', boat: null }, { name: 'Mina', land: 'korean' }]);
    expect((await boats(s))[1].post).toBe(s.postRows.find(p => p.dish === 'pho')!.id);
    await postSeenNow(s, THEO, later(4));
    expect(await boats(s)).toEqual([]);
    expect(await boats(s, ANA)).toEqual([]);
  });
});
