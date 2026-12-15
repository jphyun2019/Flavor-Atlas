import { describe, expect, it } from 'vitest';
import { derive } from './rules';
import type { Cook, Dish, RulesData } from './types';

const data: RulesData = { size: { s: 1, m: 2, l: 3 }, reach: { soy: 15, sumac: 1, shaoxing: 4 } };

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
  it('rewards at most 3 cooks a day', () => {
    const ds = many('d', 'm', 4);
    const s = derive(ds, ds.map((d, i) => cook(d.id, 0, 8 + i)), data);
    expect(s.cuisines.m.dishes).toBe(3);
    expect(s.dishes.d3).toMatchObject({ cooks: 1, rewarded: 0 });
  });

  it('counts the same dish within 12 hours once', () => {
    const a = [dish('a', 'm')];
    expect(derive(a, [cook('a', 0, 6), cook('a', 0, 17)], data).dishes.a.rewarded).toBe(1);
    expect(derive(a, [cook('a', 0, 6), cook('a', 0, 18)], data).dishes.a.rewarded).toBe(2);
    expect(derive(a, [cook('a', 0, 6), cook('a', 0, 6)], data).dishes.a.rewarded).toBe(1);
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
