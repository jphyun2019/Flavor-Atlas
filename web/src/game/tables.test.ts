import { describe, expect, it } from 'vitest';
import { LEVEL_COST, ingredientLevel, ingredientLevelXp, levelFor } from './tables.js';

describe('rank curve', () => {
  it('has 39 level costs rounded to 10s, steeper after level 20, totalling 84,740', () => {
    expect(LEVEL_COST.length).toBe(39);
    expect(LEVEL_COST.slice(0, 5)).toEqual([100, 110, 120, 130, 140]);
    // the first 20 levels keep their first costs, so nobody dropped a level when the rest grew
    expect(LEVEL_COST.slice(0, 20).reduce((a, b) => a + b, 0)).toBe(4590);
    expect(LEVEL_COST[38]).toBe(13790);
    expect(LEVEL_COST.reduce((a, b) => a + b, 0)).toBe(84740);
  });

  it('maps XP to level and rank', () => {
    expect(levelFor(0)).toMatchObject({ level: 1, rank: 'Dishwasher', into: 0, next: 100 });
    expect(levelFor(599).level).toBe(5);
    expect(levelFor(600)).toMatchObject({ level: 6, rank: 'Prep Cook', into: 0 });
    expect(levelFor(2730).rank).toBe('Line Cook');
    expect(levelFor(41910)).toMatchObject({ level: 36, rank: 'Executive Chef' });
  });

  it('caps at level 40', () => {
    expect(levelFor(84740)).toMatchObject({ level: 40, next: null });
    expect(levelFor(99999)).toMatchObject({ level: 40, next: null });
  });
});

describe('ingredient levels', () => {
  it('starts at 10 and costs 5 more score for each level', () => {
    expect(ingredientLevel(0)).toEqual({ level: 0, into: 0, next: 10 });
    expect(ingredientLevel(10)).toEqual({ level: 1, into: 0, next: 15 });
    expect(ingredientLevel(14)).toEqual({ level: 1, into: 4, next: 15 });
    expect(ingredientLevel(100)).toEqual({ level: 5, into: 0, next: 35 });
    expect(ingredientLevel(325).level).toBe(10);
  });
  it('gives 10 XP per level number, at most 50', () => {
    expect([1, 2, 5, 6, 30].map(ingredientLevelXp)).toEqual([10, 20, 50, 50, 50]);
  });
});
