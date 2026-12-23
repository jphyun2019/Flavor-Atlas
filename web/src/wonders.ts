// The rarest map rewards of the star total: northern lights and shooting stars at night (35 stars), a sea serpent in
// the deep ocean (75) and a gold compass lying on the sea (100).
import { RM, hash } from './core';
import { gridPic } from './fleet';
import { depthAtW } from './land';
import { canvas, inDisc, type Ctx } from './pix';
import { Art, ink, tones, type Grid } from './shopart';
import { shows, sky } from './sky';
import { FS, WH, WW } from './world';

type Seen = (x: number, y: number, m?: number) => boolean;
const snap = (v: number) => Math.round(v / FS) * FS;

/* ---------- northern lights, and southern ones ---------- */
/** Bottom to top: share of the height, and the light it adds. */
const FOLDS: readonly (readonly [number, string])[] = [[0.08, 'rgb(110,190,120)'], [0.26, 'rgb(48,136,84)'], [0.3, 'rgb(22,76,66)'], [0.2, 'rgb(30,34,62)'], [0.16, 'rgb(28,12,42)']];
export function drawAurora(c: Ctx, t: number, x0: number, x1: number, y0: number, y1: number): void {
  const dark = sky().lamps;
  if (dark < 0.5 || !shows('aurora')) return;
  const clock = RM ? 0 : t, step = Math.max(3, Math.ceil((x1 - x0) / FS / 240)) * FS;
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = dark;
  for (const [at, swing, high, seed] of [[0.105, 40, 96, 0], [0.185, 30, 74, 2.4], [0.985, 26, 80, 4.1]]) {
    const y = at * WH;
    if (y + 90 * FS < y0 || y - 190 * FS > y1) continue;
    for (let x = Math.floor(Math.max(0, x0) / step) * step; x < Math.min(WW, x1); x += step) {
      const u = x / FS, pulse = Math.sin(u * 0.011 + seed * 3 + clock * 0.07) + Math.sin(u * 0.0041 - clock * 0.04 + seed);
      // gaps in the curtain, and pleats along it
      if (pulse < -0.5) continue;
      const foot = y + (Math.sin(u * 0.017 + clock * 0.13 + seed) + Math.sin(u * 0.006 - clock * 0.05)) * swing * 0.5 * FS;
      // fades in from its ends, with fine rays along the top
      const rays = 0.82 + 0.1 * Math.sin(u * 0.31 + clock * 0.5 + seed) + 0.08 * Math.sin(u * 0.13 - clock * 0.3), h = Math.max(4 * FS, high * Math.min(1, (pulse + 0.5) * 1.6) * rays * FS);
      let top = foot;
      for (const [part, col] of FOLDS) {
        const ph = Math.max(FS, snap(h * part));
        top -= ph;
        c.fillStyle = col;
        c.fillRect(x, snap(top), step, ph);
      }
    }
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
}
let slot = -1, from: [number, number, number] = [0, 0, 1];
/** One star now and then, falling across whatever part of the map is on the screen. */
export function drawFallingStars(c: Ctx, t: number, x0: number, x1: number, y0: number, y1: number): void {
  if (RM || sky().lamps < 0.9 || !shows('aurora')) return;
  const n = Math.floor(t / 5), u = (t - n * 5) / 0.8;
  if (u > 1 || hash(n, 811) < 0.35) return;
  if (n !== slot) { slot = n; from = [x0 + (0.2 + hash(n, 821) * 0.6) * (x1 - x0), y0 + (0.12 + hash(823, n) * 0.4) * (y1 - y0), hash(n, 827) < 0.5 ? -1 : 1]; }
  const px = Math.max(FS, snap((x1 - x0) / 520)), at = Math.round(u * 46);
  for (let k = 0; k < 16; k++) {
    const i = at - k;
    if (i < 0) break;
    c.fillStyle = k < 2 ? '#ffffff' : k < 6 ? '#dcecff' : k < 11 ? '#8cb4e8' : '#4c6cb0';
    c.fillRect(from[0] + from[2] * i * 2 * px, from[1] + i * px, (k < 2 ? 2 : 1) * px * (k < 11 ? 2 : 1), (k < 2 ? 2 : 1) * px);
  }
}

/* ---------- the sea serpent ---------- */
const S = { a: '#8ce0b0', b: '#3fae8c', c: '#257a72', d: '#0f3a44', y: '#ffe9a0', f: '#f2904a', e: '#fff8e0', k: '#0f2a34' };
tones(S.d, S.a, S.b, S.c, S.y, S.f);
/** The head on its neck; the waterline is the last row. */
const head = (open: boolean): Grid => {
  const g = new Art(24, 25);
  g.rows([
    '......ff...........', '.....ffaaaa........', '....ff.aabbbb......', '...ff.aabbbbbbbb...', '....faabbebbbbbbb..', '...ff.abbbbbbbbbbb.',
    ...(open ? ['....f.abbbbbbccccc.', '...ff.abbbyy.......', '....f.abbbyyyyyy...', '.....fabbyyyyy.....'] : ['....f.abbbbbbbbbcc.', '...ff.abbbyyyyyyy..', '....f.abbyyyyyy....', '.....fabbyy........']),
    '....ffabbyy........', '....f.abbyc........', '...ff.abbyc........', '....faabbyc........', '...ffabbyyc........', '....fabbyc.........', '...ffabbyc.........', '...faabbyc.........', '...fabbyyc.........', '...fabbyc..........', '..ffabbyc..........', '..faabbyyc.........', '..fabbbyyc.........',
  ], S, 2, 1);
  g.line(ink);
  g.p(11, 5, S.k, 2, 2).p(11, 5, S.e);
  return g;
};
const HEAD = [head(false), head(true)];
/** One loop of its back: an arch with a fin along the top. */
const loop = (w: number, h: number): Grid => {
  const g = new Art(w + 4, h + 5), cx = (w + 3) / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w + 4; x++) {
    const X = (x - cx) / (w / 2), Y = (h - y - 0.5) / h, d = Math.hypot(X, Y), inner = Math.hypot(X / 0.52, Y / 0.46);
    if (d > 1 || inner < 1) continue;
    const near = d > 0.84;
    g.p(x, y + 4, near ? (X < 0.3 ? S.a : S.b) : inner < 1.35 ? S.y : X > 0.45 || (x + y) % 5 === 0 ? S.c : S.b);
  }
  for (let x = Math.round(cx - w * 0.26); x < cx + w * 0.26; x += 3) { const top = g.px.findIndex((c, i) => c !== null && i % g.w === x); if (top >= 0) { const y = Math.floor(top / g.w); g.p(x, y - 1, S.f, 2).p(x, y - 2, S.f); } }
  return g.line(ink);
};
const LOOPS = [loop(22, 13), loop(19, 11), loop(15, 9)];
const TAIL = new Art(13, 13).rows(['.ff.......', 'ffff......', '.fffa.....', '..ffab....', '...aabb...', '....abbc..', '....abbc..', '.....abbc.', '.....abbc.'], S, 1, 2).line(ink);
export const serpentPic = (): HTMLCanvasElement => gridPic(HEAD[0]);
let lair: { x: number; y: number } | null | undefined;
/** A different stretch of deep ocean every day, away from the compass. */
function findLair(): { x: number; y: number } | null {
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000), rose = findRose();
  for (let n = 0; n < 4000; n++) {
    const x = 500 + hash(n, day % 997) * (WW - 1000), y = 700 + hash(day % 991, n + 7) * (WH - 1400);
    if ([[0, 0], [70, 0], [-70, 0], [0, 40], [0, -40]].every(([i, j]) => depthAtW(x + i * FS, y + j * FS) >= 70) && (!rose || Math.hypot(rose.x - x, rose.y - y) > 170 * FS)) return { x, y };
  }
  return null;
}
export const whereSerpent = (): { x: number; y: number } | null => (lair === undefined ? (lair = findLair()) : lair);
/** How far each part is behind the head, in art pixels. */
const TRAIL = [0, 27, 51, 72, 89];
/** It comes up part by part, swims a stretch, goes under and comes back the other way. */
export function drawSerpent(c: Ctx, t: number, seen: Seen): void {
  if (!shows('serpent')) return;
  const at = whereSerpent();
  if (!at || !seen(at.x, at.y, 150 * FS)) return;
  const round = 26, lap = Math.floor(t / round), u = RM ? 11 : t - lap * round, left = !RM && lap % 2 === 1, dir = left ? -1 : 1, clock = RM ? 0 : t;
  for (let k = TRAIL.length - 1; k >= 0; k--) {
    const cv = gridPic(k === 0 ? HEAD[Math.floor(clock / 1.6) % 5 === 4 ? 1 : 0] : k === 4 ? TAIL : LOOPS[k - 1], left);
    // up in a second and a half, later for the parts further back, and down again the same way
    const up = Math.min(1, Math.max(0, Math.min((u - 1 - k * 0.7) / 1.5, (18 + k * 0.7 - u) / 1.5)));
    if (up <= 0) continue;
    const bob = Math.round((Math.sin(clock * 1.6 - k * 1.2) + 1) * (k ? 1.6 : 1)), h = Math.round(cv.height * up) - bob;
    if (h < 2) continue;
    const x = at.x + dir * (-70 + u * 9 - TRAIL[k] + 40) * FS, X = snap(x - (cv.width / 2) * FS), Y = snap(at.y + Math.sin(clock * 0.8 - k * 0.8) * 3 * FS);
    c.fillStyle = 'rgba(8,34,78,.26)';
    c.fillRect(X, Y, cv.width * FS, 4 * FS);
    c.fillRect(X + 3 * FS, Y + 4 * FS, (cv.width - 6) * FS, 2 * FS);
    // only what is over the waterline shows, with foam where it enters the water
    c.drawImage(cv, 0, 0, cv.width, h, X, Y - h * FS, cv.width * FS, h * FS);
    c.fillStyle = 'rgba(255,255,255,.8)';
    const r = Math.floor(clock * 2 + k) % 2;
    c.fillRect(X + (1 - r) * FS, Y, 6 * FS, FS);
    c.fillRect(X + (cv.width - 7 + r) * FS, Y, 6 * FS, FS);
  }
}

/* ---------- the gold compass ---------- */
const G = { h: '#fff4c0', l: '#ffd86a', m: '#f2b632', d: '#c07c1c', k: '#6a4210' };
/** A compass rose of radius r: a ring, four long points and four short ones, each half lit and half in shade. */
function rose(r: number): HTMLCanvasElement {
  const N = r * 2 + 1, { cv, c } = canvas(N, N), kind = (x: number, y: number): string | null => {
    const d = Math.hypot(x, y);
    if (d > r + 0.3) return null;
    for (const [len, turned, wide] of [[r - 0.5, false, 0.2], [r * 0.66, true, 0.24]] as const) {
      const X = turned ? (x + y) * 0.7071 : x, Y = turned ? (y - x) * 0.7071 : y, along = Math.max(Math.abs(X), Math.abs(Y)), side = Math.min(Math.abs(X), Math.abs(Y));
      if (along > len || side > (len - along) * wide / (1 - wide) || (side > along)) continue;
      const lit = Math.abs(X) > Math.abs(Y) ? Y * Math.sign(X) < 0 : X * Math.sign(Y) > 0;
      return lit ? (turned ? G.l : G.h) : turned ? G.d : G.m;
    }
    const q = d / r;
    if (r > 20) return (q > 0.74 && q < 0.79) || (q > 0.86 && q < 0.93) ? (x + y < 0 ? G.l : G.d) : q > 0.79 && q <= 0.86 && Math.floor((Math.atan2(y, x) / Math.PI + 1) * 16) % 2 ? G.m : q < 0.13 ? G.h : null;
    return q > 0.7 && q < 0.9 ? (x + y < 0 ? G.l : G.d) : null;
  };
  const at = (x: number, y: number) => x < 0 || y < 0 || x >= N || y >= N ? null : kind(x - r, y - r);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const col = at(x, y) ?? (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1) ? G.k : null);
    if (col) { c.fillStyle = col; c.fillRect(x, y, 1, 1); }
  }
  return cv;
}
const BIG = 46;
let bigRose: HTMLCanvasElement | null = null, smallRose: HTMLCanvasElement | null = null;
export const compassPic = (): HTMLCanvasElement => (smallRose ??= rose(12));
let spot: { x: number; y: number } | null | undefined;
/** Open water as near as possible to the middle of the South Atlantic. */
function findRose(): { x: number; y: number } | null {
  if (spot !== undefined) return spot;
  let best: { x: number; y: number } | null = null, least = Infinity;
  for (let y = 500; y < WH - 300; y += 40) for (let x = 400; x < WW - 400; x += 40) {
    const d = Math.hypot(x - WW * 0.415, y - WH * 0.7);
    if (d < least && Array.from({ length: 13 }, (_, k) => k).every(k => depthAtW(x + (k < 12 ? Math.cos(k * 0.5236) * 58 * FS : 0), y + (k < 12 ? Math.sin(k * 0.5236) * 58 * FS : 0)) >= 24)) { least = d; best = { x, y }; }
  }
  return (spot = best);
}
export const whereCompass = findRose;
export function drawCompass(c: Ctx, t: number, seen: Seen): void {
  if (!shows('compass')) return;
  const at = findRose();
  if (!at || !seen(at.x, at.y, 90 * FS)) return;
  const cv = (bigRose ??= rose(BIG)), X = snap(at.x - BIG * FS), Y = snap(at.y - BIG * FS);
  c.fillStyle = 'rgba(8,34,78,.2)';
  for (let j = -BIG; j < BIG; j++) { const w = Math.round(Math.sqrt(BIG * BIG - (j + 0.5) ** 2)); c.fillRect(X + (BIG - w + 2) * FS, Y + (BIG + j + 3) * FS, 2 * w * FS, FS); }
  c.drawImage(cv, X, Y, cv.width * FS, cv.height * FS);
  // N over the top point
  c.fillStyle = G.k;
  const nx = snap(at.x) - 4 * FS, ny = Y - 13 * FS;
  c.fillRect(nx - FS, ny - FS, 9 * FS, 11 * FS);
  c.fillStyle = G.l;
  for (const [x, y, w, h] of [[0, 0, 2, 9], [5, 0, 2, 9], [2, 2, 1, 3], [3, 3, 1, 3], [4, 4, 1, 3]]) c.fillRect(nx + x * FS, ny + y * FS, w * FS, h * FS);
  if (RM) return;
  // a glint that runs round the points
  const u = (t * 0.5) % 4, k = Math.floor(u), f = u - k;
  if (f < 0.3) {
    const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][k], z = f < 0.1 || f > 0.2 ? 1 : 3, x = snap(at.x) + dx * 34 * FS, y = snap(at.y) + dy * 34 * FS;
    c.fillStyle = '#ffffff';
    c.fillRect(x - z * FS, y, (2 * z + 1) * FS, FS);
    c.fillRect(x, y - z * FS, FS, (2 * z + 1) * FS);
  }
}
/** Curtains of light over snow, for lists. */
export function auroraPic(): HTMLCanvasElement {
  const { cv, c } = canvas(24, 20), P = (x: number, y: number, col: string, w = 1, h = 1) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  for (let y = 0; y < 20; y++) for (let x = 0; x < 24; x++) if (inDisc(10, Math.floor((x - 12) * 0.84), y - 10)) P(x, y, y > 14 ? '#dce8f8' : '#1c2a5c');
  for (let x = 3; x < 21; x++) { const y = 11 + Math.round(Math.sin(x * 0.7) * 1.6); P(x, y - 7, '#6a4cb0', 1, 2); P(x, y - 5, '#2f8c94', 1, 3); P(x, y - 2, '#62d890', 1, 2); }
  P(6, 3, '#ffffff'); P(17, 2, '#ffffff');
  return cv;
}
