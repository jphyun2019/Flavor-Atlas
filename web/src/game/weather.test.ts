import { describe, expect, it } from 'vitest';
import { frontsAt, kindAt } from './weather.js';

describe('weather', () => {
  it('snows in the far north, in the northern winter and in the southern winter, and rains on the tropics', () => {
    for (const luck of [0, 0.5, 0.79]) {
      expect(kindAt(0.1, 6, luck)).toBe('snow');
      expect(kindAt(0.25, 0, luck)).toBe('snow');
      expect(kindAt(0.25, 6, luck)).not.toBe('snow');
      expect(kindAt(0.9, 6, luck)).toBe('snow');
      expect(kindAt(0.9, 0, luck)).not.toBe('snow');
      expect(kindAt(0.55, 0, luck)).toBe('rain');
    }
  });
  it('drifts slowly, stays near the map and is the same for the same moment', () => {
    const at = 1_800_000_000, a = frontsAt(at, 0, 10200, 4541), b = frontsAt(at + 1, 0, 10200, 4541);
    expect(frontsAt(at, 0, 10200, 4541)).toEqual(a);
    a.forEach((f, i) => {
      expect(f.x).toBeGreaterThanOrEqual(-450); expect(f.x).toBeLessThanOrEqual(10650);
      const d = Math.abs(b[i].x - f.x);
      expect(d < 12 || d > 11000).toBe(true);
    });
    expect(new Set(a.map(f => f.kind)).size).toBe(3);
  });
});
