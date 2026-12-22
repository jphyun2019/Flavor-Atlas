import { describe, expect, it } from 'vitest';
import type { AiRequest, Model } from './ai.js';
import { getMe } from './handlers.js';
import { memStore } from './memStore.js';
import { partyOf, type Snapshot } from '../../src/game/party.js';
import { recompute } from './progress.js';
import { adminDish, adminSprite, getPending } from './queue.js';
import type { Store } from './store.js';

const ADMIN = '00000000-0000-4000-8000-0000000000ad';
const P = '00000000-0000-4000-8000-00000000000a';
const Q = '00000000-0000-4000-8000-00000000000b';
const NOW = '2026-12-17T12:00:00.000Z';
const LIVE = { status: 'live' as const, source: 'research' as const, addedBy: null };
const proposal = (name: string) => ({ input: { name }, check: 'c1', reason: 'A real dish.', close: ['japchae'], createdAt: NOW });
const PENDING = { status: 'pending' as const, source: 'player' as const, sprite: { v: 0 as const, handmade: true as const } };

function fake(json: unknown): Model & { reqs: AiRequest[] } {
  const m = { reqs: [] as AiRequest[], async call(req: AiRequest) { m.reqs.push(req); return { json, inputTokens: 100, outputTokens: 100, cacheReadTokens: 0, model: req.model }; } };
  return m;
}
async function store(): Promise<Store & ReturnType<typeof memStore>> {
  const s = memStore({
    dishes: [
      { id: 'japchae', name: 'Japchae', cuisines: ['korean'], ingredients: ['soy_sauce'], ...LIVE, sprite: { v: 0, handmade: true } },
      { id: 'kimchi_pancake', name: 'Kimchi pancake', cuisines: ['korean'], ingredients: ['soy_sauce'], ...PENDING, addedBy: P, category: 'snack', proposal: proposal('kimchi jeon') },
      { id: 'kimchi_pancake_2', name: 'Kimchi Pancake', cuisines: ['korean'], ingredients: [], ...PENDING, addedBy: Q, category: 'snack', proposal: proposal('kimchijeon') },
    ],
  });
  for (const id of [P, Q, ADMIN]) await s.upsertProfile({ id, chefName: 'Chef', onboardedAt: NOW });
  const cook = (player: string, dish: string, at: string) => s.insertCook({ player, dish, cookedAt: at, utcOffset: 0, loggedAt: at, imported: false, note: null, clientId: crypto.randomUUID() });
  await cook(P, 'kimchi_pancake', '2026-12-17T10:00:00.000Z');
  await cook(Q, 'kimchi_pancake_2', '2026-12-17T10:00:00.000Z');
  return s;
}
const body = (r: { body: unknown }) => r.body as Record<string, unknown>;
const points = async (s: Store, player: string, cuisine: string) => {
  const p = await s.progress(player);
  return p?.cuisines[cuisine]?.points ?? 0;
};

describe('admin queue', () => {
  it('is admin only', async () => {
    const s = await store(), m = () => fake({ aliases: [] });
    expect((await getPending(s, false)).status).toBe(403);
    expect((await adminDish(s, m, P, 'kimchi_pancake', { action: 'reject' }, NOW, false)).status).toBe(403);
    expect((await adminSprite(s, m, P, 'kimchi_pancake', {}, NOW, false)).status).toBe(403);
  });
  it('lists pending dishes with proposals, cook counts and likely copies grouped', async () => {
    const r = await getPending(await store(), true);
    const groups = body(r).groups as { dishes: { id: string; players: number; proposal: { input: { name: string } } }[] }[];
    expect(groups).toHaveLength(1);
    expect(groups[0].dishes.map(d => d.id).sort()).toEqual(['kimchi_pancake', 'kimchi_pancake_2']);
    expect(groups[0].dishes[0]).toMatchObject({ players: 1, proposal: { input: { name: expect.any(String) } } });
  });
  it('approves with a cuisine edit: the proposer\'s points land in that cuisine, aliases are added, a notice appears once', async () => {
    const s = await store(), m = fake({ aliases: ['Kimchi Jeon', 'kimchijeon', 'x'.repeat(200)] });
    const r = await adminDish(s, () => m, ADMIN, 'kimchi_pancake', { action: 'approve', edits: { cuisines: ['japanese'] } }, NOW, true);
    expect(r.status).toBe(200);
    const d = s.catalog.find(x => x.id === 'kimchi_pancake')!;
    expect(d).toMatchObject({ status: 'live', cuisines: ['japanese'], aliases: ['kimchi jeon', 'kimchijeon'] });
    // the player's typed words are not left on a public dish
    expect((d as { proposal?: unknown }).proposal ?? null).toBeNull();
    expect(await points(s, P, 'japanese')).toBeGreaterThan(0);
    expect(await points(s, P, 'korean')).toBe(0);
    expect(s.aiRows[0]).toMatchObject({ kind: 'alias', dish: 'kimchi_pancake' });
    const me = body(await getMe(s, P, NOW));
    expect(me.notices).toEqual([expect.objectContaining({ kind: 'approved', dish: 'kimchi_pancake' })]);
    // shown again until the site says the player saw it (a lost response loses nothing)
    expect(body(await getMe(s, P, NOW)).notices).toHaveLength(1);
    const { patchProfile } = await import('./handlers.js');
    expect((await patchProfile(s, P, { seenNotices: (me.notices as { id: string }[]).map(n => n.id) }, NOW)).status).toBe(200);
    expect(body(await getMe(s, P, NOW)).notices).toEqual([]);
  });
  it('approves even when the alias call is refused', async () => {
    const s = await store();
    const r = await adminDish(s, () => { throw new Error('no key'); }, ADMIN, 'kimchi_pancake', { action: 'approve' }, NOW, true);
    expect(r.status).toBe(200);
    expect(s.catalog.find(x => x.id === 'kimchi_pancake')!.status).toBe('live');
  });
  it('refuses bad edits', async () => {
    const s = await store(), m = () => fake({ aliases: [] });
    for (const edits of [{ cuisines: ['atlantis'] }, { ingredients: ['unobtainium'] }, { category: 'spaceship' }, { name: 'Japchae' }, { name: '<b>' }]) {
      expect((await adminDish(s, m, ADMIN, 'kimchi_pancake', { action: 'approve', edits }, NOW, true)).status).toBe(400);
    }
    expect(s.catalog.find(x => x.id === 'kimchi_pancake')!.status).toBe('pending');
    expect((await adminDish(s, m, ADMIN, 'japchae', { action: 'approve' }, NOW, true)).status).toBe(409);
    expect((await adminDish(s, m, ADMIN, 'nope', { action: 'reject' }, NOW, true)).status).toBe(404);
  });
  it('merges a copy into a live dish: cooks move and pay, the copy is deleted, its sprite archived', async () => {
    const s = await store(), m = () => fake({ aliases: [] });
    expect(await points(s, Q, 'korean')).toBe(0);
    const r = await adminDish(s, m, ADMIN, 'kimchi_pancake_2', { action: 'merge', into: 'japchae' }, NOW, true);
    expect(r.status).toBe(200);
    expect(s.catalog.find(x => x.id === 'kimchi_pancake_2')).toBeUndefined();
    expect(s.cookRows.filter(c => c.player === Q).map(c => c.dish)).toEqual(['japchae']);
    expect(await points(s, Q, 'korean')).toBeGreaterThan(0);
    expect(body(await getMe(s, Q, NOW)).notices).toEqual([expect.objectContaining({ kind: 'merged', dish: 'kimchi_pancake_2', into: 'japchae' })]);
    expect((await adminDish(s, m, ADMIN, 'kimchi_pancake', { action: 'merge', into: 'kimchi_pancake' }, NOW, true)).status).toBe(400);
  });
  it('a merge recomputes and notifies every moved player before the old dish is deleted', async () => {
    const s = await store(), m = () => fake({ aliases: [] });
    const order: string[] = [];
    const wrapped: Store = { ...s,
      addNotice: async (...a) => { order.push('notice'); return s.addNotice(...a); },
      deleteDish: async id => { order.push('delete'); return s.deleteDish(id); } };
    expect((await adminDish(wrapped, m, ADMIN, 'kimchi_pancake_2', { action: 'merge', into: 'japchae' }, NOW, true)).status).toBe(200);
    expect(order).toEqual(['notice', 'delete']);
    expect(await points(s, Q, 'korean')).toBeGreaterThan(0);
  });
  it('merges into another pending dish: cooks move but still pay nothing', async () => {
    const s = await store(), m = () => fake({ aliases: [] });
    await adminDish(s, m, ADMIN, 'kimchi_pancake_2', { action: 'merge', into: 'kimchi_pancake' }, NOW, true);
    expect(s.cookRows.filter(c => c.player === Q).map(c => c.dish)).toEqual(['kimchi_pancake']);
    expect(await points(s, Q, 'korean')).toBe(0);
  });
  it('rejects: cooks stay saved, pay nothing, and a notice appears', async () => {
    const s = await store(), m = () => fake({ aliases: [] });
    expect((await adminDish(s, m, ADMIN, 'kimchi_pancake', { action: 'reject' }, NOW, true)).status).toBe(200);
    expect(s.catalog.find(x => x.id === 'kimchi_pancake')!.status).toBe('rejected');
    expect((s.catalog.find(x => x.id === 'kimchi_pancake') as { proposal?: unknown }).proposal ?? null).toBeNull();
    expect(s.cookRows.filter(c => c.player === P)).toHaveLength(1);
    expect(await points(s, P, 'korean')).toBe(0);
    expect(body(await getMe(s, P, NOW)).notices).toEqual([expect.objectContaining({ kind: 'rejected' })]);
  });
  it('shows admins the pending count on /api/me', async () => {
    const s = await store();
    expect(body(await getMe(s, ADMIN, NOW, undefined, true)).pendingCount).toBe(2);
    expect(body(await getMe(s, P, NOW)).pendingCount).toBeUndefined();
  });
});

describe('what an approval paid', () => {
  const add = (s: Store, player: string, dish: string, at: string) => s.insertCook({ player, dish, cookedAt: at, utcOffset: 0, loggedAt: at, imported: false, note: null, clientId: crypto.randomUUID() });
  const approve = (s: Store, id: string) => adminDish(s, () => fake({ aliases: [] }), ADMIN, id, { action: 'approve' }, NOW, true);
  type Told = { dish: string; reward?: { before: Snapshot; after: Snapshot } };
  const told = async (s: Store) => { const b = body(await getMe(s, P, NOW)); return { notices: b.notices as Told[], progress: b.progress as Snapshot }; };
  const core = (p: Snapshot) => ({ xp: p.xp, cuisines: p.cuisines, ingredients: p.ingredients, awards: p.awards });

  it('comes with the approved notice: the save as it was, and as it is now', async () => {
    const s = await store();
    await add(s, P, 'japchae', '2026-12-17T09:00:00.000Z');
    await add(s, P, 'kimchi_pancake', '2026-12-17T11:00:00.000Z');
    const was = await recompute(s, P, NOW);
    await approve(s, 'kimchi_pancake');
    const { notices: [n], progress } = await told(s);
    expect(core(n.reward!.before)).toEqual(core(was));
    expect(core(n.reward!.after)).toEqual(core(progress));
    const party = partyOf('kimchi_pancake', n.reward!.before, n.reward!.after, { korean: 3 }, 'korean');
    expect(party).toMatchObject({ paid: true, cooks: 2, xp: progress.xp - was.xp });
    expect(party.awards.slice(0, 2).map(a => a.key)).toEqual(['cook:kimchi_pancake:1', 'cook:kimchi_pancake:2']);
  });
  it('gives two approvals their own share, one after the other', async () => {
    const s = await store();
    await add(s, P, 'kimchi_pancake_2', '2026-12-17T11:00:00.000Z');
    const was = await recompute(s, P, NOW);
    await approve(s, 'kimchi_pancake');
    s.catalog.find(d => d.id === 'kimchi_pancake_2')!.name = 'Another pancake';
    await approve(s, 'kimchi_pancake_2');
    const { notices: [a, b], progress } = await told(s);
    expect(a.reward!.before.xp).toBe(was.xp);
    expect(a.reward!.after).toEqual(b.reward!.before);
    expect(b.reward!.after.xp).toBe(progress.xp);
    expect(a.reward!.after.xp).toBeGreaterThan(a.reward!.before.xp);
    expect(b.reward!.after.xp).toBeGreaterThan(b.reward!.before.xp);
  });
  it('is left out when nothing was paid: a rejected dish, or cooks deleted since', async () => {
    const s = await store();
    await adminDish(s, () => fake({}), ADMIN, 'kimchi_pancake', { action: 'reject' }, NOW, true);
    expect((await told(s)).notices[0].reward).toBeUndefined();
    const t = await store();
    await approve(t, 'kimchi_pancake');
    await t.deleteCook(P, t.cookRows.find(c => c.player === P)!.id);
    await recompute(t, P, NOW);
    expect((await told(t)).notices[0].reward).toBeUndefined();
  });
});

describe('admin sprite redraw', () => {
  const steps = [{ op: 'bowl', fill: '#aa3322' }, { op: 'scatter', n: 3, motif: 'green' }];
  // answers both the plan call and the drawing calls
  const THREE = { designs: ['a', 'b', 'c'], palette: {}, stamps: {}, draw: [{ op: 'plate' }, { op: 'mound', cx: 12, cy: 12, rx: 7, ry: 4, color: '#c8431e' }] };
  it('draws a new set for a pending or live dish and sets the pick', async () => {
    const s = await store(), m = () => fake(THREE);
    const r = await adminSprite(s, m, ADMIN, 'kimchi_pancake', {}, NOW, true);
    expect(r.status).toBe(200);
    const draftId = body(r).draftId as string;
    expect((await adminSprite(s, m, ADMIN, 'kimchi_pancake', { draftId, option: 9 }, NOW, true)).status).toBe(400);
    expect((await adminSprite(s, m, ADMIN, 'kimchi_pancake', { draftId, option: 1 }, NOW, true)).status).toBe(200);
    expect(s.catalog.find(x => x.id === 'kimchi_pancake')!.sprite).toMatchObject({ v: 1, chosenBy: ADMIN });
    expect(s.aiRows.filter(x => x.kind === 'redraw')).toHaveLength(1);
    expect((await adminSprite(s, m, ADMIN, 'kimchi_pancake', { draftId, option: 0 }, NOW, true)).status).toBe(404);
  });
});
