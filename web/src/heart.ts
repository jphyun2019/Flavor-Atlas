// The heart of a like: a small one for the button, and the inked stamp that comes down on the postcard.
import { canvas, put } from './pix';

const SMALL = ['.kkk..kkk.', 'khrrkkrrrk', 'khrrrrrrdk', 'krrrrrrrdk', 'krrrrrrddk', '.krrrrddk.', '..krrddk..', '...krdk...', '....kk....'];
const ON: Record<string, string> = { k: '#4a1218', h: '#ffb0a0', r: '#d9453a', d: '#a82c34' }, OFF: Record<string, string> = { k: '#8a7462', h: '#2c241f', r: '#2c241f', d: '#2c241f' };
const small = new Map<boolean, HTMLCanvasElement>();
export function iHeart(on: boolean): HTMLCanvasElement {
  let cv = small.get(on);
  if (!cv) {
    const o = canvas(10, 9);
    SMALL.forEach((row, y) => [...row].forEach((q, x) => { if (q !== '.') put(o.c, x, y, (on ? ON : OFF)[q]); }));
    small.set(on, cv = o.cv);
  }
  return cv;
}

let ink: HTMLCanvasElement | null = null;
/** A round rubber stamp with a heart: two rings and the heart in red ink, on a patch of card so it reads over any picture. */
export function inkHeart(): HTMLCanvasElement {
  if (ink) return ink;
  const n = 38, mid = n / 2, { cv, c } = canvas(n, n), red = '#c8322e', deep = '#a3231f';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.hypot(x + 0.5 - mid, y + 0.5 - mid);
    if (r > 18.6) continue;
    put(c, x, y, r > 16.4 ? red : r > 15 ? '#fbf4e2' : r > 13.8 ? red : '#fbf4e2');
  }
  // the heart at twice the size of the button's
  SMALL.forEach((row, y) => [...row].forEach((q, x) => { if (q !== '.') put(c, 9 + x * 2, 11 + y * 2, q === 'k' ? deep : red, 2, 2); }));
  // ink that did not take, in the worn places of a rubber stamp
  for (const [x, y, w] of [[7, 5, 3], [29, 30, 3], [4, 24, 2], [22, 15, 2], [15, 21, 2], [31, 12, 2]]) put(c, x, y, '#fbf4e2', w);
  return ink = cv;
}
