import { describe, expect, it } from 'vitest';
import { partyOf as party, type Snapshot } from './party.js';
import { derive } from './rules.js';
import { ingredientLevel, LEVEL_COST } from './tables.js';

const save = (xp: number, o: Partial<Snapshot> = {}): Snapshot => ({ xp, cuisines: {}, ingredients: {}, dishes: {}, ...o });
const dish = (cooks: number, rewarded = cooks) => ({ cooks, rewarded, staple: rewarded >= 3, first: null });
const cz = (points: number, stars: number, dishes = 1, staples = 0) => ({ points, staples, dishes, stars });
const ing = (score: number) => ({ score, ...ingredientLevel(score) });
const partyOf = (d: string, b: Snapshot | null, a: Snapshot, home?: string) => party(d, b, a, { korean: 3, thai: 1 }, home);

describe('partyOf', () => {
  it('fills the bar inside one level', () => {
    const p = partyOf('a', save(10), save(40));
    expect(p.xp).toBe(30);
    expect(p.runs).toEqual([{ level: 1, from: 10, to: 40, xpFrom: 10, xpTo: 40, next: LEVEL_COST[0] }]);
    expect(p.levelUp).toBeNull();
  });
  it('splits the bar at every level passed, and the pieces add up to the XP earned', () => {
    const p = partyOf('a', save(90), save(260));
    expect(p.runs.map(r => r.level)).toEqual([1, 2, 3]);
    expect(p.runs[0].to).toBe(100);
    expect(p.runs[1]).toMatchObject({ from: 0, to: 100 });
    expect(p.runs.reduce((s, r) => s + r.xpTo - r.xpFrom, 0)).toBe(170);
    expect(p.levelUp).toMatchObject({ level: 3, newRank: false });
  });
  it('landing exactly on a level starts the next bar empty', () => {
    const p = partyOf('a', save(0), save(LEVEL_COST[0]));
    expect(p.runs).toHaveLength(2);
    expect(p.runs[1]).toMatchObject({ level: 2, from: 0, to: 0 });
  });
  it('says when the rank changes', () => {
    const to5 = LEVEL_COST.slice(0, 5).reduce((a, b) => a + b, 0);
    expect(partyOf('a', save(to5 - 1), save(to5)).levelUp).toEqual({ level: 6, rank: 'Prep Cook', newRank: true });
  });
  it('holds a full bar at the top level', () => {
    const all = LEVEL_COST.reduce((a, b) => a + b, 0);
    const p = partyOf('a', save(all), save(all + 30));
    expect(p.runs).toEqual([expect.objectContaining({ level: 40, from: 100, to: 100, next: null })]);
  });
  it('shows region and ingredient progress without a star or level', () => {
    const p = partyOf('a', save(0, { dishes: { a: dish(1) }, cuisines: { korean: cz(7, 1) }, ingredients: { garlic: ing(12), rice: ing(30) } }),
      save(40, { dishes: { a: dish(2) }, cuisines: { korean: cz(8, 1) }, ingredients: { garlic: ing(13), rice: ing(30) } }), 'korean');
    expect(p.gains).toEqual([
      { kind: 'cuisine', id: 'korean', stars: 1, was: 1, fresh: false, staplesLeft: 0, add: 1, runs: [{ from: 7 / 15 * 100, to: 8 / 15 * 100, at: 8, goal: 15 }] },
      { kind: 'ingredient', id: 'garlic', level: 1, was: 1, add: 1, runs: [{ from: 2 / 15 * 100, to: 20, at: 3, goal: 15 }] },
    ]);
  });
  it('fills the bar and starts the next one when a star or level is reached', () => {
    const p = partyOf('a', save(0, { cuisines: { korean: cz(4, 0) }, ingredients: { garlic: ing(9) } }),
      save(90, { dishes: { a: dish(1) }, cuisines: { korean: cz(6, 1) }, ingredients: { garlic: ing(13), sumac: ing(7) } }), 'korean');
    expect(p.gains[0]).toMatchObject({ stars: 1, was: 0, runs: [{ from: 80, to: 100, goal: 5 }, { from: 4 / 15 * 100, to: 40, at: 6, goal: 15 }] });
    expect(p.gains[1]).toMatchObject({ id: 'garlic', level: 1, was: 0, runs: [{ from: 90, to: 100, goal: 10 }, { from: 0, to: 20, at: 3, goal: 15 }] });
    expect(p.gains[2]).toMatchObject({ id: 'sumac', level: 0, was: 0, runs: [{ from: 0, to: 70 }] });
  });
  it('counts the staples still needed once the points are there, and holds a full bar at 5 stars', () => {
    const at = (b: ReturnType<typeof cz>, a: ReturnType<typeof cz>) => partyOf('a', save(0, { cuisines: { korean: b } }), save(9, { cuisines: { korean: a } })).gains[0];
    expect(at(cz(29, 2), cz(31, 2, 1, 1))).toMatchObject({ staplesLeft: 2, runs: [{ to: 100 }] });
    expect(at(cz(80, 5, 1, 9), cz(82, 5, 1, 9))).toMatchObject({ staplesLeft: 0, runs: [{ from: 100, to: 100, goal: null }] });
  });
  it('a new cuisine is fresh, and the dish\'s own cuisine comes first', () => {
    const p = partyOf('a', save(0), save(80, { dishes: { a: dish(1) }, cuisines: { korean: cz(2, 0), thai: cz(2, 0) } }), 'thai');
    expect(p).toMatchObject({ firstCook: true, cooks: 1, staple: false, paid: true });
    expect(p.gains.map(g => g.id)).toEqual(['thai', 'korean']);
    expect(p.gains[0]).toMatchObject({ fresh: true, runs: [{ from: 0, to: 40 }] });
  });
  it('still shows the region when a dish past its staple adds no points', () => {
    const c = { korean: cz(20, 2, 3, 1) };
    expect(partyOf('a', save(0, { dishes: { a: dish(3) }, cuisines: c }), save(5, { dishes: { a: dish(4) }, cuisines: c }), 'korean').gains)
      .toMatchObject([{ id: 'korean', runs: [{ from: 20 / 30 * 100, to: 20 / 30 * 100 }] }]);
  });
  it('marks the third cook as the staple, once', () => {
    expect(partyOf('a', save(0, { dishes: { a: dish(2) } }), save(65, { dishes: { a: dish(3) } })).staple).toBe(true);
    expect(partyOf('a', save(65, { dishes: { a: dish(3) } }), save(70, { dishes: { a: dish(4) } })).staple).toBe(false);
  });
  it('a cook past the daily cap earns nothing and says so', () => {
    const p = partyOf('a', save(50, { dishes: { a: dish(1) } }), save(50, { dishes: { a: dish(2, 1) } }), 'korean');
    expect(p).toMatchObject({ xp: 0, runs: [], paid: false, gains: [], firstCook: false });
  });
  it('lists every award the cook added, in showing order, adding up to the XP', () => {
    const p = partyOf('a', save(100, { awards: ['cook:b:1', 'cuisine:korean'] }),
      save(225, { awards: ['cook:a:1', 'cook:b:1', 'cuisine:korean', 'cuisine:thai', 'inglevel:garlic:2', 'star:thai:1'],
        dishes: { a: dish(1) }, cuisines: { thai: cz(5, 1) }, ingredients: { garlic: ing(25) } }), 'thai');
    expect(p.awards.map(a => [a.key, a.xp])).toEqual([['cook:a:1', 30], ['cuisine:thai', 50], ['star:thai:1', 25], ['inglevel:garlic:2', 20]]);
  });
  it('falls back to one amount when the keys do not explain the XP', () => {
    expect(partyOf('a', save(100), save(140, { awards: ['cook:a:1'] })).awards).toEqual([{ key: 'other', kind: 'other', id: '', n: 1, xp: 40, coin: 0 }]);
    expect(partyOf('a', save(100), save(100)).awards).toEqual([]);
  });
});

describe('a course', () => {
  it('shows its progress and pays the last cook its bonus', () => {
    const dishes = Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, cuisines: ['peruvian'], flavors: [] }));
    const cooks = dishes.map((d, i) => ({ dishId: d.id, at: `2027-01-${10 + i}T12:00:00Z`, loggedAt: `2027-01-${10 + i}T12:05:00Z`, imported: false }));
    const set = [{ land: 'peruvian', legs: [{ from: '2027-01-10T00:00:00Z', day: '2027-01-10' }], n: 0 }];
    const save = (n: number) => derive(dishes, cooks.slice(0, n), { size: { peruvian: 2 } }, [], set);
    const p = partyOf('p7', save(7), save(8), 'peruvian');
    expect(p.gains.find(g => g.kind === 'course')).toMatchObject({ id: 'peruvian', done: true, add: 1, runs: [{ from: 87.5, to: 100, at: 8, goal: 8 }] });
    expect(p.awards.map(a => a.key)).toEqual(expect.arrayContaining(['course:peruvian:8', 'coursedone:peruvian']));
    expect(p.awards.reduce((t, a) => t + a.xp, 0)).toBe(p.xp);
  });
});
