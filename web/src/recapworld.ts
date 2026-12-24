// Pieces of the game world for the recap scenes: meadow, islands with their cliffs and sea, trees, wood. Everything is
// painted on a stage of 270 x 480 pixels, each the size of a map pixel, in the colours of tools/paint_map.py.
import { gridPic } from './fleet';
import { canvas, put, type Ctx } from './pix';
import { RH, RW, mix, rnd } from './recappage';
import { treeArt } from './seasons';
import type { Grid } from './shopart';
import { AR as AR_, FS as FS_, HB as HB_ } from './world';

export const AW = RW / 2, AH = RH / 2;
const AR = AR_ as unknown as { props: [number, number, string][]; meta: Record<string, number[] | undefined> }, FS = FS_ as number;
const HB = HB_ as Record<string, { x: number; y: number }>;
const GRASS = '#6cb243', FRESH = '#8ccb55', BLADE = '#53983a', DEEP = '#428a35';

/** Smooth hills between 0 and 1, the same each time. */
export function hills(x: number, y: number, step: number, seed: number): number {
  const i = Math.floor(x / step), j = Math.floor(y / step), u = x / step - i, v = y / step - j, e = (t: number) => t * t * (3 - 2 * t), a = (p: number, q: number) => rnd(p + seed * 17, q + seed * 5);
  const top = a(i, j) + (a(i + 1, j) - a(i, j)) * e(u), low = a(i, j + 1) + (a(i + 1, j + 1) - a(i, j + 1)) * e(u);
  return top + (low - top) * e(v);
}
const PETALS = ['#ffffff', '#ffd24a', '#ff6b6b', '#b994ff', '#ffa04a'];
/** Grass with lighter patches, tufts and flowers, wherever `on` says so. */
export function meadow(c: Ctx, x: number, y: number, w: number, h: number, seed: number, on: (x: number, y: number) => boolean = () => true, bloom = 0.16): void {
  const fresh = (i: number, j: number) => hills(i, j, 54, seed) > 0.54;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (on(i, j)) put(c, i, j, fresh(i, j) ? FRESH : fresh(i, j - 1) ? BLADE : GRASS);
  for (let j = y + 3; j < y + h - 4; j += 9) for (let i = x + 3; i < x + w - 5; i += 11) {
    const r = rnd(i + seed, j), X = i + Math.floor(rnd(j, i) * 6), Y = j + Math.floor(rnd(i, j + 9) * 5);
    if (![[-1, -1], [5, -1], [-1, 5], [5, 5]].every(([a, b]) => on(X + a, Y + b))) continue;
    const dark = fresh(X, Y) ? GRASS : BLADE;
    if (r < bloom) { const q = PETALS[Math.floor(rnd(Y, X) * PETALS.length)]; for (const [a, b] of [[1, 0], [0, 1], [2, 1], [1, 2]]) put(c, X + a, Y + b, q); put(c, X + 1, Y + 1, q === '#ffd24a' ? '#fff4c0' : '#ffd24a'); put(c, X + 1, Y + 3, DEEP); }
    else if (r < bloom + 0.3) for (const [a, b, n] of [[0, 1, 2], [2, 0, 3], [4, 1, 2]]) put(c, X + a, Y + b, r < bloom + 0.1 ? DEEP : dark, 1, n);
    else if (r < bloom + 0.42) for (const [a, n] of [[0, 2], [2, 3]]) put(c, X + a, Y + 3 - n, dark, 1, n);
  }
}
/** Islands as the map paints them: grass, cliffs where the coast faces down, sand, and the sea in bands of depth. */
export function islands(c: Ctx, land: (x: number, y: number) => boolean, seed: number, top = 0): void {
  const w = AW, h = AH, is = new Uint8Array(w * h), far = new Int32Array(w * h).fill(9999);
  for (let y = top; y < h; y++) for (let x = 0; x < w; x++) if (land(x, y)) { is[y * w + x] = 1; far[y * w + x] = 0; }
  // the cliff and the sand stand in the water under the coast
  const at = (x: number, y: number) => x >= 0 && y >= top && x < w && y < h && is[y * w + x] === 1, drop = (x: number, y: number) => { for (let k = 1; k <= 12; k++) if (at(x, y - k)) return k; return 0; };
  const pass = (from: number, to: number, by: number) => { for (let y = from; y !== to; y += by) for (let k = 0; k < w; k++) { const x = by > 0 ? k : w - 1 - k, i = y * w + x; for (const [a, b, n] of [[-by, 0, 5], [0, -by, 5], [-by, -by, 7], [by, -by, 7]]) if (x + a >= 0 && x + a < w && y + b >= top && y + b < h) far[i] = Math.min(far[i], far[(y + b) * w + x + a] + n); } };
  pass(top, h, 1); pass(h - 1, top - 1, -1);
  for (let y = top; y < h; y++) for (let x = 0; x < w; x++) {
    if (at(x, y)) continue;
    const k = drop(x, y), d = far[y * w + x] / 5 + (hills(x, y, 26, seed + 3) - 0.5) * 9, near = far[y * w + x] / 5;
    let q = near <= 2 ? '#f3d89a' : near <= 5 ? '#daf8fc' : d < 13 ? '#92e6f4' : d < 30 ? '#5cd2f0' : d < 50 ? '#39b0ec' : '#288ce0';
    if (k && k <= 7) { const s = rnd(Math.floor(x / 3), 4); q = k === 1 ? '#53983a' : k > 5 ? '#785133' : s < 0.3 ? '#8d633f' : s < 0.65 ? '#a06a42' : '#b07c4f'; if (x % 3 === 0 && k > 2) q = '#785133'; }
    else if (k > 7 && k <= 10) q = '#e5c27c'; else if (k > 10) q = '#7dc5d1';
    put(c, x, y, q);
  }
  for (let y = top + 6; y < h - 4; y += 13) for (let x = 5; x < w - 10; x += 19) {
    const r = rnd(x + seed, y), X = x + Math.floor(rnd(y, x) * 9), n = far[y * w + Math.min(w - 1, X)] / 5;
    if (n < 11) continue;
    if (r < 0.3) { put(c, X, y, n > 34 ? '#5cd2f0' : '#daf8fc', 6); put(c, X + 2, y + 1, n > 34 ? '#288ce0' : '#39b0ec', 5); } else if (r < 0.36 && n < 40) rock(c, X, y);
  }
  meadow(c, 0, top, w, h - top, seed, at);
}
function rock(c: Ctx, x: number, y: number): void {
  put(c, x + 1, y, '#5993a4', 5); put(c, x, y + 1, '#5993a4', 8, 3); put(c, x + 2, y, '#7fb4c2', 3); put(c, x + 1, y + 1, '#7fb4c2', 3); put(c, x, y + 4, '#3a7488', 8);
}
const cut = new Map<string, HTMLCanvasElement>();
/** A tree of the map standing with its foot at (x, y). */
export function tree(c: Ctx, name: string, x: number, y: number): void {
  let cv = cut.get(name);
  if (!cv) { const a = treeArt(name), q = canvas(a.w, a.h), im = q.c.createImageData(a.w, a.h); im.data.set(a.d); q.c.putImageData(im, 0, 0); cut.set(name, cv = q.cv); }
  c.drawImage(cv, Math.round(x - cv.width / 2), Math.round(y - (AR.meta[name]?.[4] ?? cv.height)));
}
/** The trees that grow around a land's heart, the most common first. */
export function treesOf(land: string): string[] {
  const H = HB[land], n = new Map<string, number>();
  for (const [x, y, t] of AR.props) { const d = Math.hypot(x - H.x / FS, y - H.y / FS), kind = t.replace(/\d+$/, ''); if (d < 320 && !/rock|bush|shrub/.test(kind)) n.set(kind, (n.get(kind) ?? 0) + 1 / (30 + d)); }
  const all = [...n].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  return all.length ? all.slice(0, 2) : ['oak'];
}
/** A drawn thing standing at (x, y), with the shade it throws on the ground. */
export function stand(c: Ctx, pic: HTMLCanvasElement | Grid, x: number, y: number, k = 1, left = false): void {
  const cv = pic instanceof HTMLCanvasElement ? pic : gridPic(pic, left), w = cv.width * k, X = Math.round(x - w / 2);
  put(c, X + 2, y - 2, 'rgba(24,50,24,.3)', w, 3); put(c, X + 5, y + 1, 'rgba(24,50,24,.3)', w - 5, 1);
  c.drawImage(cv, X, y - cv.height * k, w, cv.height * k);
}

/* ---------- wood ---------- */
export const WOOD = { k: '#3a2012', d: '#7a4a28', m: '#a4683a', l: '#c48a52', h: '#e2b078' };
/** A board of planks with nails, for lettering to be painted on. */
export function board(c: Ctx, x: number, y: number, w: number, h: number, rows = Math.max(1, Math.round(h / 15)), W = WOOD): void {
  put(c, x + 2, y + 3, 'rgba(24,16,20,.32)', w, h);
  put(c, x + 1, y, W.k, w - 2, h); put(c, x, y + 1, W.k, w, h - 2);
  const step = (h - 2) / rows;
  for (let r = 0; r < rows; r++) {
    const a = y + 1 + Math.round(r * step), b = y + 1 + Math.round((r + 1) * step), tone = r % 2 ? W.m : mix(W.m, W.l, 0.3);
    put(c, x + 1, a, tone, w - 2, b - a); put(c, x + 1, a, W.l, w - 2); put(c, x + 1, a, W.h, Math.round(w * 0.3)); put(c, x + 1, b - 1, W.d, w - 2);
    for (let i = x + 6 + Math.floor(rnd(r, x) * 12); i < x + w - 16; i += 19 + Math.floor(rnd(i, r) * 14)) { const v = a + 3 + Math.floor(rnd(r, i) * Math.max(1, b - a - 6)); put(c, i, v, W.d, 7); put(c, i + 2, v + 1, W.l, 4); }
    for (const i of [x + 3, x + w - 5]) { put(c, i, Math.floor((a + b) / 2) - 1, W.k, 2, 2); put(c, i, Math.floor((a + b) / 2) - 1, W.h); }
  }
}
/** A square timber, standing or lying. */
export function beam(c: Ctx, x: number, y: number, w: number, h: number, W = WOOD): void {
  put(c, x, y, W.k, w, h); put(c, x + 1, y + 1, W.m, w - 2, h - 2);
  if (h > w) { put(c, x + 1, y + 1, W.l, 1, h - 2); put(c, x + w - 2, y + 1, W.d, 1, h - 2); for (let j = y + 5; j < y + h - 9; j += 17) put(c, x + 2 + (j % 2), j, W.d, 1, 6); }
  else { put(c, x + 1, y + 1, W.l, w - 2); put(c, x + 1, y + h - 2, W.d, w - 2); for (let i = x + 5; i < x + w - 9; i += 23) put(c, i, y + 2 + (i % Math.max(1, h - 4)), W.d, 9); }
}
/** A wall or floor of planks behind a scene. */
export function planking(c: Ctx, x: number, y: number, w: number, h: number, step: number, W: { k: string; d: string; m: string; l: string }): void {
  put(c, x, y, W.m, w, h);
  for (let j = 0, r = 0; j < h; j += step, r++) {
    if (r % 3 === 1) put(c, x, y + j, mix(W.m, W.l, 0.35), w, Math.min(step, h - j));
    put(c, x, y + j, W.l, w); put(c, x, y + j + step - 1, W.k, w);
    for (let i = x + Math.floor(rnd(r, 2) * 30); i < x + w; i += 34 + Math.floor(rnd(i, r) * 30)) { put(c, i, y + j + 3 + Math.floor(rnd(r, i) * (step - 7)), W.d, 12); if (rnd(i, r + 5) < 0.3) { put(c, i + 20, y + j + 1, W.k, 1, step - 2); } }
  }
}
