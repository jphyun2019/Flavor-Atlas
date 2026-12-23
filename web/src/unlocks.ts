// The pictures of what a cuisine's stars unlock: a boat with its flag and profile
// bunting. The gold flag is in flagpole.ts and the buildings in houses.ts. Which are open comes from game/unlocks.ts.
import { flagColors, onFlagLoad } from './flags';
import { flagCloth } from './flagpole';
import { canvas, put, sprite, type Ctx } from './pix';

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
/** Mix a colour toward another by t (0 to 1). */
function mix(a: string, b: string, t: number): string {
  const A = rgb(a), B = rgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
const INK = '#24120a', SUN = '#fff4d0';

/* ---------- 1 star: a sailing boat with the flag at its masthead ---------- */
export const BOAT_W = 28, BOAT_H = 31;
/** Where the middle of a plain 24 x 24 boat falls in this picture. */
export const BOAT_CX = 14, BOAT_CY = 19;
export const BOAT_WAVES = 4;
const FW = 14, FH = 9;
/** A cuisine's flag on a pole at `mast`, its top at `top`, flying to the left or right. */
export function wavingFlag(c: Ctx, id: string, mast: number, top: number, left: boolean, f: number): void {
  const W = c.canvas.width, { cv: small, c: s } = canvas(FW, FH);
  s.imageSmoothingEnabled = true;
  s.imageSmoothingQuality = 'high';
  s.drawImage(flagCloth(id), 0, 0, FW, FH);
  const x0 = left ? mast - 1 - FW : mast + 2, dip = (i: number) => Math.round((1 - Math.cos((i / 9 - f / BOAT_WAVES) * Math.PI * 2)) / 2 * Math.min(1, i / 4));
  for (let i = 0; i < FW; i++) {
    const far = left ? FW - 1 - i : i, y = top + dip(far);
    if (x0 + i < 0 || x0 + i >= W) continue;
    put(c, x0 + i, y - 1, '#2e1a0e', 1, FH + 2);
    c.drawImage(small, i, 0, 1, FH, x0 + i, y, 1, FH);
  }
  const end = left ? x0 - 1 : x0 + FW;
  if (end >= 0 && end < W) put(c, end, top + dip(FW - 1), '#2e1a0e', 1, FH);
}
const boats = new Map<string, HTMLCanvasElement>();
/** `hull` is the plain boat sprite, already facing the way it sails. The flag always reads left to right. */
export function flagBoat(id: string, hull: HTMLCanvasElement, left: boolean, frame: number): HTMLCanvasElement {
  const f = ((frame % BOAT_WAVES) + BOAT_WAVES) % BOAT_WAVES, key = `${id}:${left}:${f}`, hit = boats.get(key);
  if (hit) return hit;
  const { cv, c } = canvas(BOAT_W, BOAT_H), top = BOAT_CY - 12, mast = BOAT_CX - 12 + (left ? 12 : 11);
  c.drawImage(hull, BOAT_CX - 12, top);
  put(c, mast - 1, 0, '#2e1a0e', 3, top + 5);
  put(c, mast, 1, '#a8743c', 1, top + 4);
  wavingFlag(c, id, mast, 1, left, f);
  boats.set(key, cv);
  return cv;
}

/* ---------- 2 stars: bunting ---------- */
const PENNANT = [9, 9, 9, 7, 7, 5, 5, 3, 3, 1];
function pennant(c: Ctx, x: number, y: number, col: string): void {
  const line = mix(col, INK, 0.72), dark = mix(col, INK, 0.24), light = mix(col, SUN, 0.45);
  PENNANT.forEach((w, j) => put(c, x - (w >> 1) - 1, y + j, line, w + 2));
  put(c, x, y + PENNANT.length, line);
  PENNANT.forEach((w, j) => {
    const l = x - (w >> 1);
    put(c, l, y + j, col, w);
    if (w > 3) { put(c, l, y + j, light); put(c, l + w - 2, y + j, dark, 2); }
  });
  put(c, x - 4, y, mix(col, INK, 0.36), 9);
}
export const BUNTING_H = 22;
/** A string of pennants `w` art pixels wide, hung in swags; each cuisine's colours fly together. */
export function bunting(ids: string[], w: number): HTMLCanvasElement {
  const { cv, c } = canvas(w, BUNTING_H);
  if (!ids.length) return cv;
  const PITCH = 12, n = Math.max(1, Math.floor((w - 4) / PITCH)), swags = Math.max(1, Math.round(w / 92));
  const sag = (x: number) => { const u = ((x / w) * swags) % 1; return 1 + Math.round(24 * u * (1 - u)); };
  for (let x = 0; x < w; x++) { put(c, x, sag(x), '#2e1a0e', 1, 3); }
  for (let x = 0; x < w; x++) put(c, x, sag(x) + 1, '#d9b98a');
  // up to a pennant each when there are many; with few, they take turns so every swag has several
  const blocks = Math.min(n, Math.max(ids.length, swags)), x0 = (w - (n - 1) * PITCH) / 2;
  let was = -1, k = 0;
  for (let i = 0; i < n; i++) {
    const b = Math.floor((i * blocks) / n), id = ids[b % ids.length], cols = flagColors(id);
    k = b === was ? k + 1 : 0;
    was = b;
    const x = Math.round(x0 + i * PITCH);
    pennant(c, x, sag(x) + 2, cols[k % cols.length]);
  }
  for (let s = 0; s <= swags; s++) {
    const x = Math.min(w - 4, Math.max(0, Math.round((s * w) / swags) - 2));
    sprite(c, ['kkkk', 'kyok', 'kook', 'kkkk'], { k: '#3a1e08', y: '#ffe48a', o: '#e0a02c' }, x, 0);
  }
  return cv;
}

onFlagLoad(() => { boats.clear(); });
