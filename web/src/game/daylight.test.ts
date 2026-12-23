import { expect, it } from 'vitest';
import { lightAt } from './daylight.js';

it('leaves the day as it is and lights the lamps at night', () => {
  for (const h of [9, 12, 16]) expect(lightAt(h)).toEqual({ tint: [255, 255, 255], lamps: 0 });
  for (const h of [0, 3, 22, 23.99]) expect(lightAt(h)).toEqual({ tint: [92, 108, 178], lamps: 1 });
});
it('changes without a jump, also at midnight', () => {
  let was = lightAt(0);
  for (let m = 1; m <= 1440; m++) {
    const now = lightAt(m / 60);
    now.tint.forEach((v, i) => expect(Math.abs(v - was.tint[i])).toBeLessThan(3));
    expect(Math.abs(now.lamps - was.lamps)).toBeLessThan(0.03);
    was = now;
  }
});
