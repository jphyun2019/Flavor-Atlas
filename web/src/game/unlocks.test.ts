import { expect, it } from 'vitest';
import { UNLOCKS, unlocked } from './unlocks';

it('opens one thing per star, in order', () => {
  expect(UNLOCKS.map(u => u.star)).toEqual([1, 2, 3, 4, 5]);
  expect(UNLOCKS.filter(u => unlocked(u.id, 3)).map(u => u.id)).toEqual(['boat', 'bunting', 'market']);
  expect(UNLOCKS.some(u => unlocked(u.id, 0))).toBe(false);
});
