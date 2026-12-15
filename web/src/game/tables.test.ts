import { describe, expect, it } from 'vitest';
import { LEVEL_COST, levelFor, reachTier } from './tables';

describe('rank curve', () => {
  it('has 39 level costs rounded to 10s, totalling 23,900', () => {
    expect(LEVEL_COST.length).toBe(39);
    expect(LEVEL_COST.slice(0, 5)).toEqual([100, 110, 120, 130, 140]);
    expect(LEVEL_COST[38]).toBe(1860);
    expect(LEVEL_COST.reduce((a, b) => a + b, 0)).toBe(23900);
  });

  it('maps XP to level and rank', () => {
    expect(levelFor(0)).toMatchObject({ level: 1, rank: 'Dishwasher', into: 0, next: 100 });
    expect(levelFor(599).level).toBe(5);
    expect(levelFor(600)).toMatchObject({ level: 6, rank: 'Prep Cook', into: 0 });
    expect(levelFor(2730).rank).toBe('Line Cook');
    expect(levelFor(17240)).toMatchObject({ level: 36, rank: 'Executive Chef' });
  });

  it('caps at level 40', () => {
    expect(levelFor(23900)).toMatchObject({ level: 40, next: null });
    expect(levelFor(99999)).toMatchObject({ level: 40, next: null });
  });
});

describe('reach tiers', () => {
  it('splits at 3 and 7 pantry lists', () => {
    expect(reachTier(0)).toBe('local');
    expect(reachTier(2)).toBe('local');
    expect(reachTier(3)).toBe('regional');
    expect(reachTier(6)).toBe('regional');
    expect(reachTier(7)).toBe('global');
  });
});
