// Rain, snow and fog that pass over the lands, from 20 stars on (game/weather.ts says where). Each front is its shadow on
// the ground, what falls, and the clouds it falls from. Flat pixels on the map's grid, like the rest.
import { RM, hash } from './core';
import { CLOUDSPR } from './land';
import { canvas, inDisc, type Ctx } from './pix';
import { shows } from './sky';
import { FS, WH, WW } from './world';
import { frontsAt, type Front, type Sky } from './game/weather';

/** Half width and half height of a front, and how high its clouds hang, in art pixels. */
const HW = 108, HH = 26, UP = 66;
const snap = (v: number) => Math.round(v / FS) * FS;
const made = new Map<string, HTMLCanvasElement>();
const once = (key: string, make: () => HTMLCanvasElement): HTMLCanvasElement => { let cv = made.get(key); if (!cv) made.set(key, cv = make()); return cv; };
/** A cloud in the grey of its weather. */
const cloud = (n: number, kind: Sky): HTMLCanvasElement => once(`c${n}${kind}`, () => {
  const src = CLOUDSPR[n % CLOUDSPR.length], { cv, c } = canvas(src.width, src.height);
  c.drawImage(src, 0, 0);
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = kind === 'rain' ? 'rgba(70,84,118,.58)' : 'rgba(150,166,196,.4)';
  c.fillRect(0, 0, cv.width, cv.height);
  return cv;
});
/** The shadow a cloud throws on the ground, flattened. */
const shade = (n: number): HTMLCanvasElement => once(`s${n}`, () => {
  const src = CLOUDSPR[n % CLOUDSPR.length], { cv, c } = canvas(src.width, Math.round(src.height * 0.7));
  c.drawImage(src, 0, 0, cv.width, cv.height);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = 'rgba(16,26,56,.2)';
  c.fillRect(0, 0, cv.width, cv.height);
  return cv;
});
/** A long flat bank of fog with stepped ends. */
const bank = (n: number): HTMLCanvasElement => once(`f${n}`, () => {
  const w = 120 + n * 34, h = 13, { cv, c } = canvas(w, h);
  for (let y = 0; y < h; y++) {
    const off = Math.abs(y - (h - 1) / 2), cut = Math.round((off * off) / 2.4) * 2 + Math.floor(hash(n, y >> 1) * 5) * 2;
    c.fillStyle = off > 4 ? 'rgba(226,234,244,.3)' : 'rgba(238,243,250,.5)';
    c.fillRect(cut, y, Math.max(0, w - 2 * cut), 1);
  }
  return cv;
});
/** Three clouds make a front: which, and where from its middle. */
const CLOUDS_AT = [[0, -50, -6], [1, 46, -10], [2, 0, 6]] as const;
const DROPS = 150;
function fall(c: Ctx, f: Front, x0: number, y0: number, t: number): void {
  const rain = f.kind === 'rain';
  for (let k = 0; k < DROPS; k++) {
    const a = hash(k, f.seed + 61) * 6.28, r = Math.sqrt(hash(f.seed + 67, k)) * 0.94, u = ((RM ? 0 : t * (rain ? 1.5 : 0.24)) + hash(k, f.seed + 71)) % 1;
    const gx = x0 + Math.cos(a) * r * HW * FS, gy = y0 + Math.sin(a) * r * HH * FS, high = (1 - u) * UP * FS;
    if (rain) {
      if (u > 0.93) { c.fillStyle = 'rgba(226,240,255,.8)'; c.fillRect(snap(gx) - FS, snap(gy), 3 * FS, FS); continue; }
      // a slanted streak of two short pieces
      c.fillStyle = 'rgba(206,228,252,.72)';
      const x = snap(gx + high * 0.22), y = snap(gy - high);
      c.fillRect(x, y - 3 * FS, FS, 3 * FS);
      c.fillRect(x - FS, y, FS, 3 * FS);
    } else {
      c.fillStyle = '#ffffff';
      const s = k % 3 ? 1 : 2;
      c.fillRect(snap(gx + Math.round(Math.sin(u * 9 + k) * 4) * FS), snap(gy - high), s * FS, s * FS);
    }
  }
}
type Seen = (x: number, y: number, m?: number) => boolean;
/** `scale` is the zoom: from far away only the clouds are drawn. */
export function drawWeather(c: Ctx, t: number, seen: Seen, scale: number): void {
  if (!shows('weather')) return;
  const now = new Date(), near = scale * FS >= 0.55;
  for (const f of frontsAt(now.getTime() / 1000, now.getMonth(), WW, WH)) {
    if (!seen(f.x, f.y, (HW + UP) * FS)) continue;
    if (f.kind === 'fog') {
      for (let k = 0; k < 7; k++) {
        const b = bank(k % 4), sway = RM ? 0 : Math.sin(t * 0.09 + k * 1.9 + f.seed) * 22;
        c.drawImage(b, snap(f.x + ((hash(k, f.seed + 31) - 0.5) * 110 + sway - b.width / 2) * FS), snap(f.y + (k * 12 - 38) * FS), b.width * FS, b.height * FS);
      }
      continue;
    }
    const parts = CLOUDS_AT.map(([k, dx, dy]) => ({ n: k + f.seed, x: f.x + (dx + (RM ? 0 : Math.sin(t * 0.2 + k * 2 + f.seed) * 4)) * FS, y: f.y + dy * FS }));
    for (const { n, x, y } of parts) { const v = shade(n); c.drawImage(v, snap(x - (v.width / 2) * FS), snap(y - (v.height / 2) * FS), v.width * FS, v.height * FS); }
    if (near) fall(c, f, f.x, f.y, t);
    c.globalAlpha = 0.94;
    for (const { n, x, y } of parts) { const v = cloud(n, f.kind); c.drawImage(v, snap(x - (v.width / 2) * FS), snap(y - (UP + v.height / 2) * FS), v.width * FS, v.height * FS); }
    c.globalAlpha = 1;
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
