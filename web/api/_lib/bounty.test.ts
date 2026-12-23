import { describe, expect, it } from 'vitest';
import { postQuest } from './handlers.js';
import type { memStore } from './memStore.js';
import { recompute } from './progress.js';
import type { ProgressRow } from './store.js';
import { veteran } from './veteran.js';

const A = '00000000-0000-0000-0000-00000000000a', NOW = '2026-12-23T12:00:00.000Z', DAY = '2026-12-23';
const post = async (s: ReturnType<typeof memStore>, body: unknown) => { const r = await postQuest(s, A, body, NOW, DAY); return { status: r.status, p: (r.body as { progress: ProgressRow }).progress }; };

describe('bounties on the server', () => {
  it('takes the price once and keeps the one chosen', async () => {
    const s = await veteran(A), p = await recompute(s, A, NOW, DAY);
    expect(p.quests).toMatchObject([{ kind: 'bounty', period: '2026-12' }]);
    expect((await post(s, { bounty: 'a' })).status).toBe(409);
    await s.saveProgress({ ...p, awards: [...p.awards, ...Array.from({ length: 20 }, (_, i) => `cook:d${i}:1`)] });
    expect((await post(s, { bounty: 3 })).status).toBe(400);
    const r = await post(s, { bounty: 'c' });
    expect(r.p).toMatchObject({ gold: 50, quests: [{ taken: { at: NOW, day: DAY }, quests: [{ slot: 'c' }] }] });
    expect((await post(s, { bounty: 'c' })).status).toBe(409);
    expect((await post(s, { claim: { kind: 'bounty', period: '2026-12', slot: 'c' } })).status).toBe(409);
    expect((await s.progress(A))!.gold).toBe(50);
  });
});
