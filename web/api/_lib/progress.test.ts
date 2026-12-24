import { describe, expect, it } from 'vitest';
import { derive } from '../../src/game/rules.js';
import { RULES_VERSION } from '../../src/game/tables.js';
import { memStore } from './memStore.js';
import { recompute, toGameState, toRulesCook } from './progress.js';
import type { CookRow } from './store.js';

const P = '00000000-0000-0000-0000-00000000000a';
const cook = (over: Partial<CookRow>): CookRow => ({
  id: 'c', player: P, dish: 'bulgogi', cookedAt: null, utcOffset: null, loggedAt: null, imported: true, note: null, clientId: null, photo: null, private: false, ...over,
});

describe('toRulesCook', () => {
  it('rebuilds the local time with its offset', () => {
    const c = toRulesCook(cook({ cookedAt: '2026-12-17T01:00:00.000Z', utcOffset: -300, loggedAt: '2026-12-17T01:05:00.000Z', imported: false }));
    expect(c.at).toBe('2026-12-16T20:00:00-05:00');
    expect(c.loggedAt).toBe('2026-12-17T01:05:00.000Z');
    expect(c.imported).toBe(false);
  });
  it('keeps positive and half-hour offsets', () => {
    expect(toRulesCook(cook({ cookedAt: '2026-12-16T20:00:00.000Z', utcOffset: 330, loggedAt: 'x', imported: false })).at).toBe('2026-12-17T01:30:00+05:30');
  });
  it('gives imported cooks no time', () => {
    expect(toRulesCook(cook({})).at).toBeNull();
  });
});

describe('recompute', () => {
  it('saves what derive computes', async () => {
    const s = memStore();
    for (let i = 0; i < 3; i++) await s.insertCook({ ...cook({}), id: undefined } as never);
    const row = await recompute(s, P, '2026-12-16T00:00:00.000Z');
    expect(row.dishes.bulgogi.staple).toBe(true);
    const want = derive([{ id: 'bulgogi', cuisines: ['korean'], flavors: [] }], (await s.cooks(P)).map(toRulesCook), { size: await s.cuisineSizes() });
    expect(row.xp).toBe(want.xp);
    expect(row.level).toBe(want.level.level);
    expect(row.rulesVersion).toBe(RULES_VERSION);
    expect(await s.progress(P)).toEqual(row);
  });
});

describe('toGameState', () => {
  it('round-trips the snapshot', async () => {
    const s = memStore();
    await s.insertCook({ ...cook({}) });
    const row = await recompute(s, P, '2026-12-16T00:00:00.000Z');
    const gs = toGameState(row);
    expect(gs.cuisines).toEqual(row.cuisines);
    expect(gs.xp).toBe(row.xp);
    expect(gs.level.level).toBe(row.level);
    expect(gs.events).toEqual([]);
  });
});
