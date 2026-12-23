import { describe, expect, it } from 'vitest';
import { TROPIC, YEAR, leavesAt, momentAt, northern } from './seasons.js';

const KOREA = 0.35, THAI = 0.51, KENYA = 0.6, ARGENTINA = 0.81;
describe('seasons', () => {
  it('turn with the month in the north and six months apart in the south', () => {
    for (const luck of [0.05, 0.5, 0.95]) {
      expect(leavesAt(KOREA, 0, luck)).toBe('bare');
      expect(leavesAt(KOREA, 6, luck)).toBe('green');
      expect(leavesAt(KOREA, 9, luck)).toBe('turned');
      expect(leavesAt(ARGENTINA, 6, luck)).toBe('bare');
      expect(leavesAt(ARGENTINA, 3, luck)).toBe('turned');
      expect(leavesAt(ARGENTINA, 0, luck)).toBe('green');
    }
    expect(leavesAt(KOREA, 3, 0.5)).toBe('bloom');
  });
  it('leave the tropics alone all year', () => {
    for (let m = 0; m < 12; m++) for (const v of [THAI, KENYA]) {
      expect(leavesAt(v, m, 0.01)).toBe('green');
      expect(northern(v)).toBeGreaterThan(TROPIC);
      expect(momentAt(v, m).snow[1]).toBeLessThan(northern(v));
    }
  });
  it('bring snow down as far as Korea in winter, and never into the tropics', () => {
    expect(YEAR[0].snow[1]).toBeGreaterThan(KOREA);
    expect(YEAR[7].snow[1]).toBe(0);
    for (const m of YEAR) { expect(m.snow[0]).toBeLessThanOrEqual(m.snow[1]); expect(m.snow[1]).toBeLessThan(TROPIC); }
  });
});
