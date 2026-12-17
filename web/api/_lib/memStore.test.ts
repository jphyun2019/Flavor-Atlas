import { describe, expect, it } from 'vitest';
import { memStore } from './memStore.js';
import type { SpriteData } from '../../src/sprite/types.js';

const P = '00000000-0000-4000-8000-00000000000a';
const Q = '00000000-0000-4000-8000-00000000000b';
const NOW = '2026-12-17T12:00:00.000Z';
const sprite = (by: string): SpriteData => ({ v: 1, steps: [{ op: 'plate' }], model: 'm', chosenBy: by, createdAt: NOW });
const cook = (player: string, dish: string, clientId: string | null = null) => ({
  player, dish, cookedAt: NOW, utcOffset: 0, loggedAt: NOW, imported: false, note: null, clientId,
});

describe('memStore additions', () => {
  it('first sprite pick wins', async () => {
    const s = memStore();
    expect(await s.setSpriteIfEmpty('japchae', sprite(P))).toBeNull();
    expect(await s.setSpriteIfEmpty('japchae', sprite(Q))).toEqual(sprite(P));
    expect((await s.dishes(['japchae']))[0].sprite).toEqual(sprite(P));
  });
  it('finds a cook by client id', async () => {
    const s = memStore();
    const c = await s.insertCook(cook(P, 'bulgogi', '11111111-1111-4111-8111-111111111111'));
    expect((await s.cookByClientId(P, '11111111-1111-4111-8111-111111111111'))?.id).toBe(c.id);
    expect(await s.cookByClientId(Q, '11111111-1111-4111-8111-111111111111')).toBeNull();
  });
  it('ignores expired drafts', async () => {
    const s = memStore();
    await s.putDraft({ id: 'd1', player: P, key: 'japchae', options: [], status: 'held', createdAt: '2026-12-16T10:00:00.000Z', expiresAt: '2026-12-17T10:00:00.000Z' });
    expect(await s.draftFor(P, 'japchae', NOW)).toBeNull();
    await s.putDraft({ id: 'd2', player: P, key: 'japchae', options: [], status: 'held', createdAt: NOW, expiresAt: '2026-12-18T12:00:00.000Z' });
    expect((await s.draftFor(P, 'japchae', NOW))?.id).toBe('d2');
    expect(await s.draftFor(Q, 'japchae', NOW)).toBeNull();
  });
  it('moves cooks and names the players', async () => {
    const s = memStore();
    await s.insertCook(cook(P, 'old_dish'));
    await s.insertCook(cook(Q, 'old_dish'));
    await s.insertCook(cook(Q, 'bulgogi'));
    expect((await s.moveCooks('old_dish', 'japchae')).sort()).toEqual([P, Q]);
    expect(await s.playersWithCooksOf('old_dish')).toEqual([]);
    expect((await s.playersWithCooksOf('japchae')).sort()).toEqual([P, Q]);
  });
  it('refunds failed AI calls from the count but not the spend', async () => {
    const s = memStore();
    const a = await s.aiStart({ player: P, kind: 'sprite', dish: 'japchae', model: 'm', startedAt: NOW });
    await s.aiFinish(a, { inputTokens: 1, outputTokens: 1, costMicros: 500, ok: false, finishedAt: NOW });
    await s.aiStart({ player: P, kind: 'sprite', dish: 'japchae', model: 'm', startedAt: NOW });
    expect(await s.aiCount(P, 'sprite', '2026-12-16T12:00:00.000Z', '2026-12-16T12:00:00.000Z')).toBe(1);
    expect(await s.aiSpend('2026-12-17T00:00:00.000Z')).toBe(500);
  });
  it('keeps notices until the player marks them seen', async () => {
    const s = memStore();
    await s.addNotice(P, 'approved', 'japchae', null, NOW);
    const [n] = await s.notices(P);
    expect(n.kind).toBe('approved');
    expect(await s.notices(P)).toHaveLength(1);
    await s.markNoticesSeen(P, [n.id], NOW);
    expect(await s.notices(P)).toEqual([]);
  });
  it('checks expire after an hour', async () => {
    const s = memStore();
    const id = await s.putCheck({ player: P, input: { name: 'X' }, verdict: {}, createdAt: '2026-12-17T10:30:00.000Z' });
    expect(await s.check(id, P, NOW)).toBeNull();
    const id2 = await s.putCheck({ player: P, input: { name: 'X' }, verdict: {}, createdAt: '2026-12-17T11:30:00.000Z' });
    expect((await s.check(id2, P, NOW))?.id).toBe(id2);
    expect(await s.check(id2, Q, NOW)).toBeNull();
  });
  it('pending dishes: name clash, count, rejected names', async () => {
    const s = memStore();
    const d = { name: 'Kimchi pancake', cuisines: ['korean'], ingredients: [], category: 'pancake', proposal: { input: { name: 'kimchi jeon' }, check: 'c', createdAt: NOW }, sprite: sprite(P) };
    await s.insertPendingDish('kimchi_pancake', d, P);
    await expect(s.insertPendingDish('kimchi_pancake_2', d, Q)).rejects.toThrow();
    expect(await s.pendingCount(P)).toBe(1);
    expect((await s.pendingDishes()).map(x => x.id)).toEqual(['kimchi_pancake']);
    await s.updateDish('kimchi_pancake', { status: 'rejected' });
    expect(await s.rejectedName('kimchi pancake', 'korean')).toBe(true);
    expect(await s.pendingCount(P)).toBe(0);
  });
});
