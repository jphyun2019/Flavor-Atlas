import { describe, expect, it } from 'vitest';
import { dataFileState } from './fromData.js';

// Pins where Jonny stands from his 35 imported dishes, under the agreed rules.
describe("Jonny's current standing", () => {
  const s = dataFileState();

  it('has the expected region stars', () => {
    expect(s.cuisines.korean).toMatchObject({ points: 36, stars: 3 });
    expect(s.cuisines.sichuan).toMatchObject({ points: 19, stars: 2 });
    expect(s.cuisines.japanese).toMatchObject({ points: 20, stars: 2 });
    const twoPlus = Object.entries(s.cuisines).filter(([, c]) => c.stars >= 2).map(([id]) => id).sort();
    expect(twoPlus).toEqual(['japanese', 'korean', 'sichuan']);
  });

  it('is a Line Cook', () => {
    expect(s.level.rank).toBe('Line Cook');
    expect(s.xp).toBe(EXPECTED_XP);
    expect(s.level.level).toBe(EXPECTED_LEVEL);
  });

  it('has soy sauce levelled up and no chicken stock', () => {
    expect(s.ingredients.soy_sauce.level).toBeGreaterThanOrEqual(5);
    expect(s.ingredients.chicken_stock).toBeUndefined();
  });
});

const EXPECTED_XP = 4120;
const EXPECTED_LEVEL = 19;
