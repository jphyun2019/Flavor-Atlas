import { describe, expect, it } from 'vitest';
import { bestOf, factsOf, gridOf, isOpen, momentsOf, periodsOf, type RecapCook, type RecapData } from './recap.js';

const dish = (id: string, land: string, flavors: string[] = []) => ({ id, name: id, native: null, land, flavors, sprite: null });
let n = 0;
const cook = (d: string, day: string, over: Partial<RecapCook> = {}): RecapCook => ({ id: `c${++n}`, dish: d, day, private: false, photo: null, plate: null, likes: 0, ...over });
const data = (cooks: RecapCook[], over: Partial<RecapData> = {}): RecapData => ({
  period: '2026-12', cooks, marks: [], stars: {}, pals: [],
  dishes: { stew: dish('stew', 'korean', ['doenjang', 'doenjang', 'tofu']), bbq: dish('bbq', 'korean', ['soy_sauce']), pho: dish('pho', 'vietnamese', ['fish_sauce', 'tofu']), udon: dish('udon', 'japanese', ['soy_sauce']) }, ...over,
});

describe('which recaps there are', () => {
  it('needs three dated cooks, and lists a year before its months', () => {
    expect(periodsOf(['2026-11-30', '2026-12-01', '2026-12-02'])).toEqual([{ period: '2026', cooks: 3 }]);
    expect(periodsOf(['2026-12-01', '2026-12-01', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']).map(p => p.period)).toEqual(['2027', '2027-01', '2026', '2026-12']);
    expect(periodsOf([])).toEqual([]);
  });
  it('opens a month when it is over and a year on December 27, from 2027', () => {
    expect([isOpen('2026-12', '2026-12-31'), isOpen('2026-12', '2027-01-01')]).toEqual([false, true]);
    expect([isOpen('2026', '2027-02-01'), isOpen('2027', '2027-12-26'), isOpen('2027', '2027-12-27'), isOpen('2027', '2028-05-01')]).toEqual([false, false, true, true]);
  });
  it('lays out months of four, five and six weeks', () => {
    expect(gridOf('2026-12')).toEqual({ first: 2, days: 31, prev: 30, weeks: 5 });
    expect(gridOf('2026-02')).toMatchObject({ first: 0, days: 28, prev: 31, weeks: 4 });
    expect(gridOf('2027-05')).toMatchObject({ first: 6, days: 31, weeks: 6 });
  });
});

describe('the facts', () => {
  it('counts lands in the order they were cooked, dishes and ingredients once a cook', () => {
    const f = factsOf(data([cook('pho', '2026-12-01'), cook('stew', '2026-12-02'), cook('stew', '2026-12-03'), cook('bbq', '2026-12-04')]), false)!;
    expect(f.lands).toEqual([{ id: 'vietnamese', cooks: 1, dishes: [{ id: 'pho', cooks: 1 }] }, { id: 'korean', cooks: 3, dishes: [{ id: 'stew', cooks: 2 }, { id: 'bbq', cooks: 1 }] }]);
    expect(f).toMatchObject({ topLand: 'korean', topDish: 'stew', dishes: 3, newStars: 0 });
    expect(f.pantry).toEqual([{ id: 'tofu', cooks: 3 }, { id: 'doenjang', cooks: 2 }, { id: 'fish_sauce', cooks: 1 }, { id: 'soy_sauce', cooks: 1 }]);
  });
  it('leaves private cooks and what they brought out until they are asked for', () => {
    const a = cook('pho', '2026-12-01'), b = cook('udon', '2026-12-02', { private: true }), d = data([a, b], { marks: [{ cook: a.id, land: 'vietnamese', stars: 1 }, { cook: b.id, land: 'japanese', stars: 1 }] });
    expect(factsOf(d, false)).toMatchObject({ dishes: 1, newStars: 1, picks: [a] });
    expect(factsOf(d, true)).toMatchObject({ dishes: 2, newStars: 2 });
    expect(factsOf(data([b]), false)).toBeNull();
  });
  it('settles a tie for the most cooked dish by likes, then a photo, then the newest', () => {
    const top = (...c: RecapCook[]) => factsOf(data(c), false)!.topDish;
    expect(top(cook('pho', '2026-12-01', { likes: 2 }), cook('udon', '2026-12-02', { photo: 'x' }))).toBe('pho');
    expect(top(cook('pho', '2026-12-01', { photo: 'x' }), cook('udon', '2026-12-02'))).toBe('pho');
    expect(top(cook('pho', '2026-12-01'), cook('udon', '2026-12-02'))).toBe('udon');
  });
  it('picks photos first, then other dishes, likes and other lands', () => {
    const c = [cook('stew', '2026-12-01', { photo: 'a', likes: 5 }), cook('stew', '2026-12-02', { photo: 'b', likes: 4 }), cook('bbq', '2026-12-03', { photo: 'c' }), cook('pho', '2026-12-04', { photo: 'd' }), cook('udon', '2026-12-05', { likes: 9 })];
    expect(factsOf(data(c), false)!.picks.map(p => p.id)).toEqual([c[0], c[3], c[2], c[1], c[4]].map(p => p.id));
    expect(bestOf([c[4], c[1], c[0]])).toBe(c[0]);
  });
  it('finds the moments of a year, each on its own cook and in order', () => {
    const a = cook('pho', '2027-01-03'), b = cook('stew', '2027-03-01'), c = cook('bbq', '2027-03-01'), e = cook('udon', '2027-05-05', { likes: 7 }), d = data([a, b, c, e], { period: '2027', marks: [{ cook: b.id, land: 'korean', stars: null }, { cook: e.id, land: 'japanese', stars: 5 }] });
    expect(momentsOf(d, factsOf(d, false)!).map(m => [m.what, m.cook.id])).toEqual([['first', a.id], ['land', b.id], ['busy', c.id], ['star', e.id]]);
    const one = data([a, cook('pho', '2027-02-01'), cook('pho', '2027-02-02')]);
    expect(momentsOf(one, factsOf(one, false)!).map(m => m.what)).toEqual(['first']);
  });
});
