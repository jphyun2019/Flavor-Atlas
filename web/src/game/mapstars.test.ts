import { describe, expect, it } from 'vitest';
import { MAP_REWARDS, mapList, onMap, reachedBetween, starsEver } from './mapstars.js';

const land = (stars: number) => ({ points: 0, staples: 0, dishes: 1, stars });
const keys = (n: number) => Array.from({ length: n }, (_, i) => `star:land${i}:1`);

describe('rewards for the star total', () => {
  it('come in order, at 5, 10, 20, 35, 50, 75 and 100', () => {
    expect(MAP_REWARDS).toEqual(['lighthouses', 'night', 'weather', 'aurora', 'seasons', 'serpent', 'compass']);
    expect([4, 5, 9, 10, 19, 20, 35, 49, 50, 75, 100].map(n => MAP_REWARDS.filter(r => onMap(r, n)).length)).toEqual([0, 1, 1, 2, 2, 3, 4, 4, 5, 6, 7]);
  });
  it('list what is reached and the next two', () => {
    expect(mapList(0)).toEqual(['lighthouses', 'night']);
    expect(mapList(11)).toEqual(['lighthouses', 'night', 'weather', 'aurora']);
    expect(mapList(100)).toEqual(MAP_REWARDS);
  });
  it('count every star ever earned, so deleting cooks takes nothing back', () => {
    expect(starsEver({ awards: [...keys(10), 'cook:a:1', 'staple:a'], cuisines: { korean: land(3) } })).toBe(10);
    expect(starsEver({ awards: ['star:korean:1', 'star:korean:2'], cuisines: { korean: land(1), thai: land(0) } })).toBe(2);
    // a save without its awards still counts what is on the map
    expect(starsEver({ cuisines: { korean: land(3), thai: land(2) } })).toBe(5);
  });
  it('are announced once, by the cook that reaches them', () => {
    const at = (n: number) => ({ awards: keys(n), cuisines: {} });
    expect(reachedBetween(at(4), at(5))).toEqual(['lighthouses']);
    expect(reachedBetween(at(5), at(6))).toEqual([]);
    expect(reachedBetween(at(4), at(11))).toEqual(['lighthouses', 'night']);
    // stars lost to a delete and earned again
    expect(reachedBetween({ awards: keys(10), cuisines: { korean: land(1) } }, { awards: keys(10), cuisines: { korean: land(2) } })).toEqual([]);
  });
});
