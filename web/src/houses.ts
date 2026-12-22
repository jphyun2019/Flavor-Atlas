// The building of a charted cuisine, which grows with its stars: a food stall at 1 star, a market at
// 3, a restaurant at 5. Every size stands on the same narrow plot and grows upward, so all of them
// fit the smallest island. One style per world region. Pixel art, one art pixel per canvas pixel.
import { canvas, put } from './pix';

type Roof = 'curl' | 'steep' | 'dome' | 'thatch' | 'gable' | 'awning';
interface Style { roof: Roof; rd: string; rm: string; rl: string; wd: string; wm: string; wl: string; trim: string }
const S = (roof: Roof, rd: string, rm: string, rl: string, wd: string, wm: string, wl: string, trim: string): Style => ({ roof, rd, rm, rl, wd, wm, wl, trim });
const STYLES: Record<string, Style> = {
  east_asia: S('curl', '#2f4a52', '#44707a', '#79a9ae', '#bfa98a', '#e9dcc0', '#f8f0dc', '#c8382f'),
  southeast_asia: S('steep', '#8a3f1c', '#c46a2a', '#eda04e', '#74441f', '#a8693a', '#cf9458', '#f2b632'),
  south_asia: S('dome', '#8f3a52', '#c8587a', '#f090a8', '#b8805a', '#e8b48a', '#f8d4ac', '#3f9a8a'),
  west_central_asia: S('dome', '#1f6470', '#2f98a4', '#7cd4d4', '#b0925c', '#e2c794', '#f6e4b8', '#d9703a'),
  africa: S('thatch', '#8a6a2c', '#c49a48', '#ecc878', '#8e5030', '#c47a4a', '#e6a272', '#f2b632'),
  europe: S('gable', '#8a2f24', '#c44a34', '#ea7f5c', '#c4ae8a', '#efe2c6', '#fdf6e2', '#5f8f3a'),
  americas: S('awning', '#2f5a8a', '#4382bc', '#86bce6', '#b88f58', '#e8c48a', '#fae0b0', '#c8382f'),
  oceania: S('thatch', '#2c7a6a', '#42ac90', '#92e0c0', '#c0b8a0', '#f0ead8', '#ffffff', '#e88a4a'),
};
const K = '#2e1a0e';

/** 0 none, 1 stall, 2 market, 3 restaurant. */
export const stageOf = (stars: number): number => stars >= 5 ? 3 : stars >= 3 ? 2 : stars >= 1 ? 1 : 0;
export interface House { cv: HTMLCanvasElement; w: number; h: number }
const SIZE = [[0, 0], [15, 13], [17, 18], [19, 26]];
const made = new Map<string, House>();

export function house(region: string, stage: number): House {
  const key = region + stage, hit = made.get(key);
  if (hit) return hit;
  const s = STYLES[region] ?? STYLES.europe, [w, h] = SIZE[stage], { cv, c } = canvas(w, h), mid = w >> 1;
  const R = (x: number, y: number, ww: number, hh: number, col: string) => put(c, x, y, col, ww, hh);

  /** A roof `half` px wide to each side of the middle at its eaves, `rh` rows tall. */
  const roof = (half: number, y: number, rh: number) => {
    for (let j = 0; j < rh; j++) {
      const u = j / (rh - 1);
      const r = s.roof === 'gable' ? half - Math.round((1 - u) * 3) : s.roof === 'steep' ? Math.max(1, Math.round(half * (0.15 + 0.85 * u)))
        : s.roof === 'curl' ? (j === rh - 1 ? half : Math.round(half * (0.45 + 0.45 * u))) : s.roof === 'awning' ? half
          : Math.max(1, Math.round((half - (s.roof === 'dome' ? 1 : 0)) * Math.sqrt(1 - (1 - u) * (1 - u) * 0.9)));
      R(mid - r, y + j, r * 2 + 1, 1, K);
      if (j === 0 && s.roof !== 'awning') continue;
      if (r < 1) continue;
      R(mid - r + 1, y + j, r * 2 - 1, 1, j <= 1 ? s.rl : s.rm);
      R(mid + Math.ceil(r / 2), y + j, r - Math.ceil(r / 2), 1, s.rd);
      if (s.roof === 'awning') for (let x = mid - r + 1; x < mid + r; x++) if (((x - mid + 40) >> 1) % 2) R(x, y + j, 1, 1, x > mid + r / 2 ? '#d8cdb8' : '#fff8e8');
    }
    if (s.roof === 'awning') { R(mid - half, y, half * 2 + 1, 1, K); for (let x = mid - half; x <= mid + half; x += 2) R(x, y + rh, 1, 1, K); }
    else R(mid - half, y + rh, half * 2 + 1, 1, K);
    if (s.roof === 'curl') { R(mid - half, y + rh - 2, 1, 2, K); R(mid + half, y + rh - 2, 1, 2, K); }
  };
  const wall = (half: number, y: number, hh: number) => {
    R(mid - half, y, half * 2 + 1, hh + 1, K);
    R(mid - half + 1, y, half * 2 - 1, hh, s.wm);
    R(mid - half + 1, y, 1, hh, s.wl);
    R(mid + half - 2, y, 2, hh, s.wd);
  };
  const win = (x: number, y: number) => { R(x, y, 3, 4, K); R(x + 1, y + 1, 1, 2, '#ffd76a'); R(x + 1, y + 1, 1, 1, '#fff6c8'); };
  const door = (x: number, y: number, ww: number, hh: number) => { R(x - 1, y - 1, ww + 2, hh + 1, K); R(x, y, ww, hh, '#7a4a26'); R(x, y, 1, hh, '#a86a3a'); R(x + ww - 1, y + (hh >> 1), 1, 1, '#f2b632'); };

  if (stage === 1) {
    // two posts, a dark inside, bowls on a counter
    R(2, 5, 11, 4, '#4a2c18'); R(1, 5, 1, 8, K); R(13, 5, 1, 8, K);
    wall(6, 9, 3); R(1, 8, 13, 1, K);
    R(2, 9, 11, 1, s.wl);
    R(3, 7, 3, 1, '#fbf6ea'); R(4, 6, 1, 1, '#e8883a'); R(8, 7, 3, 1, '#fbf6ea'); R(9, 6, 1, 1, '#7cba48');
    roof(7, 0, 5);
  } else if (stage === 2) {
    wall(7, 8, 9); win(3, 10); door(9, 11, 3, 6);
    R(2, 14, 6, 4, K); R(3, 15, 4, 2, '#b87f48'); R(3, 14, 1, 1, '#e0483c'); R(5, 14, 1, 1, '#9ed05a'); R(6, 14, 1, 1, '#f2b632');
    roof(8, 1, 7);
  } else {
    wall(6, 6, 6); roof(7, 0, 6);
    R(6, 8, 7, 3, K); R(7, 9, 5, 1, '#ffd76a'); R(9, 9, 1, 1, K);   // one long lit window
    wall(8, 17, 8); win(3, 19); win(13, 19); door(8, 19, 3, 6); roof(9, 11, 6);
    R(6, 14, 7, 3, K); R(7, 15, 5, 1, '#ffd23a');     R(1, 23, 2, 2, '#5f9a3a'); R(16, 23, 2, 2, '#3f7430'); R(1, 23, 1, 1, '#9ed05a');
  }
  const out = { cv, w, h };
  made.set(key, out);
  return out;
}
