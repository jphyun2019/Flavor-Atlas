import { describe, expect, it } from 'vitest';
import { SHOP, arrange, buy as buyAt, placesFor, spentOn, using, type Owned } from './shop';
import { SHOP_MAX, SHOP_PRICE } from './tables';

// everything open; levels.test.ts covers what a level holds back
const TOP = 40;
const buy = (o: Owned[], i: Parameters<typeof buyAt>[1], c: number, l: Parameters<typeof buyAt>[3]) => buyAt(o, i, c, l, TOP);

const LANDS = { korean: { stars: 3, points: 30 }, thai: { stars: 1, points: 6 }, greek: { stars: 0, points: 2 }, lao: { stars: 0, points: 0 } };

describe('shop', () => {
  it('has a price for every item and no price without one', () => {
    expect(SHOP.map(i => i.id).sort()).toEqual(Object.keys(SHOP_PRICE).sort());
  });
  it('sells up to three of each while the coins last', () => {
    let owned: Owned[] = [];
    for (let k = 0; k < SHOP_MAX; k++) {
      const r = buy(owned, 'sampan', 150, LANDS);
      if ('no' in r) throw new Error(r.no);
      owned = r.owned;
    }
    expect(spentOn(owned)).toBe(450);
    expect(buy(owned, 'sampan', 9999, LANDS)).toEqual({ no: 'full' });
    expect(buy(owned, 'whale', 799, LANDS)).toEqual({ no: 'coins' });
  });
  it('starts boats without a flag and animals in the best land', () => {
    expect(buy([], 'junk', 400, LANDS)).toEqual({ owned: [{ item: 'junk', place: null, out: true }] });
    expect(buy([], 'dog', 150, LANDS)).toEqual({ owned: [{ item: 'dog', place: 'korean', out: true }] });
  });
  it('lets boats fly flags of lands with a star and animals live in charted lands', () => {
    expect(placesFor('junk', LANDS)).toEqual(['korean', 'thai']);
    expect(placesFor('cat', LANDS)).toEqual(['korean', 'thai', 'greek']);
    const owned: Owned[] = [{ item: 'junk', place: null, out: true }, { item: 'cat', place: 'korean', out: true }];
    expect(arrange(owned, 0, { place: 'thai' }, LANDS)?.[0].place).toBe('thai');
    expect(arrange(owned, 0, { place: 'greek' }, LANDS)).toBeNull();
    expect(arrange(owned, 1, { place: null }, LANDS)?.[1].place).toBeNull();
    expect(arrange(owned, 1, { place: 'lao' }, LANDS)).toBeNull();
    expect(arrange(owned, 1, { out: false }, LANDS)?.[1]).toEqual({ item: 'cat', place: 'korean', out: false });
    expect(arrange(owned, 2, { out: false }, LANDS)).toBeNull();
  });
  it('lets a balloon fly a flag, and keeps the train and a home without a place', () => {
    expect(placesFor('balloon', LANDS)).toEqual(['korean', 'thai']);
    for (const id of ['train', 'caravan', 'tent'] as const) expect(placesFor(id, LANDS)).toEqual([]);
  });
  it('sells homes in order, one each', () => {
    expect(buy([], 'cottage', 9999, LANDS)).toEqual({ no: 'needs' });
    const tent = buy([], 'tent', 500, LANDS) as { owned: Owned[] };
    expect(buy(tent.owned, 'tent', 9999, LANDS)).toEqual({ no: 'full' });
    expect(buy(tent.owned, 'farmhouse', 9999, LANDS)).toEqual({ no: 'needs' });
    const up = buy(tent.owned, 'cottage', 1500, LANDS) as { owned: Owned[] };
    expect(up.owned.map(o => o.out)).toEqual([false, true]);
    expect(using(up.owned, 'home')).toBe('cottage');
    expect(arrange(up.owned, 0, { out: true }, LANDS)?.map(o => o.out)).toEqual([true, false]);
  });
});
