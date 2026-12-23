// What a cuisine's land shows for its stars: flowers, crops and a gold coastline painted into the
// map, and a building and animals drawn over it. Where everything goes is planned ahead by
// tools/plan_land.py; here we only show the pieces that are earned (stars come from the rules module).
import PLOTS from './generated/plots.json';
import { RM } from './core';
import { house, stageOf, type House } from './houses';
import { canvas, litShape, sprite, type Pal } from './pix';

interface Dish { x: number; y: number; w: number }
export interface Land { id: string; disc: boolean; cs: { stars: number }; c: { region: string }; dishes: Dish[]; x: number; y: number; bx?: number; by?: number; stage?: number }
interface Plot { at: number[]; animals: number[][]; crops: number[][] }
const plots = PLOTS as Record<string, Plot>;
const starsOf = (H: Land): number => H.disc ? H.cs.stars : 0;

/** Rows the building's base hangs below its plot point, in art pixels. */
const BASE = 3;
/** Put each cuisine's flag on its planned plot. */
export function settlePlots(hubs: Land[], FS: number): void {
  for (const H of hubs) {
    const p = plots[H.id];
    if (p) { H.bx = p.at[0] * FS; H.by = p.at[1] * FS; }
    H.stage = stageOf(starsOf(H));
  }
}
export function houseOf(H: Land): House | null { return H.stage ? house(H.c.region, H.stage) : null; }
/** Where a land's building stands, in map units; `k` squashes it. */
function houseRect(H: Land, h: House, FS: number, k: number): [number, number, number, number] {
  const x = Math.round(H.bx! / FS), y = Math.round(H.by! / FS) + BASE, hh = h.h * k, ww = h.w * (2 - k);
  return [Math.round(x - ww / 2) * FS, Math.round(y - hh) * FS, ww * FS, hh * FS];
}
/** Half width, height above and depth below the plot point that dishes keep clear of, in art pixels. */
export function plotBox(H: Land): { hw: number; up: number; down: number } {
  const h = houseOf(H);
  return h ? { hw: h.w / 2 + 1, up: h.h - BASE, down: BASE + 1 } : { hw: 0, up: 0, down: 0 };
}

/* ---------- painted into the map ---------- */
type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB;
/** Petal colours, then the centre; index 8 is a stem, which darkens the grass. Matches plan_land.py. */
const BLOOM = ['#ffffff', '#ffd84a', '#ff8db0', '#b994ff', '#ff9d4d', '#ff5d6c', '#ffe9a0'].map(rgb);
const COAST = rgb('#ffd24a'), COAST_IN = rgb('#d9921e');

/** Flowers whose star count is reached, and gold along the edge of a five-star land. */
export function growPixel(d: Uint8ClampedArray, p: number, need: number, col: number, stars: number, edge: number): void {
  if (col && need && need <= stars) {
    if (col === 8) { d[p] *= 0.7; d[p + 1] *= 0.78; d[p + 2] *= 0.7; }
    else { const c = BLOOM[col - 1]; d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; }
  }
  if (stars >= 5 && edge) { const c = edge === 1 ? COAST : COAST_IN; d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2]; }
}

const VEG: Pal = { a: '#c8ec8a', b: '#9ed05a', c: '#5f9a3a', d: '#3f7430', s: '#8a5a34', t: '#5f3c22' };
const PADDY: Pal = { a: '#c8ec8a', b: '#9ed05a', c: '#7cba48', d: '#4f8f3a', s: '#74c2e4', t: '#4a9cc8' };
const GRAIN: Pal = { a: '#fff0a0', b: '#ffd860', c: '#e8a02c', d: '#8a8a34', s: '#c4935a', t: '#a07238' };
/** What a field looks like under snow. */
const STUBBLE: Pal = { a: '#ffffff', b: '#f0f6fd', c: '#c9b88c', d: '#9a8a62', s: '#dbe6f4', t: '#a6badb' };
const FIELDS = [VEG, PADDY, GRAIN];
/** Three short rows of planting, each on its own strip of soil or water. */
const FIELD = [
  '...ab..ab..ab..ab...', '..sbbcsbbcsbbcsbbcs.', '..sdcssdcssdcssdcss.', '...tttttttttttttttt.',
  '.ab..ab..ab..ab..ab.', 'sbbcsbbcsbbcsbbcsbbc', 'sdcssdcssdcssdcssdcs', '.tttttttttttttttttt.',
  '..ab..ab..ab..ab....', '.sbbcsbbcsbbcsbbcs..', '.sdcssdcssdcssdcss..', '..tttttttttttttttt..',
];
const near = (H: Land, X: number, Y: number, r: number): boolean => H.dishes.some(o => Math.hypot(o.x - X, (o.y + o.w * 0.3 - Y) * 1.2) < r);
export function plantCrops(d: Uint8ClampedArray, W: number, hubs: Land[], FS: number, snowAt: (i: number, j: number) => boolean): void {
  for (const H of hubs) for (const [x, y, k, need] of plots[H.id]?.crops ?? []) {
    if (starsOf(H) < need || near(H, x * FS, y * FS, 22 * FS)) continue;
    const pal = snowAt(x, y) ? STUBBLE : FIELDS[k];
    FIELD.forEach((row, j) => [...row].forEach((ch, i) => {
      if (ch === '.') return;
      const c = rgb(pal[ch]), p = ((y - 6 + j) * W + x - 10 + i) * 4;
      d[p] = c[0]; d[p + 1] = c[1]; d[p + 2] = c[2];
    }));
  }
}

/* ---------- animals ---------- */
const COAT: Pal = { k: '#3a2418', w: '#fbf6ea', W: '#d9cdb8', b: '#8a5a34', p: '#f2a9b0', r: '#d8433c', y: '#f2b632', t: '#d9a866', T: '#b07f42' };
const DARK: Pal = { ...COAT, w: '#6a5f6c', W: '#4e4552', b: '#5c5260', p: '#8a7a88' };
const COW = ['.kk.......kk..', 'kwWkkkkkkkwwk.', 'kpwwwbbwwwwWk.', '.kkwwbbbwwbWk.', '..kwwwbwwwbbWk', '..kwwwwwwwwwWk', '..kWWWWWWWWWk.', '..kwkkkkkkwk..', '..kkk....kkk..'];
const HEN = ['..rr....', '.kwwk..k', 'ywwwwkkw', '.kwwwwwk', '.kwwWWk.', '..kkkk..', '..y.y...'];
const GOAT = ['.kk........', 'kWkk.......', 'kwwwkkkkkk.', 'kwwwwwwwwwk', '.kkwwwwwwWk', '..kwwwwWWk.', '..kwkkkkwk.', '..kk....kk.'];
const CAMEL = ['.kkk....kk....', 'ktttk..kttk...', 'kkkttkkttttkk.', '..ktttttttttTk', '..kkttttttttTk', '...ktttttttTk.', '...ktkkkkkktTk', '...ktk...ktk..', '...ktk...ktk..', '...kkk...kkk..'];
const BEASTS: [string[], Pal][] = [[COW, COAT], [HEN, COAT], [COW, DARK], [CAMEL, COAT], [GOAT, COAT]];
const herd = new Map<string, HTMLCanvasElement>();
function beast(k: number, flip: boolean): HTMLCanvasElement {
  const key = `${k}${flip}`, hit = herd.get(key);
  if (hit) return hit;
  const [rows, pal] = BEASTS[k], w = Math.max(...rows.map(r => r.length)), { cv, c } = canvas(w, rows.length);
  sprite(c, flip ? rows.map(r => [...r.padEnd(w, '.')].reverse().join('')) : rows, pal, 0, 0);
  herd.set(key, cv);
  return cv;
}
/** Where an animal is on its stroll: a few steps out, a rest, and back. They face left as drawn. */
function stroll(seed: number, t: number): { dx: number; hop: number; flip: boolean } {
  const len = 5, u = (t * 0.09 + seed) % 1;
  if (RM) return { dx: 0, hop: 0, flip: seed > 0.5 };
  if (u < 0.2) return { dx: Math.round(-len + 2 * len * (u / 0.2)), hop: Math.floor(t * 6) % 2, flip: true };
  if (u < 0.5) return { dx: len, hop: 0, flip: true };
  if (u < 0.7) return { dx: Math.round(len - 2 * len * ((u - 0.5) / 0.2)), hop: Math.floor(t * 6) % 2, flip: false };
  return { dx: -len, hop: 0, flip: false };
}

type Ctx = CanvasRenderingContext2D;
/** Animals and buildings, in map units. `scale` squashes a building that has just grown. */
export function drawLife(c: Ctx, hubs: Land[], FS: number, t: number, seen: (x: number, y: number, m: number) => boolean, scale: (H: Land) => number): void {
  const at = (cv: HTMLCanvasElement, x: number, y: number, w: number, h: number) => c.drawImage(cv, Math.round(x) * FS, Math.round(y) * FS, w * FS, h * FS);
  c.fillStyle = 'rgba(30,20,10,.24)';
  for (const H of hubs) {
    const stars = starsOf(H);
    if (stars >= 2) for (const [x, y, k, need] of plots[H.id]?.animals ?? []) {
      if (stars < need || !seen(x * FS, y * FS, 40) || near(H, x * FS, y * FS, 19 * FS)) continue;
      const s = stroll((x * 0.137 + y * 0.311) % 1, t), cv = beast(k, s.flip), X = x + s.dx - (cv.width >> 1), Y = y - (cv.height >> 1);
      c.fillRect((X + 1) * FS, (Y + cv.height - 1) * FS, (cv.width - 2) * FS, 2 * FS);
      at(cv, X, Y - s.hop, cv.width, cv.height);
    }
    const h = houseOf(H);
    if (!h || !seen(H.bx!, H.by!, 80)) continue;
    const x = Math.round(H.bx! / FS), y = Math.round(H.by! / FS) + BASE;
    c.fillRect((x - h.w / 2 - 1) * FS, (y - 1) * FS, (h.w + 3) * FS, 3 * FS);
    c.drawImage(h.cv, ...houseRect(H, h, FS, scale(H)));
  }
}

/** The building of the selected land again, with a light outline. In screen pixels: `P2` places a map point, `S` is the zoom. */
export function drawLitHouse(c: Ctx, H: Land, FS: number, k: number, P2: (x: number, y: number) => number[], S: number): void {
  const h = houseOf(H);
  if (!h) return;
  const [mx, my, mw, mh] = houseRect(H, h, FS, k), [x, y] = P2(mx, my), w = mw * S, t = mh * S, ex = w / h.w, ey = t / h.h;
  c.drawImage(litShape(h.cv), x - ex, y - ey, w + 2 * ex, t + 2 * ey);
  c.drawImage(h.cv, x, y, w, t);
}
