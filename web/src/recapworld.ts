// Pieces of the game world for the recap scenes: islands with their cliffs and sea, trees, boards. Everything is
// painted on a stage of 270 x 480 pixels, each the size of a map pixel, in the colours of tools/paint_map.py.
import { gridPic } from './fleet';
import { canvas, put, sprite, type Ctx } from './pix';
import { RH, RW, rnd } from './recappage';
import { OAK, fill, hills, plank, turf, type Cut } from './recaptexture';
import { treeArt } from './seasons';
import type { Grid } from './shopart';
import { AR as AR_, FS as FS_, HB as HB_ } from './world';

export const AW = RW / 2, AH = RH / 2;
const AR = AR_ as unknown as { props: [number, number, string][]; meta: Record<string, number[] | undefined> }, FS = FS_ as number;
const HB = HB_ as Record<string, { x: number; y: number }>;
/** Islands as the map paints them, seen closer: turf, cliffs of layered rock where the coast faces down, wet sand, foam, and
 *  a sea that gets deeper in bands, with a net of light over the shallows. */
export function islands(c: Ctx, land: (x: number, y: number) => boolean, seed: number): void {
  const w = AW, h = AH, is = new Uint8Array(w * h), far = new Int32Array(w * h).fill(9999), CLIFF = 11;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (land(x, y)) { is[y * w + x] = 1; far[y * w + x] = 0; }
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && is[y * w + x] === 1;
  // how many pixels under a coast this one is
  const drop = (x: number, y: number) => { for (let k = 1; k <= CLIFF + 7; k++) if (at(x, y - k)) return k; return 0; };
  // how far the land is, in fifths of a pixel
  const pass = (from: number, to: number, by: number) => {
    for (let y = from; y !== to; y += by) for (let k = 0; k < w; k++) {
      const x = by > 0 ? k : w - 1 - k, i = y * w + x;
      for (const [a, b, n] of [[-by, 0, 5], [0, -by, 5], [-by, -by, 7], [by, -by, 7]]) if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h) far[i] = Math.min(far[i], far[(y + b) * w + x + a] + n);
    }
  };
  pass(0, h, 1); pass(h - 1, -1, -1);
  // every depth has a body, a ripple in the light and one in the shade
  const DEPTH: [string, string, string][] = [['#92e6f4', '#c4f6fa', '#76d8ee'], ['#5cd2f0', '#8ae4f6', '#46c0ea'], ['#39b0ec', '#5cc6f2', '#2f9ee4'], ['#288ce0', '#42a4ea', '#2279d0'], ['#2270cd', '#3a8cdc', '#1c60ba']];
  fill(c, 0, 0, w, h, (x, y) => {
    if (at(x, y)) return null;
    const k = drop(x, y), near = far[y * w + x] / 5, wob = (hills(x, y, 26, seed + 3) - 0.5) * 9 + (hills(x, y, 7, seed + 4) - 0.5) * 3;
    if (k && k <= CLIFF) {
      const block = hills(x + (k > 5 ? 9 : 0), 5, 5, seed + 9), crack = Math.floor((x + (k > 5 ? 3 : 0) + block * 3) % 7) === 0;
      if (k === 1) return '#3b7531';
      if (k === 2) return rnd(Math.floor(x / 2), 3) > 0.5 ? '#428a35' : '#6a4530';
      if (k === CLIFF) return '#4a3040';
      if (crack) return k > 7 ? '#4a3040' : '#64432b';
      if (k === 5 || k === 9) return '#785133';
      if (k === 3 || k === 6 || k === 10) return block > 0.45 ? '#cf9a68' : '#b07c4f';
      return block > 0.62 ? '#b07c4f' : block < 0.3 ? '#855a3a' : '#a06a42';
    }
    if (k > CLIFF) { const j = k - CLIFF; return j < 3 ? '#b49b64' : j < 5 ? '#e5c27c' : j < 6 ? '#c8f0f0' : '#6cc4d8'; }
    if (near <= 1) return '#d9b670';
    if (near <= 4) return hills(x, y, 3, 6) > 0.72 ? '#e5c27c' : '#f3d89a';
    if (near <= 5) return '#dcb878';
    // foam: one full line and a broken one further out
    const out = near + wob * 0.28;
    if (out < 7.4) return hills(x, y, 3.5, seed) > 0.24 ? '#f4feff' : '#c4f2fa';
    if (out > 10 && out < 11.3 && hills(x, y, 9, seed + 2) > 0.42) return '#dcfafc';
    const d = near + wob, i = d < 15 ? 0 : d < 31 ? 1 : d < 50 ? 2 : d < 74 ? 3 : 4, [m, l, s] = DEPTH[i];
    const net = Math.abs(hills(x + hills(y, 1, 11, 4) * 6, y * 1.5, i < 2 ? 8 : 12, seed + 6) - 0.5), swell = hills(x * 0.6, y * 1.9, 9, seed + 7);
    return (net < (i < 2 ? 0.032 : 0.02) && swell > 0.3) || swell > 0.8 ? l : swell < 0.2 ? s : m;
  });
  for (let y = 8; y < h - 8; y += 14) for (let x = 5; x < w - 12; x += 19) {
    const r = rnd(x + seed, y), X = x + Math.floor(rnd(y, x) * 8), n = far[y * w + X] / 5;
    if (n < 13 || drop(X, y) || drop(X + 7, y + 4)) continue;
    if (r < 0.2) { put(c, X, y, '#f4feff', 5); put(c, X + 6, y, '#f4feff', 2); put(c, X + 1, y + 1, n > 34 ? '#1f66c0' : '#3aaede', 8); } else if (r < 0.3 && n < 30) rock(c, X, y); else if (r < 0.4 && n < 40) weed(c, X, y);
  }
  turf(c, 0, 0, w, h, seed, at, 0.35);
}
const rock = (c: Ctx, x: number, y: number): void => { put(c, x - 1, y + 5, '#dcfafc', 11); sprite(c, ['..kkkk...', '.klhlmk..', 'klhlmmdk.', 'kllmmddk.', 'kmmddddkk', 'kddkkdddk'], { k: '#3a5668', d: '#5c8092', m: '#7fa4b0', l: '#a8c6cc', h: '#dcecec' }, x, y); };
const weed = (c: Ctx, x: number, y: number): void => sprite(c, ['..g...', 'g.gG..', 'gG.g.g', '.gGgG.', '..gg..'], { g: '#369395', G: '#5cb8ae' }, x, y);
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
  for (let j = -3; j < 3; j++) { const n = Math.round(Math.sqrt(1 - (j / 3.4) ** 2) * w * 0.5); put(c, Math.round(x) - n + 3, y + j, 'rgba(18,34,40,.36)', n * 2); }
  c.drawImage(cv, X, y - cv.height * k, w, cv.height * k);
}

/* ---------- wood ---------- */
/** A sign or a front of a few boards, not all cut to the same length; `rows` boards high. */
export function board(c: Ctx, x: number, y: number, w: number, h: number, rows = Math.max(1, Math.round(h / 15)), o: Cut = {}): void {
  const [k] = o.ramp ?? OAK, step = (h - 1) / rows;
  const each = (f: (x: number, y: number, w: number, h: number, r: number) => void) => { for (let r = 0; r < rows; r++) { const a = Math.round(r * step), l = r % 2, e = rows > 1 && r % 3 === 1 ? 1 : 0; f(x + l, y + a, w - l - e, Math.round((r + 1) * step) - a + 1, r); } };
  each((X, Y, W, H) => put(c, X + 3, Y + 4, 'rgba(24,10,24,.36)', W, H));
  each((X, Y, W, H, r) => { put(c, X, Y, k, W, H); plank(c, X + 1, Y + 1, W - 2, H - 2, { nails: true, ends: true, seed: r * 9 + w, ...o }); });
}
/** A square timber, standing or lying. */
export const beam = (c: Ctx, x: number, y: number, w: number, h: number, o: Cut = {}): void => plank(c, x, y, w, h, { line: true, up: h > w, ...o });
/** Rope wound round a post. */
export const rope = (c: Ctx, x: number, y: number, w: number, turns: number): void => fill(c, x - 1, y, w + 2, turns * 3 + 1, (i, j) => (j % 3 === 0 || i === 0 || i === w + 1 ? '#4a2e22' : (i + j) % 4 === 0 ? '#8a6238' : j % 3 === 1 ? '#ecd09a' : '#c49a5e'));
