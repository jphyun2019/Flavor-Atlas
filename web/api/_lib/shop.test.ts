import { describe, expect, it } from 'vitest';
import { postCook, postQuest } from './handlers.js';
import { memStore } from './memStore.js';
import { recompute } from './progress.js';
import type { ProgressRow } from './store.js';

const A = '00000000-0000-0000-0000-00000000000a', NOW = '2026-12-23T12:00:00.000Z';
/** A player with some coins: a few old awards, kept like any other. */
async function rich() {
  const s = memStore();
  const p = await recompute(s, A, NOW);
  await s.saveProgress({ ...p, awards: Array.from({ length: 32 }, (_, i) => `cook:d${i}:1`) });
  await postCook(s, A, { dish: 'bulgogi', imported: true, clientId: crypto.randomUUID() }, NOW);
  return s;
}
const post = async (s: ReturnType<typeof memStore>, body: unknown) => { const r = await postQuest(s, A, body, NOW); return { status: r.status, p: (r.body as { progress: ProgressRow }).progress }; };

describe('the shop on the server', () => {
  it('takes the coins, keeps them spent, and stops when they run out', async () => {
    const s = await rich(), had = (await s.progress(A))!.gold;
    expect(had).toBe(330);
    const one = await post(s, { buy: 'cat' });
    expect(one.p).toMatchObject({ gold: 180, shop: [{ item: 'cat', place: 'korean', out: true }] });
    expect((await post(s, { buy: 'dog' })).p.gold).toBe(30);
    expect((await post(s, { buy: 'sampan' })).status).toBe(409);
    const later = await recompute(s, A, NOW);
    expect(later.gold).toBe(30);
    expect(later.shop).toHaveLength(2);
  });
  it('moves things and puts them away, and refuses anything else', async () => {
    const s = await rich();
    await post(s, { buy: 'sampan' });
    expect((await post(s, { arrange: { n: 0, out: false } })).p.shop[0].out).toBe(false);
    expect((await post(s, { arrange: { n: 0, place: 'korean' } })).status).toBe(409); // no star there yet
    expect((await post(s, { arrange: { n: 4, out: true } })).status).toBe(409);
    for (const bad of [{ buy: 'yacht' }, { buy: 3 }, { arrange: { n: '0' } }, { arrange: { n: 0, place: 5 } }, { arrange: { n: 0, out: 'yes' } }]) expect((await post(s, bad)).status).toBe(400);
    expect((await s.progress(A))!.shop).toHaveLength(1);
  });
});
