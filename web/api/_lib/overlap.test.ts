// Requests that overlap or are sent again after a failure must not lose anything.
import { describe, expect, it } from 'vitest';
import { ACTS, REPORTS_HIDE, getFeed, postFollow, postLike, postReport, postSave } from './feed.js';
import { getMe, postCook, postQuest } from './handlers.js';
import { memStore } from './memStore.js';
import { adminReport, reportsOf } from './reports.js';
import type { PostView } from '../../src/game/publicPost.js';
import type { ProgressRow } from './store.js';
import { veteran } from './veteran.js';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const MINA = id(1), THEO = id(2), ANA = id(3);
const NOW = '2026-12-23T20:00:00.000Z', AT = '2026-12-23T14:00:00-05:00';
const LIVE = { status: 'live' as const, source: 'research' as const, addedBy: null, sprite: { v: 0 as const, handmade: true as const } };
const chefs = [[MINA, 'mina'], [THEO, 'theo'], [ANA, 'ana'], [id(4), 'ben'], [id(5), 'cleo']] as const;
async function world() {
  const s = memStore({ dishes: ['bulgogi', 'japchae', 'pho'].map(x => ({ id: x, name: x, cuisines: ['korean'], ingredients: ['soy_sauce'], ...LIVE })) as never });
  for (const [uid, name] of chefs) await s.upsertProfile({ id: uid, chefName: name, username: name, visibility: 'public' });
  await postFollow(s, THEO, { name: 'mina', on: true }, NOW);
  return s;
}
const body = (dish: string) => ({ dish, at: AT, clientId: crypto.randomUUID() });
const feed = async (s: Awaited<ReturnType<typeof world>>) => ((await getFeed(s, THEO, null)).body as { posts: PostView[] }).posts;

describe('requests at the same time', () => {
  it('keeps every purchase and charges for each', async () => {
    const s = await veteran(MINA, NOW, Array.from({ length: 32 }, (_, i) => `cook:d${i}:1`)), had = (await s.progress(MINA))!.gold;
    const rs = await Promise.all(['cat', 'dog'].map(buy => postQuest(s, MINA, { buy }, NOW)));
    expect(rs.map(r => r.status)).toEqual([200, 200]);
    const p = (await s.progress(MINA))!;
    expect(p.shop.map(o => o.item).sort()).toEqual(['cat', 'dog']);
    expect(p.gold).toBe(had - 300);
  });
  it('sells one thing once', async () => {
    const s = await veteran(MINA, NOW, Array.from({ length: 32 }, (_, i) => `cook:d${i}:1`));
    const rs = await Promise.all([0, 1].map(() => postQuest(s, MINA, { buy: 'cat' }, NOW)));
    expect(rs.map(r => r.status).sort()).toEqual([200, 409]);
    expect((await s.progress(MINA))!.shop).toHaveLength(1);
  });
  it('pays every like', async () => {
    const s = await world();
    for (const d of ['bulgogi', 'japchae', 'pho']) await postCook(s, MINA, body(d), NOW);
    await Promise.all((await feed(s)).map(p => postLike(s, THEO, { post: p.id, on: true }, NOW)));
    expect((await s.progress(THEO))!.awards.filter(k => k.startsWith('like:'))).toHaveLength(3);
  });
});

describe('a cook sent again', () => {
  it('is scored and posted when the first request broke off after saving it', async () => {
    const s = await world(), b = body('bulgogi'), save = s.saveProgress;
    await getMe(s, MINA, NOW);
    s.saveProgress = async () => { throw new Error('no connection'); };
    await expect(postCook(s, MINA, b, NOW)).rejects.toThrow('no connection');
    s.saveProgress = save;
    const r = await postCook(s, MINA, b, NOW);
    expect(r).toMatchObject({ status: 200, body: { posted: true } });
    expect((r.body as { progress: ProgressRow }).progress.xp).toBeGreaterThan(0);
    expect((await feed(s))[0].earned).toContain('cook:bulgogi:1');
    // and only once
    const xp = (await s.progress(MINA))!.xp;
    await postCook(s, MINA, b, NOW);
    expect((await s.progress(MINA))!.xp).toBe(xp);
    expect(await s.cooks(MINA)).toHaveLength(1);
    expect(await feed(s)).toHaveLength(1);
  });
});

describe('reports and daily limits', () => {
  it('takes a new report of a chef once the last one was settled', async () => {
    const s = await world();
    await postReport(s, THEO, { name: 'mina', reason: 'person' }, NOW);
    await postReport(s, THEO, { name: 'mina', reason: 'other' }, NOW);
    expect((await reportsOf(s))[0].reasons).toEqual(['person']);
    await adminReport(s, MINA, { kind: 'chef', action: 'keep' }, NOW, true);
    await postReport(s, THEO, { name: 'mina', reason: 'other' }, NOW);
    expect((await reportsOf(s))[0].reasons).toEqual(['other']);
  });
  it('lets the same chefs hide a postcard only once', async () => {
    const s = await world(), all = [THEO, ANA, id(4)];
    expect(all).toHaveLength(REPORTS_HIDE);
    await postCook(s, MINA, body('bulgogi'), NOW);
    const [{ id: post }] = await feed(s), report = async () => { for (const c of all) await postReport(s, c, { post, reason: 'photo' }, NOW); };
    await report();
    expect(s.postRows[0].hiddenAt).toBe(NOW);
    await adminReport(s, post, { kind: 'post', action: 'keep' }, NOW, true);
    await report();
    expect(s.postRows[0].hiddenAt).toBeNull();
    expect((await reportsOf(s))[0].reasons).toHaveLength(3);
  });
  it('counts follows and saves that were taken back', async () => {
    const s = await world(), last = async (n: number, go: () => Promise<{ status: number }>) => { let r = 0; for (let i = 0; i < n; i++) r = (await go()).status; return r; };
    const follow = async () => { const r = await postFollow(s, ANA, { name: 'mina', on: true }, NOW); await postFollow(s, ANA, { name: 'mina', on: false }, NOW); return r; };
    expect(await last(ACTS.follows, follow)).toBe(200);
    expect(await last(1, follow)).toBe(429);
    await postCook(s, MINA, body('bulgogi'), NOW);
    const [{ id: post }] = await feed(s);
    const save = async () => { const r = await postSave(s, THEO, { post }, NOW); await postSave(s, THEO, { dish: 'bulgogi', on: false }, NOW); return r; };
    expect(await last(ACTS.saves, save)).toBe(200);
    expect(await last(1, save)).toBe(429);
  });
});
