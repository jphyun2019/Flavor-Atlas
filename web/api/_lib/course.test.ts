import { describe, expect, it } from 'vitest';
import { deleteCook, postCook, postQuest } from './handlers.js';
import { memStore } from './memStore.js';
import { recompute } from './progress.js';
import type { ProgressRow } from './store.js';

const A = '00000000-0000-0000-0000-00000000000a', SET = '2026-12-23T12:00:00.000Z', LATER = '2026-12-23T20:00:00.000Z';
async function rich(coins = 30) {
  const s = memStore();
  const p = await recompute(s, A, SET);
  await s.saveProgress({ ...p, awards: Array.from({ length: coins }, (_, i) => `cook:d${i}:1`) });
  return s;
}
const post = async (s: ReturnType<typeof memStore>, course: unknown) => { const r = await postQuest(s, A, { course }, SET, '2026-12-23'); return { status: r.status, p: (r.body as { progress: ProgressRow }).progress }; };

describe('courses on the server', () => {
  it('takes the price once, pays the next cook there, and keeps that when the cook is deleted', async () => {
    const s = await rich();
    const set = await post(s, 'korean');
    expect(set.p).toMatchObject({ gold: 50, courses: [{ land: 'korean', n: 0 }] });
    expect((await post(s, 'korean')).status).toBe(409);
    const r = await postCook(s, A, { dish: 'bulgogi', at: '2026-12-23T14:00:00-05:00', clientId: crypto.randomUUID() }, LATER);
    const { cook, before, progress } = r.body as { cook: { id: string }; before: ProgressRow; progress: ProgressRow };
    expect(before.courses[0].n).toBe(0);
    expect(progress.courses[0].n).toBe(1);
    expect(progress.awards).toContain('course:korean:1');
    expect(progress.gold).toBe(50 + 10 + 10);
    const gone = (await deleteCook(s, A, cook.id, LATER)).body as { progress: ProgressRow };
    expect(gone.progress).toMatchObject({ xp: progress.xp, gold: progress.gold, courses: [{ n: 1 }] });
  });
  it('refuses unknown lands and empty pockets, and changes nothing then', async () => {
    const s = await rich(24);
    for (const bad of ['atlantis', 3, null, 'constructor']) expect((await post(s, bad)).status).toBe(400);
    expect((await post(s, 'korean')).status).toBe(409);
    expect((await s.progress(A))!).toMatchObject({ gold: 240, courses: [] });
  });
});
