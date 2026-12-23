import { describe, expect, it } from 'vitest';
import { getMe, postCook, postQuest } from './handlers.js';
import type { memStore } from './memStore.js';
import { approvalRewards, dayOf, recompute } from './progress.js';
import type { ProgressRow } from './store.js';
import { veteran } from './veteran.js';

const A = '00000000-0000-0000-0000-00000000000a';
const me = async (s: ReturnType<typeof memStore>, now: string, today?: string) => ((await getMe(s, A, now, undefined, false, today)).body as { progress: ProgressRow }).progress;
const cook = (s: ReturnType<typeof memStore>, at: string, now: string, dish = 'bulgogi') => postCook(s, A, { dish, at, clientId: crypto.randomUUID() }, now);
const periods = (p: ProgressRow | null) => p?.quests.filter(q => q.kind !== 'bounty').map(q => q.period);

describe('dayOf', () => {
  it('takes the player\'s day only when it can be right somewhere', () => {
    const now = '2027-01-04T03:00:00.000Z';
    expect(dayOf('2027-01-03', now)).toBe('2027-01-03');
    expect(dayOf('2027-02-01', now)).toBe('2027-01-04');
    expect(dayOf('junk', now)).toBe('2027-01-04');
    expect(dayOf(null, now)).toBe('2027-01-04');
  });
});

describe('quests and coins on the server', () => {
  it('has none before they start, then picks and keeps them', async () => {
    const s = await veteran(A);
    expect(periods(await me(s, '2026-12-23T12:00:00.000Z'))).toEqual([]);
    const p = await me(s, '2027-01-04T12:00:00.000Z');
    expect(periods(p)).toEqual(['2027-01-04', '2027-01']);
    expect((await me(s, '2027-01-05T12:00:00.000Z')).quests).toEqual(p.quests);
  });
  it('uses the player\'s own day', async () => {
    const s = await veteran(A);
    // still Sunday, and still last week, in New York
    expect(periods(await me(s, '2027-01-04T03:00:00.000Z', '2027-01-03'))).toEqual(['2027-01', '2026-12-28']);
  });
  it('pays a cook at once and its task when claimed, and answers with the save that already had the quests', async () => {
    const s = await veteran(A);
    const r = (await cook(s, '2027-01-04T19:00:00-05:00', '2027-01-05T00:05:00.000Z')).body as { before: ProgressRow; progress: ProgressRow };
    expect(r.before.quests[0].quests[0]).toMatchObject({ goal: { t: 'cooks', of: 3 }, n: 0 });
    expect(r.progress.quests[0].quests[0]).toMatchObject({ n: 1, done: false });
    expect(r.progress.gold).toBeGreaterThanOrEqual(10);
    await cook(s, '2027-01-04T19:10:00-05:00', '2027-01-05T00:15:00.000Z');
    const last = (await cook(s, '2027-01-04T19:20:00-05:00', '2027-01-05T00:25:00.000Z')).body as { progress: ProgressRow };
    expect(last.progress.quests[0].quests[0]).toMatchObject({ n: 3, done: true });
    expect(last.progress.awards).not.toContain('task:2027-01-04:1');
    const now = '2027-01-12T12:00:00.000Z', take = (slot: string) => postQuest(s, A, { claim: { kind: 'week', period: '2027-01-04', slot } }, now);
    const got = await take('1'); // a week later
    expect(got.status).toBe(200);
    const p = (got.body as { progress: ProgressRow }).progress;
    expect(p.gold).toBe(last.progress.gold + 10);
    expect(p.awards).toContain('task:2027-01-04:1');
    expect((await take('1')).status).toBe(409);
    expect((await take('9')).status).toBe(404);
    expect((await postQuest(s, A, { claim: { kind: 'day' } }, now)).status).toBe(400);
    expect((await s.progress(A))!.gold).toBe(p.gold);
  });
  it('starts the new week for a cook logged from a page left open over the weekend', async () => {
    const s = await veteran(A);
    await me(s, '2027-01-04T12:00:00.000Z');
    const r = (await cook(s, '2027-01-11T08:00:00-05:00', '2027-01-11T13:05:00.000Z')).body as { progress: ProgressRow };
    expect(r.progress.quests[0]).toMatchObject({ kind: 'week', period: '2027-01-11' });
    expect(r.progress.quests[0].quests[0].n).toBe(1);
  });
  it('counts a cook logged late toward the week it was cooked', async () => {
    const s = await veteran(A);
    await me(s, '2027-01-04T12:00:00.000Z');
    const r = (await cook(s, '2027-01-09T19:00:00-05:00', '2027-01-12T13:00:00.000Z')).body as { progress: ProgressRow };
    const n = (w: string) => r.progress.quests.find(q => q.period === w)!.quests[0].n;
    expect([n('2027-01-04'), n('2027-01-11')]).toEqual([1, 0]);
  });
  it('swaps one quest a month', async () => {
    const s = await veteran(A), now = '2027-01-05T12:00:00.000Z';
    const was = (await me(s, now)).quests.find(q => q.kind === 'month')!;
    const swap = (slot: string, period = '2027-01') => postQuest(s, A, { swap: { period, slot } }, now);
    expect((await swap('small', '2026-12')).status).toBe(404);
    expect((await swap('1')).status).toBe(404);
    expect((await postQuest(s, A, {}, now)).status).toBe(400);
    const r = await swap('small');
    expect(r.status).toBe(200);
    const next = (r.body as { progress: ProgressRow }).progress.quests.find(q => q.kind === 'month')!;
    expect(next.quests[0].goal).not.toEqual(was.quests[0].goal);
    expect(next.quests.slice(1)).toEqual(was.quests.slice(1));
    expect((await swap('medium')).status).toBe(409);
    expect((await me(s, now)).quests.find(q => q.kind === 'month')).toEqual(next);
  });
  it('shows quest progress in the reward of a dish approved later', async () => {
    const s = await veteran(A, undefined, [], { dishes: [{ id: 'mine', name: 'Mine', cuisines: ['korean'], ingredients: [], status: 'pending', source: 'player', addedBy: A, sprite: { v: 0, handmade: true } }] });
    await cook(s, '2027-01-04T19:00:00-05:00', '2027-01-05T00:05:00.000Z', 'mine');
    expect((await s.progress(A))!.quests[0].quests[0].n).toBe(0);
    await s.updateDish('mine', { status: 'live' });
    const saved = await recompute(s, A, '2027-01-08T00:00:00.000Z');
    const [r] = await approvalRewards(s, A, ['mine'], saved);
    expect(r!.before.quests![0].quests[0].n).toBe(0);
    expect(r!.after.quests![0].quests[0].n).toBe(1);
  });
});
