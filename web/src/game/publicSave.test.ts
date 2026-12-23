import { describe, expect, it } from 'vitest';
import { starsEver } from './mapstars';
import { publicSave, stateOf, type PublicProfile } from './publicSave';

const chef: PublicProfile = { chefName: 'Mina', username: 'mina', avatarDish: 'bulgogi', favoriteCuisine: 'korean', showHome: false };
// a save with everything a real one has, so that a field added by accident shows up here
const save = {
  player: 'uid-1', xp: 900, level: 5, gold: 431, rulesVersion: 9, updatedAt: '2026-12-23T00:00:00Z',
  cuisines: { korean: { points: 12, staples: 1, dishes: 3, stars: 2, secret: 1 } },
  ingredients: { gochujang: { score: 5, level: 1, into: 0, next: 10 } },
  dishes: {
    bulgogi: { cooks: 3, rewarded: 3, staple: true, first: '2026-12-20T18:00:00-05:00' },
    my_draft: { cooks: 1, rewarded: 0, staple: false, first: null },
  },
  quests: [{ kind: 'week' }], courses: [{ land: 'thai' }],
  shop: [{ item: 'cat', place: 'korean', out: true }, { item: 'sampan', place: null, out: false }, { item: 'cottage', place: null, out: true }],
  awards: ['cook:bulgogi:1', 'star:korean:1', 'star:korean:2', 'star:thai:1'],
} as unknown as Parameters<typeof publicSave>[1];

describe('publicSave', () => {
  it('holds these keys and no others', () => {
    const c = publicSave(chef, save, ['bulgogi'], 'korean');
    expect(Object.keys(c).sort()).toEqual(['avatarDish', 'chefName', 'cuisines', 'dishes', 'favoriteCuisine', 'homeLand', 'level', 'rank', 'shop', 'stars', 'username']);
    expect(c.cuisines).toEqual({ korean: { points: 12, staples: 1, dishes: 3, stars: 2 } });
    expect(c.dishes).toEqual({ bulgogi: { cooks: 3, staple: true } });
    expect(JSON.stringify(c)).not.toMatch(/431|uid-1|2026|gochujang|my_draft|week|thai|cook:/);
  });
  it('leaves the home out, with nothing that hints at it, unless the chef shows it', () => {
    const hidden = publicSave(chef, save, ['bulgogi'], 'korean');
    expect(hidden.homeLand).toBeNull();
    expect(hidden.shop).toEqual([{ item: 'cat', place: 'korean', out: true }]);
    const shown = publicSave({ ...chef, showHome: true }, save, ['bulgogi'], 'korean');
    expect(shown.homeLand).toBe('korean');
    expect(shown.shop.map(o => o.item)).toEqual(['cat', 'cottage']);
  });
  it('drops an icon that is not an approved dish', () => {
    expect(publicSave({ ...chef, avatarDish: 'my_draft' }, save, ['bulgogi'], null).avatarDish).toBeNull();
  });
  it('works for a chef who has not cooked', () => {
    expect(publicSave(chef, null, [], null)).toMatchObject({ level: 1, stars: 0, dishes: {}, cuisines: {}, shop: [] });
  });
  it('gives the map the same star total, also for stars of deleted cooks', () => {
    const c = publicSave(chef, save, ['bulgogi'], null);
    expect(c.stars).toBe(3);
    expect(starsEver(stateOf(c))).toBe(3);
  });
});
