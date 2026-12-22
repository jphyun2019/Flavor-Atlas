import { describe, expect, it } from 'vitest';
import { UNLOCKS, topDish, unlocked } from './unlocks';

const d = (id: string, count: number, last: string | null = null) => ({ id, count, last });

describe('star unlocks', () => {
  it('opens one thing per star, in order', () => {
    expect(UNLOCKS.map(u => u.star)).toEqual([1, 2, 3, 4, 5]);
    expect(UNLOCKS.filter(u => unlocked(u.id, 3)).map(u => u.id)).toEqual(['boat', 'bunting', 'jar']);
    expect(UNLOCKS.some(u => unlocked(u.id, 0))).toBe(false);
  });
  it('gives the gold to the most cooked dish, whatever the order', () => {
    expect(topDish([d('a', 2), d('b', 5, '2026-12-20T10:00:00Z'), d('c', 4)])).toBe('b');
    expect(topDish([])).toBeNull();
    expect(topDish([d('a', 0)])).toBeNull();
  });
  it('keeps the gold on the dish that got to a tied count first', () => {
    const first = d('z', 4, '2026-12-01T10:00:00Z'), second = d('a', 4, '2026-12-05T10:00:00Z');
    expect(topDish([first, second])).toBe('z');
    expect(topDish([second, first])).toBe('z');
    expect(topDish([first, { ...second, count: 5 }])).toBe('a');
  });
  it('compares times, not their text', () => {
    expect(topDish([d('a', 2, '2026-12-01T10:00:00+00:00'), d('b', 2, '2026-12-01T11:00:00+02:00')])).toBe('b');
  });
  it('puts undated cooks before logged ones and stays put between them', () => {
    expect(topDish([d('a', 3, '2026-12-01T10:00:00Z'), d('b', 3)])).toBe('b');
    expect(topDish([d('y', 3), d('x', 3)])).toBe('x');
  });
});
