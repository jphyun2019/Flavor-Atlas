import { describe, expect, it } from 'vitest';
import { awardXp, derive, keptXp, nextStar } from './rules.js';
import type { Cook, Dish, RulesData } from './types.js';

const data: RulesData = { size: { s: 1, m: 2, l: 3 } };

const dish = (id: string, cuisine: string | string[], flavors: string[] = []): Dish => ({
  id, cuisines: Array.isArray(cuisine) ? cuisine : [cuisine], flavors,
});

/** A dated cook `day` days after 2026-01-01 at `hour`:00 UTC, logged the same moment. */
const cook = (dishId: string, day: number, hour = 18): Cook => {
  const at = new Date(Date.UTC(2026, 0, 1 + day, hour)).toISOString();
  return { dishId, at, loggedAt: at, imported: false };
};

/** `times` cooks of a dish, two days apart, starting at `start`. */
const cooksOf = (dishId: string, times: number, start = 0): Cook[] =>
  Array.from({ length: times }, (_, i) => cook(dishId, start + i * 2));

/** n distinct dishes in a cuisine, ids prefix0..prefix(n-1). */
const many = (prefix: string, cuisine: string, n: number): Dish[] =>
  Array.from({ length: n }, (_, i) => dish(`${prefix}${i}`, cuisine));

describe('region points and stars', () => {
  it('gives 2 points for a new dish', () => {
    const s = derive([dish('a', 's')], [cook('a', 0)], data);
    expect(s.cuisines.s).toMatchObject({ points: 2, stars: 0, dishes: 1, staples: 0 });
  });

  it('reaches 1 star with three new dishes', () => {
    const ds = many('d', 's', 3);
    const s = derive(ds, ds.map((d, i) => cook(d.id, i)), data);
    expect(s.cuisines.s).toMatchObject({ points: 6, stars: 1 });
  });

  it('scores 2/1/2 then nothing once a staple', () => {
    const s = derive([dish('a', 's')], cooksOf('a', 5), data);
    expect(s.cuisines.s).toMatchObject({ points: 5, staples: 1 });
    expect(s.dishes.a).toMatchObject({ cooks: 5, rewarded: 5, staple: true });
  });

  it('needs staples for 3 to 5 stars', () => {
    const ds = many('d', 's', 5);
    const s = derive(ds, ds.flatMap((d, i) => cooksOf(d.id, 3, i * 10)), data);
    expect(s.cuisines.s).toMatchObject({ points: 25, staples: 5, stars: 4 });

    const big = many('x', 'l', 16);
    const log = [...big.slice(0, 14).map((d, i) => cook(d.id, i)), ...cooksOf('x14', 3, 40), ...cooksOf('x15', 3, 50)];
    expect(derive(big, log, data).cuisines.l).toMatchObject({ points: 38, staples: 2, stars: 2 });
  });

  it('counts a truly shared dish toward each cuisine', () => {
    const s = derive([dish('c', ['m', 'l'])], [cook('c', 0)], data);
    expect(s.cuisines.m.points).toBe(2);
    expect(s.cuisines.l.points).toBe(2);
  });
});

describe('cook guards', () => {
  it('five rewarded cooks a day', () => {
    const ds = many('d', 'm', 6);
    const s = derive(ds, ds.map((d, i) => cook(d.id, 0, 8 + i)), data);
    expect(s.cuisines.m.dishes).toBe(5);
    expect(s.dishes.d5).toMatchObject({ cooks: 1, rewarded: 0 });
  });

  it('same dish twice in an hour both count', () => {
    const a = [dish('a', 'm')];
    const one = derive(a, [cook('a', 0, 6)], data).xp;
    const two = derive(a, [cook('a', 0, 6), cook('a', 0, 6)], data);
    expect(two.dishes.a.rewarded).toBe(2);
    expect(two.xp - one).toBe(25);
  });

  it('pending cook takes a slot and pays nothing', () => {
    const ds = [...many('d', 'm', 5), dish('p', 'm')];
    const log: Cook[] = [
      ...ds.slice(0, 4).map((d, i) => cook(d.id, 0, 8 + i)),
      { ...cook('p', 0, 12), pays: false },
      cook('d4', 0, 13),
    ];
    const s = derive(ds, log, data);
    expect(s.dishes.p).toMatchObject({ cooks: 1, rewarded: 0 });
    expect(s.dishes.d4.rewarded).toBe(0);
    expect(s.cuisines.m.dishes).toBe(4);
  });

  it('slots go first logged, first served; a deleted cook keeps its slot', () => {
    const ds = many('d', 'm', 6);
    const log: Cook[] = [
      ...ds.slice(0, 4).map((d, i) => cook(d.id, 0, 12 + i)),
      { ...cook('d4', 0, 18), deleted: true },
      // logged after the others, dated earlier that day
      { ...cook('d5', 0, 8), loggedAt: new Date(Date.UTC(2026, 0, 1, 20)).toISOString() },
    ];
    const s = derive(ds, log, data);
    expect(s.dishes.d4).toMatchObject({ cooks: 0, rewarded: 0 });
    expect(s.dishes.d5).toMatchObject({ cooks: 1, rewarded: 0 });
    expect(s.dishes.d3.rewarded).toBe(1);
    expect(s.cuisines.m.dishes).toBe(4);
  });

  it('allows backdating up to 7 days', () => {
    const logged = new Date(Date.UTC(2026, 0, 10, 18)).toISOString();
    const at = (days: number) => new Date(Date.UTC(2026, 0, 10 - days, 18)).toISOString();
    const a = [dish('a', 'm')];
    expect(derive(a, [{ dishId: 'a', at: at(7), loggedAt: logged, imported: false }], data).dishes.a.rewarded).toBe(1);
    expect(derive(a, [{ dishId: 'a', at: at(8), loggedAt: logged, imported: false }], data).dishes.a.rewarded).toBe(0);
  });

  it('lets imported cooks skip every guard', () => {
    const ds = many('d', 'm', 5);
    const log: Cook[] = ds.map(d => ({ dishId: d.id, at: null, loggedAt: null, imported: true }));
    expect(derive(ds, log, data).cuisines.m.dishes).toBe(5);
  });

  it('gives the same result for any input order', () => {
    const ds = many('d', 'm', 4);
    const log = [cook('d0', 0), cook('d1', 0, 9), cook('d2', 0, 10), cook('d3', 0, 11), cook('d0', 3), cook('d1', 5)];
    const shuffled = [log[5], log[2], log[0], log[4], log[3], log[1]];
    expect(derive(ds, shuffled, data)).toEqual(derive(ds, log, data));
  });

  it('ignores cooks of unknown dishes', () => {
    const s = derive([dish('a', 'm')], [cook('ghost', 0), cook('a', 1)], data);
    expect(s.cuisines.m.points).toBe(2);
  });
});

describe('events', () => {
  it('emits new dish, staple and star moments', () => {
    const ds = many('d', 's', 3);
    const s = derive(ds, [...ds.map((d, i) => cook(d.id, i * 2)), cook('d0', 10), cook('d0', 12)], data);
    const kinds = s.events.map(e => e.kind);
    expect(kinds.filter(k => k === 'new_dish')).toHaveLength(3);
    expect(s.events).toContainEqual({ kind: 'region_star', cuisine: 's', stars: 1, cook: 2 });
    expect(s.events).toContainEqual({ kind: 'staple', dishId: 'd0', cook: 4 });
  });
});

describe('XP and level', () => {
  it('gives 30 for a new dish plus 50 for a new cuisine', () => {
    expect(derive([dish('a', 'm')], [cook('a', 0)], data).xp).toBe(80);
  });

  it('gives 30/25/25 + 40 staple bonus, then 5 a cook', () => {
    // 3 cooks: 30 + 25 + 25 + 40 + 50 (cuisine) + 25 (1 star at 5 points)
    expect(derive([dish('a', 'm')], cooksOf('a', 3), data).xp).toBe(195);
    expect(derive([dish('a', 'm')], cooksOf('a', 5), data).xp).toBe(205);
  });

  it('gives cook XP once for a shared dish, cuisine XP for each', () => {
    expect(derive([dish('c', ['m', 'l'])], [cook('c', 0)], data).xp).toBe(130);
  });

  it('gives 25 x star number for region stars', () => {
    const ds = many('d', 's', 5);
    // 5 new dishes: 150 cook XP + 50 cuisine + star 1 (25) + star 2 (50)
    expect(derive(ds, ds.map((d, i) => cook(d.id, i)), data).xp).toBe(275);
  });

  it('emits new cuisine and level-up moments', () => {
    const ds = many('d', 'm', 8);
    const s = derive(ds, ds.flatMap((d, i) => cooksOf(d.id, 3, i * 10)), data);
    expect(s.events[0]).toEqual({ kind: 'new_dish', dishId: 'd0', cook: 0 });
    expect(s.events[1]).toEqual({ kind: 'new_cuisine', cuisine: 'm', cook: 0 });
    const up = s.events.find(e => e.kind === 'level_up' && e.level === 6);
    expect(up).toMatchObject({ rank: 'Prep Cook' });
    expect(s.level.level).toBeGreaterThanOrEqual(6);
  });
});

describe('ingredient levels', () => {
  it('scores cooks + 3 per dish + 3 per cuisine', () => {
    const s = derive([dish('a', 'm', ['soy'])], [cook('a', 0)], data);
    expect(s.ingredients.soy).toEqual({ score: 7, level: 0, into: 7, next: 10 });
  });

  it('uses one scale for every ingredient', () => {
    const ds = [dish('a', 'm', ['soy', 'sumac']), dish('b', 'l', ['soy', 'sumac'])];
    const s = derive(ds, [cook('a', 0), cook('b', 1)], data);
    expect(s.ingredients.soy).toEqual({ score: 14, level: 1, into: 4, next: 15 });
    expect(s.ingredients.sumac).toEqual(s.ingredients.soy);
    expect(s.events).toContainEqual({ kind: 'ingredient_level', ingredient: 'sumac', level: 1, cook: 1 });
  });

  it('gives 10 XP per level reached', () => {
    const ds = [dish('a', 'm', ['soy']), dish('b', 'l', ['soy'])], cs = [cook('a', 0), cook('b', 1)];
    const without = [dish('a', 'm', []), dish('b', 'l', [])];
    expect(derive(ds, cs, data).xp - derive(without, cs, data).xp).toBe(10);
  });

  it('handles a dish with no flavors', () => {
    const s = derive([dish('a', 'm', [])], [cook('a', 0)], data);
    expect(s.ingredients).toEqual({});
  });
});

describe('nextStar', () => {
  it('says what the next star still needs', () => {
    expect(nextStar(3, { points: 36, staples: 5, dishes: 10, stars: 3 })).toEqual({ star: 4, points: 14, staples: 0 });
    expect(nextStar(2, { points: 26, staples: 1, dishes: 13, stars: 2 })).toEqual({ star: 3, points: 0, staples: 1 });
    expect(nextStar(1, { points: 40, staples: 5, dishes: 10, stars: 5 })).toBeNull();
  });
});

describe('guards against bad entries', () => {
  const a = [dish('a', 'm')];
  const one = (at: string, loggedAt: string | null): Cook[] => [{ dishId: 'a', at, loggedAt, imported: false }];

  it('rejects an unreadable date or log time', () => {
    expect(derive(a, one('not a date', '2026-01-01T18:00:00Z'), data).dishes.a.rewarded).toBe(0);
    expect(derive(a, one('2026-01-01T18:00:00Z', 'nope'), data).dishes.a.rewarded).toBe(0);
    expect(derive(a, one('2026-01-01T18:00:00Z', null), data).dishes.a.rewarded).toBe(0);
  });

  it('rejects a cook dated after it was logged', () => {
    expect(derive(a, one('2026-01-02T18:00:00Z', '2026-01-01T18:00:00Z'), data).dishes.a.rewarded).toBe(0);
    expect(derive(a, one('2026-01-01T18:05:00Z', '2026-01-01T18:00:00Z'), data).dishes.a.rewarded).toBe(1);
  });

  it('counts the daily cap by the local date written in the timestamp', () => {
    const ds = many('d', 'm', 4);
    const times = ['2026-01-01T20:00:00-05:00', '2026-01-01T21:00:00-05:00', '2026-01-01T22:00:00-05:00', '2026-01-02T08:00:00-05:00'];
    const log: Cook[] = ds.map((d, i) => ({ dishId: d.id, at: times[i], loggedAt: times[i], imported: false }));
    expect(derive(ds, log, data).cuisines.m.dishes).toBe(4);
  });
});

describe('award keys', () => {
  it('awards list keys', () => {
    const s = derive([dish('kimchi_jjigae', 'korean')], [cook('kimchi_jjigae', 0)], { size: { korean: 2 } });
    expect(s.awards).toContain('cook:kimchi_jjigae:1');
    expect(s.awards).toContain('cuisine:korean');
    expect(s.awards.reduce((t, k) => t + awardXp(k), 0)).toBe(s.xp);
  });

  it('prices every key kind', () => {
    expect([awardXp('cook:a:1'), awardXp('cook:a:2'), awardXp('cook:a:3'), awardXp('cook:a:9')]).toEqual([30, 25, 25, 5]);
    expect(awardXp('staple:a')).toBe(40);
    expect(awardXp('cuisine:m')).toBe(50);
    expect(awardXp('star:m:3')).toBe(75);
    expect(awardXp('inglevel:x:2')).toBe(20);
    expect(awardXp('nonsense')).toBe(0);
  });

  it('keptXp keeps lost awards and never double pays', () => {
    const k = keptXp(['cook:a:1', 'star:korean:1'], ['cook:a:1']);
    expect(k.xp).toBe(30 + 25);
    expect(k.awards).toEqual(['cook:a:1', 'star:korean:1']);
  });

  it('pending cooks earn no keys', () => {
    const s = derive([dish('p', 'm')], [{ ...cook('p', 0), pays: false }], data);
    expect(s.awards).toEqual([]);
    expect(s.xp).toBe(0);
  });
});
