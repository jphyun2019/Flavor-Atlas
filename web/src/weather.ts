// Rain, storms, snow and fog that pass over the lands, from 20 stars on (game/weather.ts says where). A front is what it
// leaves on the ground (drawWet: puddles, or snow on the land and the trees), its shadow, what falls and its cloud bank.
// It is all drawn in flat pixels on the map's grid, like the rest.
import { RM, hash } from './core';
import { depthAtW, ownerAtW, planted, type Planted } from './land';
import { canvas, inDisc, type Ctx } from './pix';
import { shows, sky } from './sky';
import { st } from './state';
import { AR, FS, WH, WW } from './world';
import { frontsAt, type Front, type Sky } from './game/weather';

/** Half width and half height of the ground under a front, and how high its clouds hang, in art pixels. */
const HW = 96, HH = 34, UP = 72;
type Seen = (x: number, y: number, m?: number) => boolean;
const snap = (v: number) => Math.round(v / FS) * FS;
const made = new Map<string, HTMLCanvasElement>();
const once = (key: string, make: () => HTMLCanvasElement): HTMLCanvasElement => { let cv = made.get(key); if (!cv) made.set(key, cv = make()); return cv; };
/** Draws a sprite with its middle at (x, y). */
const stamp = (c: Ctx, cv: HTMLCanvasElement, x: number, y: number) => c.drawImage(cv, snap(x - (cv.width / 2) * FS), snap(y - (cv.height / 2) * FS), cv.width * FS, cv.height * FS);
const isStorm = (f: Front): boolean => f.kind === 'rain' && f.seed % 2 === 0;
const lookOf = (f: Front): string => (f.kind === 'snow' ? 'snow' : isStorm(f) ? 'storm' : 'rain');
let nowAt = -1, now: Front[] = [];
/** The fronts of this moment, worked out once a frame. */
function fronts(): Front[] {
  const d = new Date(), at = d.getTime() / 1000;
  if (at !== nowAt) { nowAt = at; now = frontsAt(at, d.getMonth(), WW, WH); }
  return now;
}

/* ---------- the cloud bank ---------- */
/** From the darkest fold to the lit rim. */
const TONES: Record<string, string[]> = {
  rain: ['#46536f', '#566585', '#6d7e9f', '#8b9bb9', '#b2bfd6'],
  storm: ['#2c3350', '#3b4466', '#515b80', '#6d7799', '#939dba'],
  snow: ['#8593b4', '#a0aeca', '#bdc9df', '#dbe4f2', '#ffffff'],
  flash: ['#8a86b8', '#aca6d2', '#d0c8e8', '#f0e6f4', '#fffbe6'],
};
const BW = 216, BH = 72, FLOOR = 58;
/** Three rows of round heads behind each other. Only the upper left edge of each head is lit, so they read as one cloud,
 *  and the lower part sinks into shade along a scalloped line. */
function bank(look: string, v: number, back: boolean): HTMLCanvasElement {
  return once(`b${look}${v}${back}`, () => {
    const { cv, c } = canvas(BW, BH), P = TONES[look], half = back ? 42 : 82, mid = BW / 2 + (back ? 0 : (v - 1) * 4), filled = new Uint8Array(BW * BH);
    for (let row = 0; row < (back ? 1 : 3); row++) {
      const n = back ? 3 : [3, 5, 8][row], wide = half * (back ? 1 : [0.5, 0.78, 1][row]), gap = (2 * wide) / n, heads: [number, number, number][] = [];
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n) * 2 - 1, k = hash(v * 31 + i * 7, row * 5 + (back ? 3 : 9)), r = Math.round(gap * (0.6 + k * 0.34) * (1 - Math.abs(u) * 0.16));
        heads.push([Math.round(mid + u * wide + (k - 0.5) * 6), FLOOR - Math.round((back ? 20 : [18, 10, 3][row]) * (1 - u * u * 0.7) + (row === 2 ? 2 : 0)), r]);
      }
      // big heads first, so the small ones sit in front of them
      heads.sort((p, q) => q[2] - p[2]);
      const body = back ? 1 : 2, foot = FLOOR - [17, 10, 7][row];
      const inside = (x: number, y: number) => heads.some(([hx, hy, r]) => inDisc(r, x - hx, y - hy) || (Math.abs(x - hx) < r - 1 && y >= hy));
      const own = (x: number, y: number) => heads.findIndex(([hx, hy, r]) => inDisc(r, x - hx, y - hy));
      for (let y = 0; y < FLOOR; y++) for (let x = 0; x < BW; x++) {
        if (!inside(x, y)) continue;
        const h = own(x, y);
        let tone = body;
        if (h >= 0) {
          const [hx, hy, r] = heads[h], X = x - hx, Y = y - hy;
          // bright against the sky, softer where it stands in front of the row behind, and a fold on every other head
          const open = !inside(x, y - 2) || !inside(x - 2, y - 1), sky = !filled[Math.max(0, y - 3) * BW + Math.max(0, x - 2)];
          if (open) tone = body + (sky ? 2 : 1);
          else if (sky ? !inside(x, y - 6) || !inside(x - 5, y - 4) : false) tone = body + 1;
          else if (h % 2 === 0 && !inDisc(r, X - 1, Y - 2) && X + Y < 0) tone = body + 1;
        }
        // the shaded lower part
        const g = Math.floor((x + v * 5) / 13), dx = ((x + v * 5) % 13) - 6, line = foot + Math.round((dx * dx) / 11) - Math.floor(hash(g, v + row * 3) * 4);
        if (y > line && tone <= body) tone = body - 1;
        if (y > line + 6 && !back) tone = Math.max(0, Math.min(tone, body) - 2);
        c.fillStyle = P[Math.min(4, tone)]; c.fillRect(x, y, 1, 1);
      }
      for (let y = 0; y < FLOOR; y++) for (let x = 0; x < BW; x++) if (inside(x, y)) filled[y * BW + x] = 1;
    }
    // torn shreds hanging from the belly
    const solid = c.getImageData(0, FLOOR - 1, BW, 1).data;
    if (!back) for (let x = 0; x < BW; x++) if (solid[x * 4 + 3]) {
      const g = x >> 3, long = Math.floor(hash(g, v + 40) * 6), edge = Math.min(x & 7, 7 - (x & 7));
      c.fillStyle = P[0]; c.fillRect(x, FLOOR, 1, Math.min(long, edge * 2));
    }
    return cv;
  });
}
/** Its shadow on the ground: the outline above and mirrored below, flattened. */
const shade = (look: string, v: number): HTMLCanvasElement => once(`s${look}${v}`, () => {
  const { cv, c } = canvas(BW, 60), src = bank(look, v, false);
  c.drawImage(src, 0, 0, BW, FLOOR, 0, 0, BW, 32);
  c.scale(1, -1);
  c.drawImage(src, 0, 0, BW, FLOOR, 0, -60, BW, 28);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = look === 'snow' ? 'rgba(36,52,96,.12)' : look === 'storm' ? 'rgba(10,16,44,.36)' : 'rgba(14,24,56,.24)';
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillRect(0, 0, BW, 60);
  return cv;
});

/* ---------- what lies on the ground ---------- */
interface Lying { x: number; y: number; r: number; n: number }
interface Ground { at: number; flat: Lying[]; trees: (Planted & { deep: boolean })[] }
const BIN = 64;
let binsOf: Planted[] | null = null, bins = new Map<number, Planted[]>();
/** The trees and rocks near a place, back to front. */
function treesIn(x0: number, y0: number, x1: number, y1: number): Planted[] {
  if (binsOf !== planted) {
    binsOf = planted; bins = new Map();
    for (const p of planted) { const k = (p.y >> 6) * 1000 + (p.x >> 6), l = bins.get(k); if (l) l.push(p); else bins.set(k, [p]); }
  }
  const out: Planted[] = [];
  for (let j = Math.floor(y0 / BIN) - 1; j <= Math.floor(y1 / BIN); j++) for (let i = Math.floor(x0 / BIN) - 1; i <= Math.floor(x1 / BIN); i++) for (const p of bins.get(j * 1000 + i) ?? []) out.push(p);
  return out;
}
const lying = new Map<number, Ground>();
/** What a front has left by now. It holds on for a while behind the front, and comes and goes piece by piece. */
function groundOf(f: Front): Ground {
  const at = Math.floor(nowAt * 2), hit = lying.get(f.seed);
  if (hit && hit.at === at && binsOf === planted) return hit;
  const snow = f.kind === 'snow', X = f.x / FS, Y = f.y / FS, wide = HW + 34, mid = X - f.dir * 34, tall = HH + 12;
  const cover = (x: number, y: number) => 1 - ((x - mid) / wide) ** 2 - ((y - Y) / tall) ** 2;
  const near = treesIn(mid - wide, Y - tall, mid + wide, Y + tall + 50), flat: Lying[] = [], G = snow ? 10 : 22;
  for (let gy = Math.floor((Y - tall) / G); gy <= (Y + tall) / G; gy++) for (let gx = Math.floor((mid - wide) / G); gx <= (mid + wide) / G; gx++) {
    const n = Math.floor(hash(gx + 13, gy + 29) * 997), x = Math.round((gx + 0.2 + hash(gy, gx + 3) * 0.6) * G), y = Math.round((gy + 0.2 + hash(gx, gy + 8) * 0.6) * G);
    const much = cover(x, y) * 1.5 - hash(gy + 41, gx) * 0.75;
    if (much <= 0 || (!snow && n % 5 < 2)) continue;
    const r = Math.min(3, 1 + Math.floor(much * 3)), rx = snow ? r * 3 + 2 : 7, ry = snow ? r * 2 + 1 : 4;
    if ([[0, 0], [-rx, 0], [rx, 0], [0, -ry], [0, ry + 1]].some(([a, b]) => ownerAtW((x + a) * FS, (y + b) * FS) < 0)) continue;
    if (near.some(p => x + rx > p.x + 2 && x - rx < p.x + p.w - 2 && y + ry > p.y + 2 && y - ry < p.y + p.h - 1)) continue;
    flat.push({ x, y, r, n });
  }
  const trees = snow ? near.map(p => ({ p, much: cover(p.x + p.w / 2, p.y + p.h) * 1.4 - hash(p.x, p.y) * 0.6 })).filter(q => q.much > 0).map(q => ({ ...q.p, deep: q.much > 0.3 })) : [];
  const g = { at, flat, trees };
  lying.set(f.seed, g);
  return g;
}
/** A patch of snow in one of three sizes: `edge` is the blue rim under it. */
const patch = (r: number, v: number, edge: boolean): HTMLCanvasElement => once(`p${r}${v}${edge}`, () => {
  const w = r * 3 + 2, h = r * 2 + 1, { cv, c } = canvas(w * 2, h * 2 + 1);
  for (const [dx, dy, k] of [[-0.3, 0.12, 0.66], [0.3, v ? -0.1 : 0.2, 0.62], [0, v ? 0.15 : -0.2, 0.74]]) for (let y = -h; y < h; y++) {
    const q = (y + 0.5 - dy * h) / (h * k); if (Math.abs(q) >= 1) continue;
    const half = Math.round(Math.sqrt(1 - q * q) * w * k), x = Math.round(w + dx * w) - half;
    c.fillStyle = edge ? '#9db4d6' : '#eef5fd'; c.fillRect(x, y + h + (edge ? 1 : 0), half * 2, 1);
  }
  return cv;
});
const PUDDLES = [['..ddddd...', '.dmmmmmdd.', 'dmllmmmmmd', '.dmmmmlmd.', '...dddd...'], ['...dddddd.....', '.ddmmmmmmddd..', 'dmmllmmmmmmmd.', 'dmmmmmmmllmmmd', '.ddmmmmmmmmdd.', '...ddddddd....']];
const puddle = (v: number): HTMLCanvasElement => once(`u${v}`, () => {
  const { cv, c } = canvas(PUDDLES[v][0].length, PUDDLES[v].length), P: Record<string, string> = { d: 'rgba(26,44,84,.5)', m: 'rgba(92,140,196,.75)', l: '#c8e2f8' };
  PUDDLES[v].forEach((row, y) => [...row].forEach((k, x) => { if (P[k]) { c.fillStyle = P[k]; c.fillRect(x, y, 1, 1); } }));
  return cv;
});
/** Snow on a tree or rock: along its top and on the lit side of every clump of leaves. */
const capped = (t: string, deep: boolean): HTMLCanvasElement => once(`t${t}${deep}`, () => {
  const [ax, ay, w, h] = (AR.meta as unknown as Record<string, number[]>)[t], A = st.ATL!, { cv, c } = canvas(w, h);
  const at = (x: number, y: number) => (y < 0 || x < 0 || x >= w || y >= h ? -1 : ((ay + y) * A.width + ax + x) * 4), solid = (x: number, y: number) => { const q = at(x, y); return q >= 0 && A.data[q + 3] === 255; };
  const lum = (x: number, y: number) => { const q = at(x, y); return A.data[q] * 0.3 + A.data[q + 1] * 0.59 + A.data[q + 2] * 0.11; };
  const all: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (solid(x, y)) all.push(lum(x, y));
  all.sort((a, b) => a - b);
  const hi = all[Math.floor(all.length * (deep ? 0.72 : 0.86))], mid = all[Math.floor(all.length * (deep ? 0.52 : 0.74))], top = deep ? 3 : 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!solid(x, y) || y > h * 0.86) continue;
    let under = 0; while (under <= top && solid(x, y - under - 1)) under++;
    // the first pixel stays: it is the outline
    const l = lum(x, y), cap = under >= 1 && under <= top;
    if (!cap && l < mid) continue;
    c.fillStyle = cap ? (under === top ? '#c4d4ec' : '#f6faff') : l >= hi ? '#f0f6fe' : '#bccde6';
    c.fillRect(x, y, 1, 1);
  }
  return cv;
});
/** Shadows, puddles and snow, right on the painted map: under the boats, buildings and animals. */
export function drawWet(c: Ctx, seen: Seen, scale: number): void {
  if (!shows('weather')) return;
  for (const f of fronts()) {
    if (f.kind === 'fog' || !seen(f.x, f.y, (HW + 80) * FS)) continue;
    if (scale * FS < 0.5) { stamp(c, shade(lookOf(f), f.seed % 3), f.x, f.y); continue; }
    const g = groundOf(f), put = (cv: HTMLCanvasElement, x: number, y: number) => c.drawImage(cv, x * FS, y * FS, cv.width * FS, cv.height * FS);
    if (f.kind === 'rain') { for (const q of g.flat) { const cv = puddle(q.n % 2); put(cv, q.x - (cv.width >> 1), q.y - 2); } stamp(c, shade(lookOf(f), f.seed % 3), f.x, f.y); continue; }
    // every rim first, so patches that touch become one field
    for (const edge of [true, false]) for (const q of g.flat) { const cv = patch(q.r, q.n % 2, edge); put(cv, q.x - cv.width / 2, q.y - (cv.height >> 1)); }
    for (const p of g.trees) put(capped(p.t, p.deep), p.x, p.y);
    stamp(c, shade('snow', f.seed % 3), f.x, f.y);
  }
}

/* ---------- what falls ---------- */
/** Rows of a small picture around a point. */
function motif(c: Ctx, x: number, y: number, dots: readonly (readonly [number, number, number])[], col: string): void {
  c.fillStyle = col;
  for (const [dx, dy, w] of dots) c.fillRect(x + dx * FS, y + dy * FS, w * FS, FS);
}
const SPLASH = [[[0, -1, 1], [-1, 0, 3]], [[-2, -2, 1], [2, -2, 1], [0, -3, 1], [-1, 0, 3]], [[-3, -1, 1], [3, -1, 1], [-2, 0, 1], [2, 0, 1]]] as const;
const RIPPLE = [[[-1, 0, 3]], [[-2, -1, 5], [-3, 0, 1], [3, 0, 1], [-2, 1, 5]], [[-3, -2, 7], [-5, -1, 2], [4, -1, 2], [-6, 0, 1], [6, 0, 1], [-5, 1, 2], [4, 1, 2], [-3, 2, 7]]] as const;
/** Far, middle and near drops: length, opacity, how fast. */
const DROPS = [[4, 0.34, 1.5], [6, 0.56, 1.8], [8, 0.85, 2.1]] as const;
/** The slant of the rain, blown along with the front. */
const LEAN = 0.24;
function rain(c: Ctx, f: Front, t: number, hard: boolean): void {
  const count = hard ? 300 : 190;
  for (let k = 0; k < count; k++) {
    const [long, clear, fast] = DROPS[k % 3], u = (t * fast + hash(k, f.seed + 71)) % 1.35, lap = Math.floor((t * fast + hash(k, f.seed + 71)) / 1.35);
    // a new place for every fall
    const a = hash(k + lap * 7, f.seed + 61) * 6.28, r = Math.sqrt(hash(f.seed + 67, k + lap * 3)), gx = f.x + Math.cos(a) * r * HW * FS, gy = f.y + Math.sin(a) * r * HH * FS;
    if (u >= 1) {
      const fr = Math.min(2, Math.floor((u - 1) / 0.117)), wet = depthAtW(gx, gy) > 2;
      if (k % 3) motif(c, snap(gx), snap(gy), wet ? RIPPLE[fr] : SPLASH[fr], wet ? `rgba(226,244,255,${0.75 - fr * 0.18})` : 'rgba(232,243,255,.85)');
      continue;
    }
    // from the belly of the cloud down to its own spot
    const high = (1 - u) * (UP * FS + gy - f.y);
    c.fillStyle = `rgba(208,228,252,${clear})`;
    // a slanted streak in two steps
    const x = snap(gx - f.dir * high * LEAN), y = snap(gy - high), cut = Math.ceil(long / 2);
    c.fillRect(x - f.dir * FS, y - long * FS, FS, cut * FS);
    c.fillRect(x, y - (long - cut) * FS, FS, (long - cut) * FS);
  }
}
const FLAKES = [[[0, 0, 1]], [[0, 0, 2], [0, 1, 2]], [[0, -1, 1], [-1, 0, 3], [0, 1, 1]], [[0, -2, 1], [-2, 0, 1], [-1, -1, 1], [1, -1, 1], [0, 0, 1], [2, 0, 1], [-1, 1, 1], [1, 1, 1], [0, 2, 1]]] as const;
function snowfall(c: Ctx, f: Front, t: number): void {
  for (let k = 0; k < 230; k++) {
    // small ones are further away and slower
    const size = k % 11 === 0 ? 3 : k % 4 === 0 ? 2 : k % 2, u = (t * (0.13 + size * 0.03) + hash(k, f.seed + 71)) % 1;
    const a = hash(k, f.seed + 61) * 6.28, r = Math.sqrt(hash(f.seed + 67, k)), high = (1 - u) * (UP + Math.sin(a) * r * HH);
    const sway = Math.sin(u * 11 + k) * (3 + size) + Math.sin(t * 0.7 + k * 0.3) * 2;
    motif(c, snap(f.x + (Math.cos(a) * r * HW - f.dir * high * 0.3 + sway) * FS), snap(f.y + (Math.sin(a) * r * HH - high) * FS), FLAKES[size], size ? '#ffffff' : '#d4e2f6');
  }
}

/* ---------- fog ---------- */
/** A rolling bank: low puffs along the top, thinning out in torn strips below. */
const roll = (v: number): HTMLCanvasElement => once(`f${v}`, () => {
  const w = 190 + v * 22, h = 40, { cv, c } = canvas(w, h), top = new Array<number>(w).fill(99);
  for (let i = 0; i < 15; i++) {
    const u = (i + 0.5) / 15, dome = Math.sin(u * Math.PI), r = Math.round(4 + dome * 7 + hash(i, v + 17) * 4), cx = Math.round(10 + u * (w - 20)), cy = 25 - Math.round(dome * 5 + hash(v, i + 3) * 4);
    for (let x = -r; x < r; x++) for (let y = -r; y < r; y++) if (inDisc(r, x, y)) { if (cx + x >= 0 && cx + x < w) top[cx + x] = Math.min(top[cx + x], cy + y); break; }
  }
  for (let x = 0; x < w; x++) {
    if (top[x] > 90) continue;
    const from = top[x];
    for (const [a, b, col] of [[from, from + 2, 'rgba(255,255,255,.72)'], [from + 2, from + 6, 'rgba(240,245,252,.6)'], [from + 6, 28, 'rgba(222,231,243,.5)']] as const) if (b > a) { c.fillStyle = col; c.fillRect(x, a, 1, b - a); }
  }
  // torn strips under it, shorter and thinner further down
  for (let y = 0; y < 5; y++) for (let i = 0; i < 5; i++) {
    const long = Math.round((30 - y * 4) * (0.6 + hash(i + v * 5, y) * 0.7)), x = Math.round(16 + ((i + hash(y, i + v)) / 5) * (w - 60));
    c.fillStyle = `rgba(226,234,245,${0.5 - y * 0.07})`; c.fillRect(x, 28 + y * 2, long, y < 2 ? 2 : 1);
  }
  return cv;
});
function fog(c: Ctx, f: Front, t: number): void {
  for (let k = 0; k < 6; k++) stamp(c, roll((k + f.seed) % 4), f.x + ((hash(k, f.seed + 31) - 0.5) * 90 + Math.sin(t * (0.05 + (k % 3) * 0.025) + k * 1.9 + f.seed) * (16 + k * 4)) * FS, f.y + (k * 15 - 40 + Math.sin(t * 0.3 + k) * 1.5) * FS);
}

/* ---------- the sky part ---------- */
const BOW = ['#f0646c', '#f8a45a', '#fbe27a', '#8fdc8c', '#6cb8f4', '#a48ce8'];
/** Half a rainbow ring, paler toward its feet. */
const rainbow = (): HTMLCanvasElement => once('bow', () => {
  const R = 92, { cv, c } = canvas(R * 2, R);
  for (let y = 0; y < R; y++) for (let x = 0; x < R * 2; x++) {
    const k = Math.floor((R - Math.hypot(x + 0.5 - R, R - y - 0.5)) / 2.5);
    if (k < 0 || k >= BOW.length) continue;
    c.globalAlpha = y > R - 14 ? 0.18 : y > R - 34 ? 0.34 : 0.5; c.fillStyle = BOW[k]; c.fillRect(x, y, 1, 1);
  }
  return cv;
});
const drift = (f: Front, t: number, k: number): number => Math.sin(t * 0.17 + k * 2 + f.seed) * (k ? 5 : 3);
/** `scale` is the zoom: from far away only the clouds are drawn. */
export function drawWeather(c: Ctx, time: number, seen: Seen, scale: number): void {
  if (!shows('weather')) return;
  const near = scale * FS >= 0.5, t = RM ? 0 : time;
  for (const f of fronts()) {
    if (!seen(f.x, f.y, (HW + UP) * FS)) continue;
    if (f.kind === 'fog') { fog(c, f, t); continue; }
    const look = lookOf(f), v = f.seed % 3, y = f.y - UP * FS;
    // the sun behind a shower
    if (look === 'rain' && sky().lamps < 0.2) { const b = rainbow(); stamp(c, b, f.x - f.dir * 70 * FS, f.y - (b.height / 2 - 14) * FS); }
    c.globalAlpha = 0.95;
    stamp(c, bank(look, v, true), f.x + (drift(f, t, 0) + (f.seed % 2 ? 12 : -12)) * FS, y - 12 * FS);
    c.globalAlpha = 1;
    if (near) { if (f.kind === 'snow') snowfall(c, f, t); else rain(c, f, t, look === 'storm'); }
    c.globalAlpha = 0.97;
    stamp(c, bank(look, v, false), f.x + drift(f, t, 1) * FS, y);
    c.globalAlpha = 1;
  }
}
/** A forked bolt from the belly of the cloud to the ground. */
const bolt = (v: number): HTMLCanvasElement => once(`z${v}`, () => {
  const { cv, c } = canvas(50, UP), way: [number, number, number][] = [];
  const run = (x: number, y: number, end: number, w: number, k: number) => {
    for (let i = 0; y < end; i++) { const down = 5 + Math.floor(hash(i + k, v) * 5), side = (i % 2 ? 1 : -1) * (3 + Math.floor(hash(v, i + k) * 5)); for (let j = 0; j < down && y < end; j++, y++) way.push([Math.round(x + (side * j) / down), y, w]); x += side; if (w > 1 && i === 3) run(x, y, y + 24, 1, k + 20); }
  };
  run(26, 0, UP, 2, 0);
  c.fillStyle = '#ffd860'; for (const [x, y, w] of way) if (w > 1) c.fillRect(x - 1, y, w + 2, 1);
  c.fillStyle = '#fffbe0'; for (const [x, y, w] of way) c.fillRect(x, y, w, 1);
  return cv;
});
/** Now and then a storm lights up from inside and strikes. Drawn over the dusk so it is bright at night; never the whole
 *  screen, and not at all with reduced motion. */
export function drawLightning(c: Ctx, t: number, seen: Seen, scale: number): void {
  if (RM || !shows('weather') || scale * FS < 0.35) return;
  for (const f of fronts()) {
    if (!isStorm(f) || !seen(f.x, f.y, (HW + UP) * FS)) continue;
    const every = 7 + (f.seed % 5), run = t + f.seed * 3.7, u = run % every, n = Math.floor(run / every);
    if (u > 0.3) continue;
    const x = f.x + (hash(n, f.seed) - 0.5) * 130 * FS;
    c.globalAlpha = u < 0.18 ? 0.8 : 0.35;
    stamp(c, bank('flash', f.seed % 3, false), f.x + drift(f, t, 1) * FS, f.y - UP * FS);
    c.globalAlpha = 1;
    if (u > 0.18) continue;
    stamp(c, once('glow', () => { const g = canvas(64, 24); for (const [k, col] of [[32, 'rgba(255,244,190,.2)'], [20, 'rgba(255,250,220,.3)']] as const) { g.c.fillStyle = col; for (let y = -12; y < 12; y++) for (let q = -32; q < 32; q++) if (inDisc(k, q, Math.floor((y + 0.5) * 2.7))) g.c.fillRect(q + 32, y + 12, 1, 1); } return g.cv; }), x, f.y + 8 * FS);
    stamp(c, bolt(n % 3), x, f.y + (8 - UP / 2) * FS);
  }
}
/** A small rain cloud, for lists. */
export const weatherPic = (): HTMLCanvasElement => once('pic', () => {
  const { cv, c } = canvas(24, 20);
  for (const [x, y, r] of [[7, 8, 5], [13, 6, 6], [18, 9, 4]]) for (let j = -r; j < r; j++) for (let i = -r; i < r; i++) if (inDisc(r, i, j) && y + j < 11) {
    c.fillStyle = y + j > 9 ? '#6c7a9a' : j + i < -r * 0.4 ? '#f4f8ff' : '#b4c0d8';
    c.fillRect(x + i, y + j, 1, 1);
  }
  c.fillStyle = '#6cb4f0';
  for (const [x, y] of [[6, 13], [11, 14], [16, 13], [8, 17], [14, 17]]) c.fillRect(x, y, 1, 3);
  return cv;
});
