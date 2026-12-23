// The four seasons, from 50 stars on (game/seasons.ts says when and where). The ground is painted in a handful of exact
// colours, so a season swaps them one for one while land.ts puts the map together; trees get new leaves, bare branches or
// snow. In the air: blossom and leaves that come down from the trees.
import { RM, hash } from './core';
import { canvas, inDisc, type Ctx } from './pix';
import { st } from './state';
import { AR, FH, FS } from './world';
import { TROPIC, leavesAt, momentAt, northern, type Grass } from './game/seasons';

type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as RGB;
/** The month shown on the map, or null while seasons are not reached or switched off. */
const month = (): number | null => (st.season as number | null | undefined) ?? null;

/* ---------- the ground ---------- */
/** Colours of tools/paint_map.py by climate: ground, bright meadow, ledge under it, outline, grass tufts. */
const LAND = [
  ['#6cb243', '#8ccb55', '#53983a', '#3b7531', '#428a35'], ['#b9b04c', '#d2c766', '#9d943f', '#7b7431', '#8b8637'], ['#41a048', '#62bd51', '#30813d', '#235f31', '#2b783a'],
  ['#e6c27c', '#f2d79c', '#d1a660', '#b28647', '#c89a59'], ['#aaa277', '#c2ba8d', '#8e8762', '#6f694d', '#807b59'], ['#4f8f56', '#69a967', '#3d7647', '#2f5c3c', '#356b41'],
  ['#a1b291', '#bdcbaa', '#86987b', '#67796b', '#7b8d73'], ['#e9f3f6', '#ffffff', '#cadee7', '#a5c0ce', '#bed4dd'], ['#b98a56', '#d1a46d', '#9c7043', '#7c5532', '#9c7043'],
].map(p => p.map(rgb));
const SNOW = ['#e4edf8', '#f8fbff', '#c3d3e9', '#a6badb', '#cbd9ec'].map(rgb), ICE = rgb('#d4ecf8'), ICE_LIT = rgb('#f2fbff'), ICE_EDGE = rgb('#8cc4e4');
/** Only the temperate and the northern grass turn; in autumn the tufts are fallen leaves. */
const TONES: Record<Exclude<Grass, 'base'>, Record<number, RGB[]>> = {
  gold: { 0: ['#b7ab42', '#d3c257', '#978732', '#6e6428', '#cf6f2a'].map(rgb), 5: ['#82904a', '#9da65c', '#687a3c', '#4a5c32', '#bb6a2c'].map(rgb), 6: ['#b0a87c', '#cbc094', '#948a64', '#70694e', '#b4643c'].map(rgb) },
  fresh: { 0: ['#78c44a', '#a0de64', '#5aa83e', '#3d8034', '#b0e676'].map(rgb), 5: ['#5ba25e', '#7cbd74', '#468a4e', '#326a3f', '#94d284'].map(rgb) },
  dull: { 0: ['#a0a563', '#b9bb7c', '#838950', '#63683f', '#8a8450'].map(rgb), 5: ['#7a8f6c', '#95a785', '#627657', '#495c44', '#6a7955'].map(rgb) },
};
const half = (a: RGB, b: RGB): RGB => [(a[0] + b[0]) >> 1, (a[1] + b[1]) >> 1, (a[2] + b[2]) >> 1];
const HALVES = Object.fromEntries(Object.entries(TONES).map(([k, t]) => [k, Object.fromEntries(Object.entries(t).map(([b, p]) => [b, p.map((c, i) => half(c, LAND[Number(b)][i]))]))])) as typeof TONES;
/** Climate x 5 + role of a painted colour, or -1; found once for every colour. */
const seen = new Int8Array(1 << 18).fill(-2);
function roleOf(r: number, g: number, b: number): number {
  const key = (r >> 2) << 12 | (g >> 2) << 6 | b >> 2;
  if (seen[key] !== -2) return seen[key];
  let best = -1, far = 160;
  LAND.forEach((p, i) => p.forEach((c, k) => { const d = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2; if (d < far) { far = d; best = i * 5 + k; } }));
  return seen[key] = best;
}
/** Random heights at the corners of the hills, made once: this runs for every pixel of the map. */
const GRID = 256, corner = new Float32Array(GRID * GRID);
for (let q = 0; q < corner.length; q++) corner[q] = hash(q % GRID, q >> 8);
/** Smooth noise from 0 to 1, `size` pixels to a hill. */
function hills(i: number, j: number, size: number, k: number): number {
  const x = i / size, y = j / size, a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, U = u * u * (3 - 2 * u), V = v * v * (3 - 2 * v);
  const x0 = (a + k) & 255, x1 = (a + 1 + k) & 255, y0 = (b & 255) << 8, y1 = ((b + 1) & 255) << 8, p = corner[y0 + x0], q = corner[y0 + x1], r = corner[y1 + x0], s = corner[y1 + x1];
  return p + (q - p) * U + (r - p) * V + (p - q - r + s) * U * V;
}
/** Whether snow lies on a pixel of the ground. */
export function snowAt(i: number, j: number): boolean {
  const m = month();
  if (m === null) return false;
  const v = j / FH, [full, thin] = momentAt(v, m).snow, n = northern(v);
  if (n > thin + 0.02 || !thin) return false;
  const flat = (n - full) / (thin - full);
  if (flat < -0.12) return true;
  const u = flat + (hills(i, j, 90, 7) - 0.5) * 0.3;
  return u < 0.04 || u < hills(i, j, 24, 31) * 0.72 + hills(i, j, 9, 57) * 0.2;
}
export const snowAtW = (x: number, y: number): boolean => snowAt(Math.floor(x / FS), Math.floor(y / FS));
/** Paints one row of the map after another; `null` when there is no season to show. `px` holds the colour of one pixel and is
 *  changed in place; the answer is whether that pixel is snow. */
export function seasonPainter(width: number): ((px: RGB, i: number, j: number, land: boolean, depth: number) => boolean) | null {
  const m = month();
  if (m === null) return null;
  // how much snow hangs over from the row above
  const hang = new Uint8Array(width);
  let row = -1, now = momentAt(0, m), n = 0, cold = false;
  const set = (px: RGB, c: RGB) => { px[0] = c[0]; px[1] = c[1]; px[2] = c[2]; };
  return (px, i, j, land, depth) => {
    if (j !== row) { row = j; const v = j / FH; now = momentAt(v, m); n = northern(v); cold = !!now.snow[1] && n < now.snow[1] + 0.02; }
    if (n > TROPIC + 0.04) { hang[i] = 0; return false; }
    if (!land) {
      const over = hang[i];
      if (over) hang[i]--;
      if (depth === 255) {
        // a lip of snow over the cliff, with a few longer tongues
        if (over > 1 || (over && (i % 7 < 2 || i % 11 === 5))) { set(px, over > 2 ? SNOW[0] : SNOW[3]); return true; }
        return false;
      }
      if (!cold || depth > 12) return false;
      if (px[0] > 170 && px[0] > px[2] + 20) { if (snowAt(i, j)) set(px, px[1] > 205 ? SNOW[0] : SNOW[2]); return false; }
      // the sea freezes along the coldest coasts
      if (depth < 2) return false;
      const freeze = (now.snow[0] - 0.05 - n) * 90 + hills(i, j, 20, 91) * 10 - 4;
      if (depth < Math.min(13, freeze)) set(px, depth + 1.6 > Math.min(13, freeze) ? ICE_EDGE : (i + 2 * j + (hills(i, j, 13, 17) * 30 | 0)) % 23 === 0 ? ICE_LIT : ICE);
      return false;
    }
    const role = roleOf(px[0], px[1], px[2]);
    if (cold && snowAt(i, j)) {
      hang[i] = 4;
      if (role >= 0 && role < 35) set(px, SNOW[role % 5]); else if (role >= 40) set(px, SNOW[role === 43 ? 3 : 0]);
      return true;
    }
    const under = hang[i] === 4;
    hang[i] = 0;
    if (role < 0) return false;
    const edge = n < TROPIC - 0.05 ? n : n + (hills(i, j, 60, 3) - 0.5) * 0.05, climate = Math.floor(role / 5);
    if (now.grass !== 'base' && edge < TROPIC) { const p = (edge < TROPIC - 0.018 ? TONES : HALVES)[now.grass][climate]; if (p) set(px, p[role % 5]); }
    // the shaded rim under a patch of snow
    if (under) { px[0] *= 0.74; px[1] *= 0.78; px[2] *= 0.86; }
    return false;
  };
}
/** What is left of a flower on snow: red berries and a few blue winter flowers; the others wait for spring. */
export const winterBloom = (col: number): number => (col === 5 || col === 6 ? 6 : col === 4 ? 4 : 0);

/* ---------- the trees ---------- */
export interface TreeArt { w: number; h: number; d: Uint8ClampedArray }
const meta = AR.meta as unknown as Record<string, number[]>;
const arts = new Map<string, TreeArt>();
/** Dark outline to bright rim. */
const LEAVES: Record<string, string[]> = {
  green: ['#1f5a2c', '#2f7d36', '#4a9e3f', '#76c04c', '#a8dc68'],
  white: ['#8a6a86', '#c698b4', '#ecc4d8', '#fbe2ec', '#ffffff'],
  gold: ['#7a4a1c', '#b8761e', '#e0a02a', '#f6c844', '#ffe98a'],
  orange: ['#6e2c18', '#ac4a1c', '#dc6e26', '#f49a3c', '#ffc86a'],
  red: ['#58182a', '#8e2430', '#c23a36', '#e2604a', '#f8957a'],
};
const LEAFY = /^(oak|cherry|birch|bush)/;
const base = (t: string): TreeArt => {
  const [ax, ay, w, h] = meta[t], A = st.ATL!, d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) d.set(A.data.subarray(((ay + y) * A.width + ax) * 4, ((ay + y) * A.width + ax + w) * 4), y * w * 4);
  return { w, h, d };
};
const lum = (d: Uint8ClampedArray, q: number) => d[q] * 0.3 + d[q + 1] * 0.59 + d[q + 2] * 0.11;
/** Leaves are green, pink or berry red; the rest is wood. */
const isLeaf = (d: Uint8ClampedArray, q: number) => d[q + 3] === 255 && (d[q + 1] > d[q] || d[q + 2] > d[q + 1] + 4 || d[q] > 200);
function recolour(a: TreeArt, look: string): TreeArt {
  const d = a.d.slice(), P = LEAVES[look].map(rgb), at: number[] = [];
  for (let q = 0; q < d.length; q += 4) if (isLeaf(a.d, q)) at.push(q);
  const sorted = at.map(q => lum(a.d, q)).sort((x, y) => x - y), cut = [0.16, 0.42, 0.72, 0.92].map(u => sorted[Math.floor(sorted.length * u)]);
  for (const q of at) { const l = lum(a.d, q), c = P[l < cut[0] ? 0 : l <= cut[1] ? 1 : l <= cut[2] ? 2 : l <= cut[3] ? 3 : 4]; d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; }
  return { ...a, d };
}
/** Bare branches on the same trunk, forking into the outline of the crown. */
function bare(t: string, a: TreeArt): TreeArt {
  const { w, h } = a, d = a.d.slice(), birch = t.startsWith('birch'), [K, M, L] = (birch ? ['#77707c', '#d6d2d8', '#ffffff'] : ['#4a2c1c', '#83543a', '#b98a5e']).map(rgb);
  let y0 = h, foot = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = (y * w + x) * 4; if (a.d[q + 3] !== 255) continue; foot = Math.max(foot, y); if (isLeaf(a.d, q)) y0 = Math.min(y0, y); }
  // the trunk is what stands in the lowest rows; everything above is grown anew
  let sum = 0, n = 0;
  for (let y = foot - 4; y <= foot; y++) for (let x = 0; x < w; x++) if (a.d[(y * w + x) * 4 + 3] === 255) { sum += x; n++; }
  const cx = Math.round(sum / n), top = foot - 5, wood = new Uint8Array(w * h), seed = t.charCodeAt(t.length - 1);
  for (let y = 0; y < top; y++) for (let x = 0; x < w; x++) { const q = (y * w + x) * 4 + 3; if (d[q] === 255) d[q] = 0; }
  const dot = (x: number, y: number) => { if (x > 0 && y > 0 && x < w - 1 && y < h) wood[y * w + x] = 1; };
  // each limb climbs one row at a time and leans a little further out as it goes
  const limb = (x: number, y: number, lean: number, rows: number, thick: number, k: number) => {
    for (let i = 0; i < rows; i++) {
      const X = Math.round(x), next = Math.round(x + lean);
      for (let b = 0; b < thick; b++) dot(X + b, y);
      for (let q = Math.min(X, next); q <= Math.max(X, next); q++) dot(q, y);
      x += lean; y--;
    }
    if (rows < 3 || k > 40) return;
    const turn = 0.5 + hash(k, seed) * 0.45;
    limb(x, y, Math.max(-1.5, lean * 0.6 - turn), Math.round(rows * (0.62 + hash(seed, k) * 0.2)), thick > 2 ? 2 : 1, k * 2);
    limb(x, y, Math.min(1.5, lean * 0.6 + turn), Math.round(rows * (0.62 + hash(seed, k + 9) * 0.2)), thick > 2 ? 2 : 1, k * 2 + 1);
  };
  const high = top - y0;
  limb(cx - 1, top, 0, Math.round(high * 0.3), birch ? 2 : 3, 1);
  // side twigs from the upper trunk
  limb(cx - 1, top - Math.round(high * 0.16), -1.1, Math.round(high * 0.2), 1, 5);
  limb(cx + 1, top - Math.round(high * 0.22), 1.1, Math.round(high * 0.2), 1, 6);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!wood[y * w + x]) continue;
    const q = (y * w + x) * 4, c = !wood[y * w + x + 1] && wood[y * w + x - 1] ? K : !wood[y * w + x - 1] && wood[y * w + x + 1] ? L : M;
    d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2]; d[q + 3] = 255;
  }
  return { w, h, d };
}
/** Snow along the top and on the lit side of every clump. */
export function withSnow(a: TreeArt, deep: boolean): TreeArt {
  const { w, h } = a, d = a.d.slice(), solid = (x: number, y: number) => y >= 0 && a.d[(y * w + x) * 4 + 3] === 255, all: number[] = [];
  for (let q = 0; q < d.length; q += 4) if (a.d[q + 3] === 255) all.push(lum(a.d, q));
  all.sort((x, y) => x - y);
  const hi = all[Math.floor(all.length * (deep ? 0.72 : 0.86))], mid = all[Math.floor(all.length * (deep ? 0.52 : 0.74))], top = deep ? 3 : 2;
  for (let y = 0; y < h * 0.86; y++) for (let x = 0; x < w; x++) {
    if (!solid(x, y)) continue;
    let over = 0; while (over <= top && solid(x, y - over - 1)) over++;
    const q = (y * w + x) * 4, l = lum(a.d, q), cap = over >= 1 && over <= top;
    // the first pixel stays: it is the outline
    if (!cap && l < mid) continue;
    const c = cap ? (over === top ? SNOW[2] : SNOW[1]) : l >= hi ? SNOW[1] : SNOW[2];
    d[q] = c[0]; d[q + 1] = c[1]; d[q + 2] = c[2];
  }
  return { w, h, d };
}
/** Snow on bare branches: a white line along the upper edge. */
function dusted(a: TreeArt): TreeArt {
  const { w } = a, d = a.d.slice();
  for (let q = w * 4; q < d.length * 0.8; q += 4) if (a.d[q + 3] === 255 && a.d[q - w * 4 + 3] !== 255 && (a.d[q + 7] === 255 || a.d[q - 1] === 255)) { d[q] = 246; d[q + 1] = 250; d[q + 2] = 255; }
  return { ...a, d };
}
/** The picture of a tree or rock by name, such as `oak1` or `oak1|red|snow`. */
export function treeArt(name: string): TreeArt {
  let a = arts.get(name);
  if (a) return a;
  const cut = name.lastIndexOf('|');
  if (cut < 0) a = base(name);
  else { const from = treeArt(name.slice(0, cut)), look = name.slice(cut + 1); a = look === 'snow' ? (name.includes('|bare') ? dusted(from) : withSnow(from, true)) : look === 'bare' ? bare(name.slice(0, cut), from) : recolour(from, look); }
  arts.set(name, a);
  return a;
}
/** What a tree standing at (x, y) in art pixels looks like this month. */
export function treeNow(t: string, x: number, y: number): string {
  const m = month(), v = y / FH;
  if (m === null || northern(v) > TROPIC) return t;
  const leafy = LEAFY.test(t), luck = hash(x + 5, y + 11), pick = hash(y + 3, x + 7), cherry = t.startsWith('cherry');
  let name = t;
  if (leafy) {
    const now = leavesAt(v, m, luck);
    if (now === 'bare') name += t.startsWith('bush') ? (snowAt(x, y) ? '' : '|gold') : '|bare';
    else if (now === 'turned') name += t.startsWith('birch') ? '|gold' : cherry ? (pick < 0.7 ? '|red' : '|orange') : pick < 0.42 ? '|orange' : pick < 0.72 ? '|gold' : '|red';
    else if (now === 'bloom') name += cherry || t.startsWith('bush') || pick > 0.45 ? '' : '|white';
    else if (cherry) name += '|green';
  }
  return snowAt(x, y) && !t.startsWith('pine_snow') ? `${name}|snow` : name;
}

/* ---------- in the air ---------- */
const FALLING: Record<string, string[]> = { pink: ['#ffc0d8', '#ff94bc'], white: ['#ffffff', '#f4cfe0'], gold: ['#f6c844', '#c98a24'], orange: ['#f49a3c', '#b8501e'], red: ['#e2604a', '#982a32'] };
const LEAF = [[[0, 0, 2], [1, 1, 1]], [[0, 0, 1], [0, 1, 1]], [[0, 0, 2], [0, 1, 1]], [[-1, 0, 3]]] as const;
/** Blossom and leaves coming down from the trees in view. */
export function drawFalling(c: Ctx, t: number, trees: { x: number; y: number; w: number; h: number; t: string; charted: boolean }[], scale: number): void {
  if (RM || month() === null || scale * FS < 0.8) return;
  for (const p of trees) {
    if (!p.charted) continue;
    const look = /\|(white|gold|orange|red)$/.exec(p.t)?.[1] ?? (/^cherry\d$/.test(p.t) && northern(p.y / FH) < TROPIC ? 'pink' : null);
    if (!look) continue;
    for (let k = 0; k < 3; k++) {
      const long = 5 + hash(p.x + k, p.y) * 5, run = t / long + hash(p.y, p.x + k * 3), u = run % 1, lap = Math.floor(run);
      if (hash(lap + p.x, k + p.y) < 0.4) continue;
      const x = p.x + p.w * (0.15 + hash(k + lap, p.x + p.y) * 0.7) + Math.sin(u * 9 + k) * 4 + u * 8, y = p.y + p.h * (0.35 + u * 0.72), col = FALLING[look];
      const f = u > 0.9 ? 3 : Math.floor(u * 14 + k) % 3;
      c.fillStyle = col[f === 1 ? 1 : 0];
      for (const [dx, dy, w] of LEAF[f]) c.fillRect((Math.round(x) + dx) * FS, (Math.round(y) + dy) * FS, w * FS, FS);
    }
  }
}
/** A round picture in four quarters, for lists. */
export function seasonsPic(): HTMLCanvasElement {
  const { cv, c } = canvas(22, 22), Q = [['#f8fbff', '#c3d3e9'], ['#ffc4da', '#f08cb4'], ['#f2a040', '#c4581e'], ['#8ccb55', '#53983a']];
  for (let y = -11; y < 11; y++) for (let x = -11; x < 11; x++) {
    if (!inDisc(11, x, y)) continue;
    const q = Q[(y < 0 ? 0 : 2) + (x < 0 ? 0 : 1)], edge = !inDisc(10, x, y);
    c.fillStyle = edge ? '#3a2418' : x === 0 || y === 0 || x === -1 || y === -1 ? '#fff4d8' : q[(x + 40) % 4 === 1 && (y + 40) % 4 === 1 ? 1 : 0];
    c.fillRect(x + 11, y + 11, 1, 1);
  }
  return cv;
}
