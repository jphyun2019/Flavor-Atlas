// The five recap pictures: a wall calendar, a page of a road atlas, a packet on a shelf, a till receipt and a laid
// table. Each is one printed thing with only the words that thing would carry. Drawn on a grid 540 x 960 shown at twice
// that; photos are laid in at full sharpness, their plates cut out along the ellipse the photo check found.
// Spec: docs/superpowers/specs/2026-12-23-sharing-design.md, section 4.
import { D } from './core';
import { ingName, ingPic } from './dex';
import { flagColors } from './flags';
import { flagPole } from './flagpole';
import { wrap } from './game/postcard';
import { bestOf, fullNameOf, gridOf, isYear, momentsOf, monthName, nameOf, shortDate, type Facts, type LandCount, type Moment, type Plate, type RecapCook, type RecapData } from './game/recap';
import { LF as LF_ } from './land';
import { hubOf, landPic } from './landpic';
import { canvas, crop, disc, put, sprite, star, textMask, up, type Ctx, type Pal } from './pix';
import { B, M, S, T, bigger, frame, pixelated, ready, smoothFont, widthOf } from './postcard';
import { plateCanvas, spriteCanvas } from './spriteCanvas';
import { storedSprite } from './sprite/stored';
import type { SpriteData } from './sprite/types';
import { FH as FH_, FS as FS_, FW as FW_ } from './world';

export const RW = 540, RH = 960, RK = 2;
const FS = FS_ as number, FW = FW_ as number, FH = FH_ as number, LF = LF_ as { cv: HTMLCanvasElement };
/** A photo ready to draw, with its plate when the check found one. */
export interface Shot { img: CanvasImageSource; w: number; h: number; plate: Plate | null }
export interface Scene {
  data: RecapData; facts: Facts; shots: Map<string, Shot>; sprite: (dish: string) => HTMLCanvasElement;
  /** Who it is signed by: @name while their map is public, else their chef name. */ by: string; chef: string; rank: string;
  /** Cooks the player put in a place, by place. */ choice: Map<string, string>; /** Photos to show whole, not cut along the plate. */ whole: Set<string>;
}
/** A photo or dish on a picture that can be changed, in grid units. */
export interface Spot { slot: string; cook: string; /** What may go there. */ from: string[]; x: number; y: number; w: number; h: number }
export interface Drawn { cv: HTMLCanvasElement; spots: Spot[] }
export interface Picture { key: string; name: string; draw: (s: Scene) => Drawn; /** Left out without this. */ when?: (d: RecapData) => boolean }

const INK = '#3a2e26', SOFT = '#8a7462', RED = '#b8322a';
const landName = (id: string): string => (D.cuisines as { id: string; name: string }[]).find(c => c.id === id)?.name ?? id;
const rnd = (a: number, b = 0): number => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const tint = (cv: HTMLCanvasElement, col: string): HTMLCanvasElement => { const r = canvas(cv.width, cv.height); r.c.drawImage(cv, 0, 0); r.c.globalCompositeOperation = 'source-in'; put(r.c, 0, 0, col, cv.width, cv.height); return r.cv; };
const rgb = (h: string): number[] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number): string => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const light = (h: string): number => { const [r, g, b] = rgb(h); return (0.3 * r + 0.59 * g + 0.11 * b) / 255; };
const vivid = (h: string): number => { const v = rgb(h); return Math.max(...v) - Math.min(...v); };

/* ---------- the sheet ---------- */
export interface FoodLook { /** White edge, 0 for none. */ edge?: number; shadow?: [x: number, y: number, blur: number, alpha: number] }
/** A picture being drawn: `c` is in grid units, on a canvas RK times as large. */
export class Page {
  readonly cv: HTMLCanvasElement;
  readonly c: Ctx;
  readonly spots: Spot[] = [];
  constructor(readonly s: Scene) { ({ cv: this.cv, c: this.c } = canvas(RW * RK, RH * RK)); this.c.scale(RK, RK); }
  text(str: string, font: string, col: string, x: number, y: number, k = 1, al: 'l' | 'c' | 'r' = 'l'): void {
    if (!str) return;
    const w = widthOf(str, font, k), left = Math.round(x - (al === 'c' ? w / 2 : al === 'r' ? w : 0));
    if (pixelated(str, font)) { this.c.drawImage(bigger(textMask(str, font, col), k), left - k, y - 2 * k); return; }
    this.c.font = smoothFont(font, k);
    this.c.fillStyle = col;
    this.c.textBaseline = 'alphabetic';
    this.c.fillText(str, left, y + Number(/(\d+)px/.exec(font)![1]) * k * 0.86);
  }
  /** What stands in a place: the player's choice, else `own`. The place can then be pressed. */
  chosen(slot: string, own: RecapCook, from: RecapCook[]): RecapCook { return from.find(c => c.id === this.s.choice.get(slot)) ?? own; }
  /** A cook as its cut-out plate, a square print of its photo, or its sprite as a sticker. `slot` lets the player change it. */
  food(cook: RecapCook, x: number, y: number, size: number, rot = 0, look: FoodLook = {}, slot?: { name: string; from: RecapCook[] }): void {
    const { c, s } = this, shot = s.shots.get(cook.id), edge = look.edge ?? 3, [sx, sy, blur, alpha] = look.shadow ?? [5, 9, 10, 0.42];
    if (slot && (slot.from.length > 1 || shot?.plate)) this.spots.push({ slot: slot.name, cook: cook.id, from: slot.from.map(q => q.id), x: x - size / 2, y: y - size / 2, w: size, h: size });
    if (!shot) { this.sticker(s.sprite(cook.dish), x, y, Math.max(1, Math.round(size / 27)), edge > 0, alpha); return; }
    c.save();
    c.translate(x, y);
    c.rotate((rot * Math.PI) / 180);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    const cast = (fill: string, path: () => void) => { c.save(); c.shadowColor = `rgba(20,10,20,${alpha})`; c.shadowOffsetX = sx * RK; c.shadowOffsetY = sy * RK; c.shadowBlur = blur * RK; c.fillStyle = fill; c.beginPath(); path(); c.fill(); c.restore(); };
    if (shot.plate && !s.whole.has(cook.id)) {
      const [px, py, rx, ry] = shot.plate, k = size / 2 / Math.max(rx * shot.w, ry * shot.h), a = rx * shot.w * k, b = ry * shot.h * k;
      cast(edge ? '#fffdf6' : '#40302a', () => c.ellipse(0, 0, a + edge, b + edge, 0, 0, 7));
      c.beginPath();
      c.ellipse(0, 0, a, b, 0, 0, 7);
      c.clip();
      c.drawImage(shot.img, -px * shot.w * k, -py * shot.h * k, shot.w * k, shot.h * k);
    } else {
      const w = size * 0.86, m = Math.max(edge, Math.round(size * 0.035)), side = Math.min(shot.w, shot.h);
      cast('#fffdf6', () => c.rect(-w / 2 - m, -w / 2 - m, w + 2 * m, w + 2 * m));
      c.drawImage(shot.img, (shot.w - side) / 2, (shot.h - side) / 2, side, side, -w / 2, -w / 2, w, w);
    }
    c.restore();
  }
  sticker(pic: HTMLCanvasElement, x: number, y: number, k: number, edge: boolean, alpha: number): void {
    const { cv, c } = canvas(pic.width + 2, pic.height + 2), white = tint(pic, '#fffdf6');
    if (edge) for (const [a, b] of [[0, 1], [2, 1], [1, 0], [1, 2], [0, 0], [2, 2], [0, 2], [2, 0]]) c.drawImage(white, a, b); else c.drawImage(white, 1, 1);
    const X = Math.round(x - (cv.width * k) / 2), Y = Math.round(y - (cv.height * k) / 2), q = this.c;
    q.globalAlpha = alpha * 0.8;
    q.drawImage(bigger(tint(cv, '#2a140c'), k), X + k, Y + Math.ceil(k * 1.5));
    q.globalAlpha = 1;
    q.drawImage(bigger(cv, k), X, Y);
    q.drawImage(bigger(pic, k), X + k, Y + k);
  }
  done(): Drawn { return { cv: this.cv, spots: this.spots }; }
}

/* ---------- drawn letters ---------- */
export interface Ink { /** Outline, side, face above and below, light and shade. */ k: string; ext: string; m: string; d: string; h: string; s: string; depth?: number; line?: number }
const flat = (col: string): Ink => ({ k: col, ext: col, m: col, d: col, h: col, s: col, depth: 0, line: 0 });
/** The shape of a word, `f` grid pixels for each pixel of the font: the pixel font grown with rounded corners, or any other script at that size. */
function shape(str: string, f: number): HTMLCanvasElement {
  if (!pixelated(str, B)) {
    const probe = canvas(1, 1).c, font = `bold ${Math.round(12 * f)}px 'Noto Sans','Segoe UI','Helvetica Neue',sans-serif`;
    probe.font = font;
    const w = Math.ceil(probe.measureText(str).width) + 8, h = Math.ceil(21 * f), { cv, c } = canvas(w, h);
    c.font = font;
    c.textBaseline = 'alphabetic';
    c.fillText(str, 4, h * 0.68);
    const d = c.getImageData(0, 0, w, h);
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 120 ? 255 : 0;
    c.putImageData(d, 0, 0);
    return crop(cv);
  }
  let q = crop(textMask(str, B, '#000000')), n = 1;
  const w = q.width, h = q.height;
  for (; n < f; n *= 2) q = up(q);
  if (n === f) return q;
  const o = canvas(Math.max(1, Math.round(w * f)), Math.max(1, Math.round(h * f)));
  o.c.drawImage(q, 0, 0, o.cv.width, o.cv.height);
  return o.cv;
}
/** Letters lit from the upper left, with an outline and depth. */
export function letters(str: string, f: number, p: Ink): HTMLCanvasElement {
  const q = shape(str, f), w = q.width, h = q.height, d = p.depth ?? 6, l = p.line ?? 3, r = canvas(w + 2 * l + d, h + 2 * l + d), ln = tint(q, p.k), ex = tint(q, p.ext), fat = canvas(w + 2 * l, h + 2 * l);
  for (let y = -l; y <= l; y++) for (let x = -l; x <= l; x++) if (Math.hypot(x, y) <= l + 0.3) fat.c.drawImage(ln, l + x, l + y);
  for (let i = d; i >= 0; i--) r.c.drawImage(fat.cv, i, i);
  for (let i = d; i > 0; i--) r.c.drawImage(ex, l + i, l + i);
  if (d) r.c.drawImage(ln, l + 1, l + 1);
  const { cv, c } = canvas(w, h), mid = Math.round(h * 0.56);
  c.drawImage(tint(q, p.m), 0, 0);
  if (p.m !== p.d) {
    c.globalCompositeOperation = 'source-atop';
    put(c, 0, mid, p.d, w, h - mid);
    // the two tones meet in three bands of dots
    for (let j = 0; j < 9; j++) for (let x = 0; x < w; x++) if (j < 3 ? x % 4 === 0 && j % 2 === 0 : j < 6 ? (x + j) % 2 === 0 : (x + j) % 2 === 0 || x % 4 === 1) put(c, x, mid - 9 + j, p.d);
    c.globalCompositeOperation = 'source-over';
  }
  const rim = (dx: number, dy: number, col: string) => { const e = canvas(w, h); e.c.drawImage(q, 0, 0); e.c.globalCompositeOperation = 'destination-out'; e.c.drawImage(q, dx, dy); c.drawImage(tint(e.cv, col), 0, 0); };
  if (p.s !== p.m) rim(-2, -2, p.s);
  if (p.h !== p.m) rim(2, 2, p.h);
  r.c.drawImage(cv, l, l);
  return r.cv;
}
/** The largest size, up to `most`, at which a word fits. */
const fit = (str: string, w: number, h: number, most: number): number => { const q = shape(str, 2); return Math.min(most, (w * 2) / q.width, (h * 2) / q.height); };
/** Han, kana or hangul, which may break between any two letters. */
const CJK = /^[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]+$/;
/** The way to break a name into lines that lets its letters be largest. */
function lines(name: string, w: number, h: number, most: number): { rows: string[]; f: number } {
  const chars = CJK.test(name), parts = chars ? [...name] : name.split(/\s+/), join = (a: string[]) => a.join(chars ? '' : ' ');
  let best = { rows: [name], f: fit(name, w, h, most) };
  for (let n = 2; n <= Math.min(4, parts.length); n++) {
    const rows: string[] = [], per = join(parts).length / n;
    let row: string[] = [];
    parts.forEach((p, i) => { const left = parts.length - i, need = n - rows.length; if (row.length && need > 1 && (join([...row, p]).length > per * 1.12 || left < need)) { rows.push(join(row)); row = []; } row.push(p); });
    rows.push(join(row));
    const f = Math.min(...rows.map(r => fit(r, w, (h - (rows.length - 1) * 10) / rows.length, most)));
    if (f > best.f * 1.04) best = { rows, f };
  }
  return best;
}
const CREAM: Ink = { k: '#3a120e', ext: '#8e2a20', m: '#fff3cf', d: '#ffdf94', h: '#ffffff', s: '#e8b050' };

/* ---------- pieces ---------- */
/** Paper with fibre. */
export function paper(c: Ctx, x: number, y: number, w: number, h: number, a = '#fbf5e6', b = '#f3ead4', d = '#e8dcc0'): void {
  put(c, x, y, a, w, h);
  for (let j = 3; j < h - 2; j += 7) for (let i = 3 + (j % 3) * 4; i < w - 4; i += 11) {
    const r = rnd(i, j);
    if (r < 0.22) put(c, x + i, y + j, b, 3); else if (r < 0.3) { put(c, x + i, y + j, d); put(c, x + i + 1, y + j + 1, d); }
  }
}
function barcode(s: string, h: number, col = '#2a2420'): HTMLCanvasElement {
  const bars: [number, number][] = [[0, 1], [2, 1]];
  let x = 4;
  for (const ch of s) { const v = ch.charCodeAt(0); for (const [w, on] of [[1 + (v & 1), 1], [1 + ((v >> 1) & 1), 0], [1 + ((v >> 2) & 1), 1], [1 + ((v >> 3) & 1), 0]]) { if (on) bars.push([x, w]); x += w; } }
  const { cv, c } = canvas(x + 3, h + 3);
  bars.forEach(([a, w], i) => put(c, a, 0, col, w, i < 2 ? h + 3 : h));
  put(c, x, 0, col, 1, h + 3); put(c, x + 2, 0, col, 1, h + 3);
  return cv;
}
const grid = (rows: string[], pal: Pal): HTMLCanvasElement => { const { cv, c } = canvas(Math.max(...rows.map(r => r.length)), rows.length); sprite(c, rows, pal, 0, 0); return cv; };
const flip = (cv: HTMLCanvasElement, x: boolean, y: boolean): HTMLCanvasElement => { const r = canvas(cv.width, cv.height); r.c.translate(x ? cv.width : 0, y ? cv.height : 0); r.c.scale(x ? -1 : 1, y ? -1 : 1); r.c.drawImage(cv, 0, 0); return r.cv; };
const short = (str: string, font: string, w: number): string => wrap(str, 1, t => widthOf(t, font) <= w)[0] ?? '';

/* ---------- 1. the wall calendar ---------- */
/** Plaster with the shadow of what hangs on it. */
export function wall(c: Ctx, base: string, dark: string, lit: string): void {
  put(c, 0, 0, base, RW, RH);
  for (let y = 0; y < RH; y += 6) for (let x = (y % 4) * 3; x < RW; x += 13) { const r = rnd(x, y); if (r < 0.3) put(c, x, y, dark, 4); else if (r < 0.45) put(c, x, y, lit, 3); }
}
function calendar(s: Scene): Drawn {
  const p = new Page(s), { c } = p, { data, facts } = s, g = gridOf(data.period), hx = 18, hw = 504, hy = 26, hh = 274, back = '#c9d3b4';
  wall(c, back, '#bfcaa8', '#d5ddc3');
  put(c, 24, 40, 'rgba(52,66,40,.28)', 504, 900); put(c, 28, 44, 'rgba(52,66,40,.22)', 504, 900);
  for (let i = 3; i > 0; i--) { put(c, hx + i, hy + 10, '#e7dcc2', hw, 892 + i * 2); put(c, hx + i, hy + 901 + i * 2, '#b9a988', hw); }
  paper(c, hx, hy, hw, 902);
  c.drawImage(landPic({ land: facts.topLand, w: hw, h: hh - 20, k: 2, stars: data.stars[facts.topLand] ?? 0 }), hx, hy + 20);
  put(c, hx, hy + hh, '#fbf5e6', hw, 4); put(c, hx, hy + hh + 4, '#a8322a', hw, 3);
  // tin strip and nail
  put(c, hx - 4, hy - 4, '#3b4248', hw + 8, 25); put(c, hx - 3, hy - 3, '#aeb8bd', hw + 6, 23); put(c, hx - 3, hy - 3, '#e6ecee', hw + 6, 3); put(c, hx - 3, hy + 14, '#8a959b', hw + 6, 6);
  for (let x = hx + 4; x < hx + hw; x += 9) put(c, x, hy + 3, '#c6ced2', 4);
  for (const x of [hx + 40, hx + hw - 40]) { put(c, x - 3, hy + 5, '#5d676d', 6, 6); put(c, x - 2, hy + 5, '#d9e0e3', 3, 2); }
  disc(c, RW / 2, hy + 1, 8, { k: '#2a1a12', d: '#6e4a24', m: '#a87432', l: '#d9a850', h: '#f8e0a0' });
  const name = nameOf(data.period), title = letters(name, fit(name, 440, 110, 6.9), { ...CREAM, depth: 7, line: 3 }), year = letters(data.period.slice(0, 4), 4, { ...CREAM, depth: 3, line: 2 });
  c.drawImage(title, Math.round(RW / 2 - title.width / 2), hy + 40);
  c.drawImage(year, hx + hw - year.width - 14, hy + hh - year.height - 12);

  const cw = 70, ch = Math.min(118, Math.floor(510 / g.weeks)), x0 = hx + 7, y0 = hy + hh + 36, z = Math.min(1, ch / 102), deep = g.weeks * ch;
  ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach((q, i) => p.text(q, B, i ? INK : RED, x0 + i * cw + cw / 2, y0 - 21, 1, 'c'));
  for (let r = 0; r <= g.weeks; r++) put(c, x0, y0 + r * ch - 1, INK, cw * 7, r ? 1 : 2);
  for (let i = 1; i < 7; i++) for (let r = 0; r < g.weeks; r++) put(c, x0 + i * cw, y0 + r * ch + 1, '#d3c5a4', 1, ch - 3);
  for (let k = 0; k < g.weeks * 7; k++) {
    const n = k - g.first + 1, off = n < 1 || n > g.days;
    p.text(String(n < 1 ? g.prev + n : n > g.days ? n - g.days : n), B, off ? '#d2c6aa' : k % 7 ? INK : RED, x0 + (k % 7) * cw + 5, y0 + Math.floor(k / 7) * ch + 6, off ? 1 : 2);
  }
  // up to three cooks of a day lie on it, the best on top
  const days = new Map<number, RecapCook[]>();
  for (const q of facts.cooks) { const n = Number(q.day.slice(8)); days.set(n, [...(days.get(n) ?? []), q]); }
  for (const [n, all] of days) {
    const k = n - 1 + g.first, cx = x0 + (k % 7) * cw + cw / 2 + 3, cy = y0 + Math.floor(k / 7) * ch + ch * 0.62, best = facts.picks.filter(q => all.includes(q)).slice(0, 3).reverse();
    const at = best.length === 1 ? [[-1, 2, 66]] : best.length === 2 ? [[-13, 10, 48], [10, -13, 46]] : [[-15, 10, 44], [10, -21, 44], [12, 16, 44]];
    best.forEach((q, i) => p.food(q, cx + at[i][0], cy + at[i][1] * z, at[i][2] * z, (rnd(k, i) - 0.5) * 30, { edge: 2, shadow: [2, 3, 4, 0.36] }, { name: `day:${q.id}`, from: [q] }));
    if (all.length > 3) p.text(`+${all.length - 3}`, B, SOFT, x0 + (k % 7) * cw + cw - 4, y0 + Math.floor(k / 7) * ch + 8, 1, 'r');
  }
  const foot = y0 + deep + 10;
  p.text(s.by, B, INK, hx + 14, foot + 3, 2);
  p.text('Flavor Atlas', M, SOFT, hx + 14, foot + 32);
  // the corner lifts off the next month
  const X = hx + hw, Y = hy + 902, n = 64;
  for (let j = 0; j < n; j++) put(c, X - j, Y - n + j, '#efe5cd', j);
  for (let j = 0; j < n; j++) { const len = n - j; put(c, X - n, Y - n + j, j < 2 ? '#fffdf6' : '#e9dfc6', len); put(c, X - n + len - 1, Y - n + j, '#b7a682', 2); if (len < n - 5) put(c, X - n + len + 1, Y - n + j, 'rgba(60,40,20,.25)', 4); }
  put(c, X - n, Y - n, '#cbbc99', 1, n); put(c, X - n, Y - n, '#cbbc99', n);
  return p.done();
}

/* ---------- 2. the road atlas ---------- */
/** The map window; `h` grows when the index under it is short. */
const MAP = { x: 26, y: 26, w: RW - 52, h: 626 }, COLS = 6, ROWS = 7;
interface Box { x: number; y: number; w: number; h: number }
interface View { /** Output pixels for each map pixel. */ z: number; /** Map pixel at the upper left. */ sx: number; sy: number; ids: string[] }
const spot = (id: string): [number, number] => [hubOf(id).x / FS, hubOf(id).y / FS];
/** The stretch of map that holds most of these lands, as large as it can be; `h` is the height kept clear of inset boxes. */
function viewOf(ids: string[], h: number): View {
  let best: View | null = null, score = -1;
  for (const z of [3, 2, 1]) {
    const w = (MAP.w * RK) / z, tall = (h * RK) / z, mx = Math.min(w * 0.14, 70), my = Math.min(tall * 0.12, 70);
    for (const a of ids) for (const b of ids) {
      const x = spot(a)[0], y = spot(b)[1], inside = ids.filter(q => { const [u, v] = spot(q); return u >= x && u <= x + w - 2 * mx && v >= y && v <= y + tall - 2 * my; });
      const n = inside.length + 0.35 * Math.log2(z);
      if (!inside.length || n <= score) continue;
      const us = inside.map(q => spot(q)[0]), vs = inside.map(q => spot(q)[1]), mid = (l: number[]) => (Math.min(...l) + Math.max(...l)) / 2;
      score = n;
      best = { z, ids: inside, sx: Math.round(Math.min(FW - w, Math.max(0, mid(us) - w / 2))), sy: Math.round(Math.min(FH - (MAP.h * RK) / z, Math.max(0, mid(vs) - tall / 2))) };
    }
  }
  return best!;
}
const hits = (a: Box, x: number, y: number, m: number): boolean => x > a.x - m && x < a.x + a.w + m && y > a.y - m && y < a.y + a.h + m;
/** Where to break the index into two columns, and how tall that makes it with at most `most` dishes a land. */
function split(list: LandCount[], most: number): { cut: number; tall: number } {
  const high = (n: number) => 27 + 16 * (Math.min(n, most) + (n > most && most > 1 ? 1 : 0)), h = (a: LandCount[]) => a.reduce((n, l) => n + high(l.dishes.length), 0);
  let best = { cut: list.length, tall: Infinity };
  for (let i = Math.max(1, Math.ceil(list.length / 2) - 2); i <= list.length; i++) { const tall = Math.max(h(list.slice(0, i)), h(list.slice(i))); if (tall < best.tall) best = { cut: i, tall }; }
  return best;
}
function atlas(s: Scene): Drawn {
  const p = new Page(s), { c } = p, { facts, data } = s, byCooks = [...facts.lands].sort((a, b) => b.cooks - a.cooks);
  MAP.h = Math.max(626, Math.min(792, RH - 26 - 30 - 57 - 22 - split(byCooks, 9).tall));
  const { x: fx, y: fy, w: fw, h: fh } = MAP, all = [...facts.lands].sort((a, b) => b.cooks - a.cooks).map(l => l.id);
  let v = viewOf(all, fh), far = all.filter(q => !v.ids.includes(q)), boxes: Box[] = [];
  const at = (id: string): [number, number] => { const [x, y] = spot(id); return [fx + ((x - v.sx) * v.z) / RK, fy + ((y - v.sy) * v.z) / RK]; };
  if (far.length === 1) {
    // one far land goes in a corner no pin is in
    const corner = [[1, 1], [0, 1], [1, 0], [0, 0]].map(([r, b]): Box => ({ x: r ? fx + fw - 196 : fx + 6, y: b ? fy + fh - 178 : fy + 6, w: 190, h: 172 })).find(q => v.ids.every(id => !hits(q, ...at(id), 26)));
    if (corner) boxes = [corner];
  }
  if (far.length && !boxes.length) {
    v = viewOf(all, fh - 176);
    far = all.filter(q => !v.ids.includes(q));
    const n = Math.min(3, far.length), w = n === 1 ? 236 : Math.floor((fw - 6 * (n + 1)) / n);
    boxes = Array.from({ length: n }, (_, i) => ({ x: fx + fw - (n - i) * (w + 6), y: fy + fh - 172, w, h: 166 }));
  }
  const cooksOf = (land: string) => facts.cooks.filter(q => data.dishes[q.dish].land === land);

  paper(c, 0, 0, RW, RH, '#f6efdc', '#ede3c8', '#e0d3b2');
  c.drawImage(LF.cv, v.sx, v.sy, (fw * RK) / v.z, (fh * RK) / v.z, fx, fy, fw, fh);
  const gx = fw / COLS, gy = fh / ROWS, line = 'rgba(255,255,255,.34)';
  for (let i = 1; i < COLS; i++) for (let y = fy; y < fy + fh; y += 6) put(c, Math.round(fx + i * gx), y, line, 1, 3);
  for (let i = 1; i < ROWS; i++) for (let x = fx; x < fx + fw; x += 6) put(c, x, Math.round(fy + i * gy), line, 3);
  frame(c, fx - 18, fy - 18, fw + 36, fh + 36, [INK]);
  frame(c, fx - 3, fy - 3, fw + 6, fh + 6, [INK, '#fbf5e6', INK]);
  for (let i = 0; i < COLS; i++) for (const y of [fy - 15, fy + fh + 6]) { p.text('ABCDEF'[i], S, INK, fx + (i + 0.5) * gx, y, 1, 'c'); if (i) put(c, Math.round(fx + i * gx), y - 2, INK, 1, 14); }
  for (let i = 0; i < ROWS; i++) for (const x of [fx - 10, fx + fw + 10]) { p.text(String(i + 1), S, INK, x, Math.round(fy + (i + 0.5) * gy) - 5, 1, 'c'); if (i) put(c, x - 7, Math.round(fy + i * gy), INK, 14); }

  c.save();
  c.beginPath();
  c.rect(fx, fy, fw, fh);
  c.clip();
  // the road runs through the lands in the order they were first cooked
  const stops = facts.lands.map(l => l.id).filter(id => v.ids.includes(id)).map(at), road: [number, number][] = stops.slice(0, 1);
  for (let i = 1; i < stops.length; i++) {
    const [a, b] = stops[i - 1], [e, f] = stops[i], bow = (i % 2 ? 1 : -1) * 0.14, mx = (a + e) / 2 - (f - b) * bow, my = (b + f) / 2 + (e - a) * bow;
    for (let t = 1; t <= 14; t++) { const u = t / 14; road.push([(1 - u) ** 2 * a + 2 * u * (1 - u) * mx + u * u * e, (1 - u) ** 2 * b + 2 * u * (1 - u) * my + u * u * f]); }
  }
  const along = (f: (x: number, y: number, t: number) => void) => { let t = 0; for (let i = 1; i < road.length; i++) { const [a, b] = road[i - 1], [e, g] = road[i], n = Math.max(1, Math.ceil(Math.hypot(e - a, g - b))); for (let q = 0; q < n; q++) f(Math.round(a + ((e - a) * q) / n), Math.round(b + ((g - b) * q) / n), t++); } };
  along((x, y) => put(c, x - 3, y - 3, '#5a1f14', 7, 7));
  along((x, y) => put(c, x - 2, y - 2, '#fff3cf', 5, 5));
  along((x, y, t) => { if (t % 9 < 5) put(c, x - 1, y - 1, '#d1392c', 3, 3); });

  // a plate for each land, and more of them while there is room
  const main = v.ids.map(id => ({ land: id, cook: facts.picks.find(q => data.dishes[q.dish].land === id)! })), taken = new Set(main.map(m => m.cook.dish));
  for (const q of facts.picks) if (main.length < 6 && v.ids.includes(data.dishes[q.dish].land) && !taken.has(q.dish)) { taken.add(q.dish); main.push({ land: data.dishes[q.dish].land, cook: q }); }
  const pins = v.ids.map(at), room = main.length > 7 ? 0.82 : 1, laid: { x: number; y: number; r: number }[] = [];
  const plates = main.slice(0, 9).map((m, i) => {
    const size = Math.max(76, 152 - i * 13) * room, r = size / 2, [hx, hy] = at(m.land);
    let best = { x: hx, y: hy }, low = Infinity;
    for (let y = fy + r + 6; y <= fy + fh - r - 6; y += 12) for (let x = fx + r + 6; x <= fx + fw - r - 6; x += 12) {
      let cost = Math.abs(Math.hypot(x - hx, y - hy) - r - 34) * 0.6;
      for (const q of laid) cost += Math.max(0, q.r + r + 8 - Math.hypot(x - q.x, y - q.y)) * 9;
      for (const [u, w] of pins) cost += Math.max(0, r + 12 - Math.hypot(x - u, y - w)) * 7;
      for (const b of boxes) if (hits(b, x, y, r)) cost += 60 + 9 * Math.max(0, r - Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h)));
      if (cost < low) { low = cost; best = { x, y }; }
    }
    laid.push({ ...best, r });
    return { ...m, ...best, size, hx, hy, slot: `atlas:${m.land}:${i}` };
  });
  for (const q of plates) {
    const n = Math.ceil(Math.hypot(q.x - q.hx, q.y - q.hy));
    for (const [dy, col] of [[2, 'rgba(20,20,40,.3)'], [0, '#fff8e6']] as const) for (let t = 0; t <= n; t++) { const u = t / Math.max(1, n); put(c, Math.round(q.hx + (q.x - q.hx) * u), Math.round(q.hy + (q.y - q.hy) * u + Math.sin(u * Math.PI) * 7) + dy, col, 2, 2); }
  }
  plates.forEach((q, i) => { const from = cooksOf(q.land); p.food(p.chosen(q.slot, q.cook, from), q.x, q.y, q.size, (rnd(i, 7) - 0.5) * 22, { shadow: [3, 6, 7, 0.45] }, { name: q.slot, from }); });
  const pin = (x: number, y: number) => { const none = 'rgba(0,0,0,0)', shade = 'rgba(20,20,40,.35)'; disc(c, Math.round(x) + 1, Math.round(y) + 3, 6, { k: shade, d: none, m: none, l: none, h: none }); disc(c, Math.round(x), Math.round(y), 6, { k: '#4a1410', d: '#a8281e', m: '#d9402f', l: '#f0705a', h: '#ffc9b8' }); };
  for (const [x, y] of pins) pin(x, y);
  c.restore();

  // far lands in boxes of their own
  const ref = new Map<string, string>(), cell = (x: number, y: number) => 'ABCDEF'[Math.min(COLS - 1, Math.max(0, Math.floor((x - fx) / gx)))] + (Math.min(ROWS - 1, Math.max(0, Math.floor((y - fy) / gy))) + 1);
  v.ids.forEach(id => ref.set(id, cell(...at(id))));
  boxes.forEach((b, i) => {
    const id = far[i], [u, w] = spot(id), z = 2, own = facts.picks.find(q => data.dishes[q.dish].land === id)!, from = cooksOf(id), slot = `atlas:${id}:far`, sw = ((b.w - 8) * RK) / z, sh = ((b.h - 8) * RK) / z;
    const sx = Math.min(FW - sw, Math.max(0, Math.round(u - sw * 0.3))), sy = Math.min(FH - sh, Math.max(0, Math.round(w - sh * 0.4)));
    put(c, b.x + 3, b.y + 4, 'rgba(20,20,40,.35)', b.w, b.h);
    c.drawImage(LF.cv, sx, sy, sw, sh, b.x + 4, b.y + 4, b.w - 8, b.h - 8);
    frame(c, b.x, b.y, b.w, b.h, [INK, '#fbf5e6', '#fbf5e6', INK]);
    const hx = b.x + 4 + ((u - sx) * z) / RK, hy = b.y + 4 + ((w - sy) * z) / RK, size = Math.min(100, b.w * 0.6);
    p.food(p.chosen(slot, own, from), b.x + b.w - size / 2 - 9, b.y + b.h - size / 2 - 10, size, 8, { shadow: [3, 6, 7, 0.45] }, { name: slot, from });
    pin(hx, hy);
    ref.set(id, cell(b.x + b.w / 2, b.y + b.h / 2));
  });
  for (const x of [Math.round(RW / 3), Math.round((RW * 2) / 3)]) { put(c, x, 0, 'rgba(255,255,255,.3)', 1, RH); put(c, x + 1, 0, 'rgba(40,30,20,.16)', 2, RH); put(c, x + 3, 0, 'rgba(40,30,20,.06)', 5, RH); }

  // the title and the index
  const y = fy + fh + 30, L = fx - 14, R = fx + fw + 14;
  c.drawImage(letters(nameOf(data.period), 4, flat('#c33425')), L, y);
  p.text(isYear(data.period) ? s.by : `${s.by}, ${data.period.slice(0, 4)}`, B, INK, R, y + 4, 1, 'r');
  p.text('Flavor Atlas', M, SOFT, R, y + 22, 1, 'r');
  put(c, L, y + 46, INK, fw + 28, 2);
  const deep = RH - (y + 57) - 8, wide = 252;
  let most = 9, shown = byCooks;
  while (most > 1 && split(shown, most).tall > deep) most--;
  while (shown.length > 1 && split(shown, most).tall > deep - (shown.length < byCooks.length ? 16 : 0)) shown = shown.slice(0, -1);
  const { cut } = split(shown, most);
  [shown.slice(0, cut), shown.slice(cut)].forEach((column, i) => {
    let yy = y + 57;
    const x = L + i * 264;
    for (const g of column) {
      c.drawImage(flagPole(g.id, true, 0, false), x, yy - 3);
      p.text(short(landName(g.id), B, wide - 74), B, INK, x + 34, yy + 2);
      p.text(ref.get(g.id) ?? '', B, '#d1392c', x + wide, yy + 2, 1, 'r');
      yy += 21;
      const over = g.dishes.length > most;
      for (const q of g.dishes.slice(0, most)) { const n = q.cooks > 1 ? ` x${q.cooks}` : ''; p.text(short(data.dishes[q.id].name, M, wide - 40 - widthOf(n, M)) + n, M, '#5a4a3e', x + 34, yy); yy += 16; }
      if (over && most > 1) { p.text(`and ${g.dishes.length - most} more`, M, SOFT, x + 34, yy); yy += 16; }
      yy += 6;
    }
    if (i && shown.length < byCooks.length) p.text(`and ${byCooks.length - shown.length} more ${byCooks.length - shown.length === 1 ? 'land' : 'lands'}`, M, SOFT, x + 34, yy);
  });
  return p.done();
}

/* ---------- 3. the packet ---------- */
interface Wrap { top: string; ground: string; band: string }
/** Printing colours from a land's flag: a deep one behind the lettering, a light ground, and a band for the name. */
function wrapOf(land: string): Wrap {
  const cols = flagColors(land, 4).filter(q => vivid(q) > 60), dark = [...cols].sort((a, b) => light(a) - light(b)), deep = (q: string, to: number) => { let t = 0; while (light(mix(q, '#140c10', t)) > to && t < 0.9) t += 0.05; return mix(q, '#140c10', t); };
  const top = deep(dark[0] ?? '#8e2a20', 0.27), pale = cols.find(q => light(q) > 0.6), other = dark.find(q => q !== dark[0] && q !== pale);
  return { top, ground: pale ? mix(pale, '#e8a820', 0.25) : '#eed6a0', band: other ? deep(other, 0.4) : vivid(dark[0] ?? '#8e2a20') && rgb(dark[0] ?? '#8e2a20')[0] > 120 ? '#24405e' : '#b8322a' };
}
const PW = 452, PH = 806, PX = 44, PY = 60;
function packet(s: Scene): Drawn {
  const { facts, data } = s, d = data.dishes[facts.topDish], cooks = facts.cooks.filter(q => q.dish === d.id), w = wrapOf(d.land), x = PX, y = PY;
  // two layouts in turn: the lettering over the food, or under it
  const low = isYear(data.period) || Number(data.period.slice(5)) % 2 === 1, p = new Page(s), { c } = p, brown = '#4a2c0c';
  put(c, x, y, w.ground, PW, PH);
  const weave = mix(w.ground, '#8a4a10', 0.14);
  for (let j = 0; j < PH; j += 8) for (let i = (j % 16) / 2; i < PW; i += 16) { put(c, x + i, y + j, weave, 5); put(c, x + i + 2, y + j - 2, weave, 1, 5); }
  const a = low ? 330 : 60, b = low ? 640 : 400, thread = mix(w.top, '#ffffff', 0.09);
  put(c, x, y + a, w.top, PW, b - a);
  for (let j = a; j < b; j += 10) for (let i = ((j / 10) % 2) * 8; i < PW; i += 16) { put(c, x + i, y + j + 4, thread, Math.min(8, PW - i)); put(c, x + i + 2, y + j + 2, thread, 4); put(c, x + i + 2, y + j + 6, thread, 4); }
  if (!low) { put(c, x, y + 56, '#fff3cf', PW, 4); put(c, x, y + 52, w.top, PW, 2); }
  for (let i = 0; i < PW; i++) {
    const h = Math.round(18 * Math.sin((i / PW) * Math.PI));
    if (low) { put(c, x + i, y + 326 + h, w.top, 1, 2); put(c, x + i, y + 328 - 2, w.ground, 1, h); put(c, x + i, y + 330 + h, '#fff3cf', 1, 6); }
    else { put(c, x + i, y + 398 - h, '#fff3cf', 1, 6); put(c, x + i, y + 404 - h, w.ground, 1, h + 4); put(c, x + i, y + 408 - h, w.top, 1, 2); }
  }
  // the native name, in the largest letters its box holds
  const own = d.native && d.native !== d.name ? d.native : d.name, area = low ? { x: x + 104, y: y + 378, w: 322, h: 236 } : { x: x + 104, y: y + 78, w: 322, h: 214 }, set = lines(own, area.w - 16, area.h - 16, 9), rows = set.rows.map(r => letters(r, set.f, { k: mix(w.top, '#000000', 0.55), ext: w.band, m: '#fff6da', d: '#ffe29a', h: '#ffffff', s: '#e9ae4a', depth: 7, line: 4 }));
  const step = Math.max(...rows.map(r => r.height)) + 2;
  rows.forEach((r, i) => c.drawImage(r, Math.round(area.x + (area.w - r.width) / 2), Math.round(area.y + (area.h - rows.length * step) / 2 + i * step)));
  c.drawImage(bigger(flagPole(d.land, true, 0, false), 2), x + 26, area.y + 6);
  const one = (on: boolean) => { const q = canvas(9, 9); star(q.c, 0, 0, on); return bigger(q.cv, 2); };
  for (let i = 0; i < 5; i++) c.drawImage(one(i < (data.stars[d.land] ?? 0)), x + 36, area.y + 76 + i * 27);

  const cy = low ? y + 196 : y + 502;
  c.save();
  c.beginPath();
  c.rect(x, y, PW, PH);
  c.clip();
  p.food(p.chosen('packet', bestOf(cooks), cooks), x + PW / 2, cy, low ? 300 : 392, 0, { edge: 0, shadow: [0, 12, 14, 0.5] }, { name: 'packet', from: cooks });
  c.restore();
  // the band with its name
  const by = y + 636, rim = mix(w.band, '#000000', 0.4), lit = mix(w.band, '#ffffff', 0.25);
  for (let i = 0; i < PW; i++) { const h = Math.round(8 * Math.sin((i / PW) * Math.PI)); put(c, x + i, by - h, rim, 1, 64); put(c, x + i, by - h, w.band, 1, 58); put(c, x + i, by - h, lit, 1, 2); put(c, x + i, by - h + 4, '#fff3cf'); put(c, x + i, by - h + 52, '#fff3cf'); }
  const name = letters(d.name, fit(d.name, PW - 40, 26, 2), { k: mix(w.band, '#000000', 0.55), ext: mix(w.band, '#000000', 0.55), m: '#fff6da', d: '#ffe9b0', h: '#ffffff', s: '#f2c868', depth: 2, line: 1 });
  c.drawImage(name, Math.round(x + PW / 2 - name.width / 2), by + Math.round(20 - name.height / 2));

  // the printed panel: what is in it and when it was cooked
  const at = y + 706, days = [...new Set(cooks.map(q => q.day))], code = days[days.length - 1].replace(/-/g, ''), bar = barcode(code, 30), bx = x + PW - 24 - bar.width;
  if (d.flavors.length) { p.text('Ingredients', B, brown, x + 20, at); wrap(d.flavors.map((q, i) => (i ? ingName(q).toLowerCase() : ingName(q))).join(', '), 3, t => widthOf(t, M) <= 172).forEach((q, i) => p.text(q, M, brown, x + 20, at + 17 + i * 15)); }
  p.text('Cooked', B, brown, x + 206, at);
  const said = days.length <= 3 ? days.map(shortDate) : days.length <= 6 ? [0, 2, 4].flatMap(i => (days[i] ? days.slice(i, i + 2).map(shortDate).join(', ') : [])) : [`${shortDate(days[0])} to`, shortDate(days[days.length - 1])];
  said.forEach((q, i) => p.text(q, M, brown, x + 206, at + 17 + i * 15));
  put(c, bx - 8, at - 3, '#fffdf6', bar.width + 16, 52);
  c.drawImage(bar, bx, at + 2);
  p.text(code, T, '#2a2420', bx + bar.width / 2, at + 36, 1, 'c');
  // a round seal with the count; a dish cooked once carries the date instead
  const sx = x + 376, sy = low ? y + 296 : y + 420, once = cooks.length < 2;
  for (let j = -55; j < 55; j++) for (let i = -55; i < 55; i++) {
    const r = Math.hypot(i + 0.5, j + 0.5), edge = 50 + (Math.floor(((Math.atan2(j + 0.5, i + 0.5) + Math.PI) / (2 * Math.PI)) * 36) % 2 ? 0 : 4);
    if (r <= edge) put(c, sx + i, sy + j, r > edge - 3 ? rim : r > 44 ? '#fff3cf' : r > 42 ? rim : w.band);
  }
  const big = once ? nameOf(data.period).slice(0, 3).toUpperCase() : `x${cooks.length}`, num = letters(big, fit(big, 66, 30, 3.4), { k: mix(w.band, '#000000', 0.55), ext: mix(w.band, '#000000', 0.55), m: '#fff6da', d: '#ffe29a', h: '#ffffff', s: '#e9ae4a', depth: 2, line: 2 });
  c.drawImage(num, Math.round(sx - num.width / 2), sy - 36);
  (once ? [data.period.slice(0, 4)] : ['Most', 'cooked']).forEach((q, i) => p.text(q, B, '#fff3cf', sx + 1, sy + (once ? 14 : 10) + i * 14, 1, 'c'));
  // sealed ends with a cut edge, and light on the wrap
  const end = mix(w.ground, '#a05a00', 0.3);
  for (const top of [true, false]) {
    const yy = top ? y : y + PH - 34;
    put(c, x, yy, end, PW, 34);
    for (let i = 0; i < PW; i += 6) { put(c, x + i, yy, mix(w.ground, '#ffffff', 0.3), 2, 34); put(c, x + i + 4, yy, mix(w.ground, '#6a3400', 0.5), 1, 34); }
    put(c, x, top ? yy + 33 : yy, mix(w.ground, '#4a2400', 0.65), PW);
  }
  for (const [t, yy] of [['Flavor Atlas', y + 7], [s.by, y + PH - 28]] as const) { const q = widthOf(t, B) + 20; put(c, Math.round(x + PW / 2 - q / 2), yy, w.ground, q, 20); p.text(t, B, brown, x + PW / 2, yy + 4, 1, 'c'); }
  for (let j = 34; j < PH - 34; j++) { const q = Math.round(Math.sin(j / 37) * 3 + Math.sin(j / 13) * 1.5); put(c, x + 9 + q, y + j, 'rgba(255,255,255,.3)', 5); put(c, x + 16 + q, y + j, 'rgba(255,255,255,.16)', 2); put(c, x + PW - 14 + q, y + j, 'rgba(60,20,0,.16)', 14 - q); put(c, x + PW - 20 + q, y + j, 'rgba(255,255,255,.18)', 2); }
  for (const [u, l, top] of [[60, 40, 1], [150, 24, 1], [300, 46, 1], [390, 28, 1], [90, 30, 0], [240, 22, 0], [360, 36, 0]]) for (let j = 0; j < l; j++) { const Y = top ? y + 34 + j : y + PH - 34 - j, X = x + u + Math.round(j * 0.3); put(c, X, Y, 'rgba(255,255,255,.35)', j < l / 2 ? 2 : 1); put(c, X + 2, Y, 'rgba(60,20,0,.2)', 2); }
  for (let i = 0; i < PW; i += 8) for (let j = 0; j < 4; j++) { c.clearRect(x + i + j, y + j, 8 - 2 * j, 1); c.clearRect(x + i + j, y + PH - 1 - j, 8 - 2 * j, 1); }

  // the same packet, faced along the shelves behind
  const face = canvas(PW * RK, PH * RK), o = new Page(s), q = o.c;
  face.c.drawImage(p.cv, -x * RK, -y * RK);
  put(q, 0, 0, '#2c2a3a', RW, RH);
  q.imageSmoothingEnabled = true;
  q.imageSmoothingQuality = 'high';
  const sw = 214, sh = (sw * PH) / PW;
  for (let r = 0; r < 3; r++) for (let i = -1; i < 4; i++) q.drawImage(face.cv, i * 220 - 60, r * 432 - 96, sw, sh);
  q.imageSmoothingEnabled = false;
  put(q, 0, 0, 'rgba(26,18,40,.6)', RW, RH);
  for (const yy of [288, 720]) {
    put(q, 0, yy, '#54424c', RW, 6); put(q, 0, yy + 6, '#3a2c38', RW, 26); put(q, 0, yy + 32, 'rgba(10,6,20,.6)', RW, 12);
    for (let i = 20; i < RW; i += 110) { put(q, i, yy + 9, '#8f8494', 74, 19); o.text(nameOf(data.period), S, '#2c2430', i + 37, yy + 14, 1, 'c'); }
  }
  q.save();
  q.shadowColor = 'rgba(10,4,20,.75)'; q.shadowBlur = 60; q.shadowOffsetY = 34;
  q.drawImage(face.cv, x, y + 12, PW, PH);
  q.restore();
  o.spots.push(...p.spots.map(z => ({ ...z, y: z.y + 12 })));
  return o.done();
}

/* ---------- 4. the receipt ---------- */
function tiles(c: Ctx): void {
  const L = 40, G = '#d8d3bd', D0 = '#1f5f57';
  put(c, 0, 0, G, RW, RH);
  for (let r = 0; r * L < RH; r++) for (let i = 0; i * L < RW; i++) {
    const x = i * L, y = r * L, t = Math.floor(rnd(i, r) * 5), F = ['#2f7f74', '#358a7c', '#2a7469', '#3b9284', '#2f7f74'][t], H = ['#58aa9c', '#66b8a8', '#4c9c8f', '#74c4b2', '#58aa9c'][t], q = 6 + Math.floor(rnd(r, i) * 12);
    put(c, x + 1, y + 1, D0, L - 2, L - 2); put(c, x + 1, y + 1, F, L - 4, L - 4); put(c, x + 2, y + 2, H, L - 8); put(c, x + 2, y + 2, H, 1, L - 8);
    put(c, x + q, y + 7, H, 9, 2); put(c, x + q + 11, y + 7, H, 2, 2); put(c, x + 6, y + L - 9, D0, 12 + (q % 7));
    for (const [a, b] of [[1, 1], [L - 2, 1], [1, L - 2], [L - 2, L - 2]]) put(c, x + a, y + b, G);
  }
}
function receipt(s: Scene): Drawn {
  const p = new Page(s), { c } = p, { facts, data } = s, items = facts.pantry.slice(0, 16);
  tiles(c);
  // strips from a photo booth under the paper
  const some = facts.picks.filter((q, i, all) => s.shots.has(q.id) || all.findIndex(z => z.dish === q.dish) === i), strip = (x: number, y: number, w: number, rot: number, cooks: RecapCook[], from: number) => {
    if (!cooks.length) return;
    const h = (w - 12) * 0.8, turn = (rot * Math.PI) / 180;
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.save();
    c.shadowColor = 'rgba(10,30,30,.5)'; c.shadowBlur = 32; c.shadowOffsetX = 12; c.shadowOffsetY = 20; c.fillStyle = '#fbf8ef';
    c.fillRect(0, 0, w, cooks.length * (h + 7) + 34);
    c.restore();
    cooks.forEach((own, i) => {
      const slot = `strip:${from + i}`, q = p.chosen(slot, own, facts.cooks), shot = s.shots.get(q.id), bw = w - 14, ty = 7 + i * (h + 7);
      if (shot) { const r = Math.max(bw / shot.w, h / shot.h) * 1.08; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(shot.img, (shot.w - bw / r) / 2, (shot.h - h / r) / 2, bw / r, h / r, 7, ty, bw, h); c.imageSmoothingEnabled = false; }
      else { const col = mix(flagColors(data.dishes[q.dish].land)[0], '#f3e2c0', 0.35); put(c, 7, ty, col, bw, h); c.drawImage(bigger(s.sprite(q.dish), 4), Math.round(7 + bw / 2 - 48), Math.round(ty + h / 2 - 48)); }
      const mx = 7 + bw / 2, my = ty + h / 2, X = x + mx * Math.cos(turn) - my * Math.sin(turn), Y = y + mx * Math.sin(turn) + my * Math.cos(turn);
      p.spots.push({ slot, cook: q.id, from: facts.cooks.map(z => z.id), x: X - bw / 2, y: Y - h / 2, w: bw, h });
    });
    c.restore();
  };
  strip(388, 36, 150, 4, some.slice(0, 4), 0);
  strip(-14, 470, 140, -5, some.slice(4, 7), 4);
  const w = 330, h = 410 + items.length * 30, x = 88, y = Math.max(26, Math.round((RH - h) / 2)), I = '#34303a', X = x + 22, R = x + w - 22, mid = x + w / 2, white = '#fdfbf4';
  const edge = (yy: number, top: boolean, col: string, dx: number) => { for (let i = 0; i < w; i++) { const t = Math.abs((i % 10) - 5); put(c, x + i + dx, top ? yy + 5 - t : yy, col, 1, top ? t + 1 : 6 - t); } };
  put(c, x + 5, y + 12, 'rgba(8,36,34,.4)', w, h - 12); edge(y + h, false, 'rgba(8,36,34,.4)', 5);
  paper(c, x, y + 6, w, h - 6, white, '#f4f0e4', '#ece6d6'); edge(y, true, white, 0); edge(y + h, false, white, 0);
  for (const f of [0.31, 0.66]) { const j = Math.round(h * f); put(c, x, y + j, '#e2dccb', w); put(c, x, y + j + 1, '#fffffb', w, 2); for (let k = 0; k < 10; k++) put(c, x, y + j - 1 - k, `rgba(90,80,60,${0.055 - k * 0.005})`, w); }
  put(c, x + w - 6, y + 6, 'rgba(90,80,60,.07)', 6, h - 6); put(c, x, y + 6, 'rgba(255,255,255,.7)', 3, h - 6);
  let v = y + 24;
  c.drawImage(bigger(s.sprite(facts.topDish), 2), Math.round(mid - 24), v - 6);
  v += 48;
  const shop = letters('Flavor Atlas', 2, flat(I));
  c.drawImage(shop, Math.round(mid - shop.width / 2), v);
  v += 32;
  p.text(fullNameOf(data.period), M, I, mid, v, 1, 'c');
  p.text(`${s.chef}, ${s.rank}`, M, I, mid, v + 17, 1, 'c');
  v += 42;
  const dash = () => { for (let i = X; i < R; i += 6) put(c, i, v, I, 4); v += 11; };
  dash();
  p.text('Pantry', B, I, X + 32, v); p.text('Cooks', B, I, R, v, 1, 'r');
  v += 20;
  dash();
  for (const q of items) {
    const name = short(ingName(q.id), M, R - X - 80), pic = ingPic(q.id);
    c.drawImage(pic, X + 9 - Math.round(pic.width / 2), v + 5 - Math.round(pic.height / 2));
    p.text(name, M, I, X + 32, v);
    for (let k = X + 32 + widthOf(name, M) + 6; k < R - 24; k += 5) put(c, k, v + 8, '#b8b2a8');
    p.text(String(q.cooks), B, I, R, v, 1, 'r');
    v += 30;
  }
  v += 1;
  dash();
  for (const [a, b] of [['Cooks', facts.cooks.length], ['Dishes', facts.dishes], ['Lands', facts.lands.length], ['New stars', facts.newStars]] as const) { p.text(a, B, I, X, v); p.text(String(b), B, I, R, v, 1, 'r'); v += 18; }
  v += 3;
  dash();
  v += 6;
  const bar = bigger(barcode(`${data.period.replace('-', '')}${String(facts.cooks.length).padStart(4, '0')}`, 30, I), 2);
  c.drawImage(bar, Math.round(mid - bar.width / 2), v);
  p.text(s.by, B, I, mid, v + 74, 1, 'c');
  return p.done();
}

/* ---------- 5. the table ---------- */
const LEMON = ['.......kk.......', '......kggk......', '....kkkggkkk....', '...kYYyyyyyyk...', '..kYYYyyyyyyyk..', '.kYYyyyyyyyyyok.', '.kYYyyyyyyyyyok.', 'kYYyyyyyyyyyyook', 'kYyyyyyyyyyyyook', 'kYyyyyyyyyyyyook', '.kyyyyyyyyyyook.', '.kyyyyyyyyyoook.', '..kyyyyyyyoook..', '...kkyyyoookk...', '.....kkook......', '.......kk.......'];
const LEAF = ['..........kkkk', '.......kkkgGGk', '.....kkgggGggk', '....kggggGgddk', '...kgggGGgddk.', '..kgggGgddddk.', '..kggGgddddk..', '.kggGgdddkk...', '.kgGgddkk.....', 'kkGkkkk.......', 'kk............'];
const CHERRY = ['..........kkk.', '.......kkkggGk', '......kgkGGgk.', '.....kg.kgkkk.', '....kg...kg...', '...kg.....kg..', '.kkgkk...kkgkk', 'krrrrrk.krrrrr', 'krWrrdk.krWrrd', 'krrrrdk.krrrrd', 'krrrddk.krrrdd', '.kdddk...kddd.', '..kkk.....kkk.'];
const CHILLI = ['.gg...........', 'kggkk.........', '.kggrrkk......', '..krWrrrkk....', '..krWrrrrrk...', '...krWrrrrrk..', '....krrrrrrdk.', '.....kkrrrrdk.', '.......kkrrddk', '.........kkddk', '...........kdk', '............kk'];
const G0: Pal = { k: '#17503a', g: '#3f9a54', G: '#9ad67a', d: '#2a7446' };
type Cloth = (c: Ctx, pal: [string, string, string]) => void;
/** A cloth's print, laid in rows that are half a step apart. */
const scatter = (dx: number, dy: number, f: (x: number, y: number, odd: boolean) => void) => { for (let r = -1; r * dy < RH + dy; r++) for (let i = -1; i * dx < RW + dx; i++) f(i * dx + (r & 1 ? dx / 2 : 0), r * dy, ((i + r) & 1) === 1); };
const lemons: Cloth = (c, [base, dot, flower]) => {
  const fruit = grid(LEMON, { k: '#7a4a12', y: '#ffd23c', Y: '#fff0a0', o: '#eaa21c', g: '#3f8a4a' }), leaf = grid(LEAF, G0);
  put(c, 0, 0, base, RW, RH);
  for (let y = 0; y < RH; y += 12) for (let x = ((y / 12) % 2) * 6; x < RW; x += 12) put(c, x, y, dot, 2, 2);
  scatter(84, 78, (x, y, f) => {
    c.drawImage(bigger(flip(leaf, !f, false), 2), x + (f ? 26 : -20), y - 10); c.drawImage(bigger(flip(leaf, f, true), 2), x + (f ? -16 : 24), y + 20); c.drawImage(bigger(f ? fruit : flip(fruit, true, false), 2), x, y);
    for (const [a, b] of [[0, -4], [4, 0], [0, 4], [-4, 0]]) put(c, x + 48 + a, y + 42 + b, flower, 5, 5);
    put(c, x + 49, y + 43, '#ffd23c', 3, 3);
  });
};
/** Gingham: two sets of stripes that darken where they cross. */
const gingham: Cloth = (c, [base, mid, dark]) => {
  const n = 30, pic = grid(CHERRY, { ...G0, k: '#4a1018', r: '#d4283a', d: '#9e1a2c', W: '#ffc0b8' });
  put(c, 0, 0, base, RW, RH);
  for (let y = 0; y < RH; y += n) for (let x = 0; x < RW; x += n) { const a = (x / n) & 1, b = (y / n) & 1; if (a && b) put(c, x, y, dark, n, n); else if (a || b) { put(c, x, y, mid, n, n); for (let q = 0; q < n; q += 4) if (a) put(c, x, y + q, mix(mid, base, 0.35), n); else put(c, x + q, y, mix(mid, base, 0.35), 1, n); } }
  scatter(120, 120, (x, y, f) => c.drawImage(bigger(flip(pic, f, false), 2), x + 1, y + 2));
};
/** Painted tiles: a star of petals in a ring, with quarter rings where four meet. */
const painted: Cloth = (c, [base, line, spot]) => {
  const n = 72, t = canvas(n, n), q = t.c, h = n / 2;
  put(q, 0, 0, base, n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const a = x + 0.5 - h, b = y + 0.5 - h, r = Math.hypot(a, b), e = Math.hypot(h - Math.abs(a), h - Math.abs(b)), petal = Math.min(Math.abs(a), Math.abs(b)) < 5.5 * Math.sin(Math.min(Math.PI, (r / 25) * Math.PI)) + 0.5 && r < 25;
    if (petal) put(q, x, y, Math.min(Math.abs(a), Math.abs(b)) < 1 && r > 8 ? base : line); else if (r > 27 && r < 30) put(q, x, y, spot);
    if (e < 6) put(q, x, y, spot); else if (e > 9 && e < 13) put(q, x, y, line);
  }
  put(q, h - 3, h - 3, spot, 6, 6);
  put(q, 0, 0, mix(base, '#000000', 0.16), n); put(q, 0, 0, mix(base, '#000000', 0.16), 1, n); put(q, 1, 1, mix(base, '#ffffff', 0.6), n - 1); put(q, 1, 1, mix(base, '#ffffff', 0.6), 1, n - 1);
  for (let y = 0; y < RH; y += n) for (let x = -18; x < RW; x += n) c.drawImage(t.cv, x, y);
};
/** Woven stripes with chillies. */
const stripes: Cloth = (c, [base, band, thin]) => {
  const pic = grid(CHILLI, { k: '#5a1010', r: '#e03a28', d: '#a82018', W: '#ffb0a0', g: '#3f8a4a' });
  put(c, 0, 0, base, RW, RH);
  for (let x = -20; x < RW; x += 108) { put(c, x, 0, band, 40, RH); put(c, x + 46, 0, thin, 3, RH); put(c, x - 9, 0, thin, 3, RH); for (let y = 0; y < RH; y += 4) put(c, x, y, mix(band, base, 0.14), 40); }
  scatter(108, 84, (x, y, f) => c.drawImage(bigger(flip(pic, f, false), 2), x + 60 - (f ? 0 : 2), y + 12));
};
/** A cloth for each month: four prints, in three sets of colours. */
const CLOTHS: [Cloth, [string, string, string]][] = [
  [painted, ['#f4efe0', '#2f5fa8', '#e2a03a']], [gingham, ['#fbf3e6', '#e88a86', '#c93a40']], [stripes, ['#f6ecd2', '#5f9a68', '#e2a03a']], [lemons, ['#6fa889', '#7fb698', '#ffffff']],
  [painted, ['#f6f0dc', '#2f8a72', '#e0603c']], [gingham, ['#fbf6e6', '#8cc4a0', '#4a9a70']], [stripes, ['#fbf3dc', '#3f8fc0', '#e2603c']], [lemons, ['#e8785a', '#f08c6e', '#fff6e0']],
  [painted, ['#f6ead0', '#a8402c', '#3a7a86']], [gingham, ['#fbf1dc', '#f0b46a', '#d9822c']], [stripes, ['#f2e4c8', '#8a4a5a', '#d99a3a']], [lemons, ['#2d62b8', '#3b72c9', '#ffffff']],
];
type Place = [x: number, y: number, size: number, rot: number, /** Lies over the lettering. */ over: 0 | 1];
const PLACES_AT: Place[][] = [
  [[270, 640, 430, 0, 1]],
  [[270, 175, 330, -8, 0], [270, 730, 390, 6, 1]],
  [[270, 180, 340, -8, 0], [140, 720, 300, 8, 1], [405, 780, 300, -6, 1]],
  [[140, 170, 290, -8, 0], [405, 190, 280, 10, 0], [140, 740, 300, 6, 1], [405, 790, 290, -8, 1]],
  [[140, 170, 290, -8, 0], [405, 180, 280, 10, 0], [270, 640, 280, 0, 1], [120, 850, 250, 8, 1], [420, 855, 260, -8, 1]],
  [[130, 150, 280, -8, 0], [400, 130, 270, 10, 0], [480, 350, 200, 20, 0], [140, 650, 270, 0, 1], [410, 670, 270, -8, 1], [270, 865, 250, 8, 1]],
  [[130, 150, 280, -8, 0], [400, 130, 270, 10, 0], [480, 350, 200, 20, 0], [50, 360, 190, 0, 0], [140, 650, 270, 0, 1], [410, 670, 270, -8, 1], [270, 865, 250, 8, 1]],
  [[110, 130, 250, -8, 0], [380, 110, 270, 10, 0], [470, 330, 210, 20, 0], [40, 350, 200, 0, 0], [140, 630, 260, 0, 1], [410, 640, 270, -8, 1], [130, 865, 240, 8, 1], [410, 870, 260, 0, 1]],
  [[110, 130, 250, -8, 0], [380, 110, 270, 10, 0], [470, 330, 210, 20, 0], [40, 350, 200, 0, 0], [70, 640, 230, -10, 1], [490, 600, 230, 12, 1], [300, 640, 290, 0, 1], [140, 860, 250, 0, 1], [420, 860, 270, 0, 1]],
];
function table(s: Scene): Drawn {
  const p = new Page(s), { c } = p, { facts, data } = s, year = isYear(data.period), [cloth, pal] = CLOTHS[(year ? 12 : Number(data.period.slice(5))) - 1];
  cloth(c, pal);
  for (let j = 0; j < RH; j++) { const q = Math.round(Math.sin(j / 60) * 8); for (const x of [176 + q, 368 - q]) { put(c, x, j, 'rgba(255,255,255,.1)', 5); put(c, x + 5, j, 'rgba(10,20,70,.14)', 7); } }
  // drawn dishes only fill in for photos, each once
  const cooks = facts.picks.filter((q, i, all) => s.shots.has(q.id) || all.findIndex(z => z.dish === q.dish) === i).slice(0, 9), places = PLACES_AT[cooks.length - 1];
  // the best cooks get the largest places
  const order = places.map((_, i) => i).sort((a, b) => places[b][2] - places[a][2]), lay = (over: 0 | 1) => places.forEach(([x, y, size, rot, o], i) => { if (o === over) { const slot = `table:${i}`; p.food(p.chosen(slot, cooks[order.indexOf(i)], facts.cooks), x, y, size, rot, { edge: 4 }, { name: slot, from: facts.cooks }); } });
  const word = year ? data.period : nameOf(data.period).slice(0, 3).toUpperCase(), q = letters(word, fit(word, 470, 220, 21), { k: '#4a0f16', ext: '#a81f2c', m: '#fff8e4', d: '#ffe6b4', h: '#ffffff', s: '#f0b860', depth: 12, line: 5 }), wx = Math.round(RW / 2 - q.width / 2), wy = Math.round((cooks.length === 1 ? 220 : cooks.length < 4 ? 436 : 382) - q.height / 2);
  lay(0);
  c.globalAlpha = 0.3; c.drawImage(tint(q, '#1a1028'), wx + 8, wy + 14); c.globalAlpha = 1;
  c.drawImage(q, wx, wy);
  lay(1);
  const t = `${s.by} on Flavor Atlas`, w = widthOf(t, B) + 18, tx = Math.round(RW / 2 - w / 2);
  put(c, tx + 2, 919, 'rgba(10,10,40,.4)', w, 23); put(c, tx, 916, '#fffdf6', w, 23); frame(c, tx, 916, w, 23, [RED, '#fffdf6', '#e8a8a0']);
  p.text(t, B, INK, tx + 9, 922);
  return p.done();
}

/* ---------- the year: twelve small months, a fridge door and a table of chefs ---------- */
function yearCalendar(s: Scene): Drawn {
  const p = new Page(s), { c } = p, { data, facts } = s, hx = 18, hw = 504, hy = 26, hh = 214;
  wall(c, '#d8c3a6', '#cdb694', '#e4d3bb');
  put(c, 24, 40, 'rgba(70,44,20,.28)', 504, 900);
  paper(c, hx, hy, hw, 902);
  c.drawImage(landPic({ land: facts.topLand, w: hw, h: hh - 20, k: 2, stars: data.stars[facts.topLand] ?? 0 }), hx, hy + 20);
  put(c, hx, hy + hh, '#fbf5e6', hw, 4); put(c, hx, hy + hh + 4, '#a8322a', hw, 3);
  put(c, hx - 4, hy - 4, '#3b4248', hw + 8, 25); put(c, hx - 3, hy - 3, '#aeb8bd', hw + 6, 23); put(c, hx - 3, hy - 3, '#e6ecee', hw + 6, 3); put(c, hx - 3, hy + 14, '#8a959b', hw + 6, 6);
  for (const x of [hx + 40, hx + hw - 40]) { put(c, x - 3, hy + 5, '#5d676d', 6, 6); put(c, x - 2, hy + 5, '#d9e0e3', 3, 2); }
  const title = letters(data.period, 7, { ...CREAM, depth: 8, line: 3 });
  c.drawImage(title, Math.round(RW / 2 - title.width / 2), hy + 24 + Math.round((hh - 24 - title.height) / 2));
  const mw = 164, mh = 152, y0 = hy + hh + 20;
  for (let m = 1; m <= 12; m++) {
    const month = `${data.period}-${String(m).padStart(2, '0')}`, g = gridOf(month), x = hx + 8 + ((m - 1) % 3) * mw, y = y0 + Math.floor((m - 1) / 3) * mh, own = facts.cooks.filter(q => q.day.startsWith(month)), n = new Map<number, number>();
    for (const q of own) n.set(Number(q.day.slice(8)), (n.get(Number(q.day.slice(8))) ?? 0) + 1);
    p.text(monthName(m), B, INK, x + 6, y);
    put(c, x + 6, y + 17, INK, mw - 16);
    for (let d = 1; d <= g.days; d++) {
      const k = d - 1 + g.first, X = x + 6 + (k % 7) * 21, Y = y + 22 + Math.floor(k / 7) * 19, many = n.get(d) ?? 0;
      if (many) { const col = many > 2 ? '#a8281e' : many > 1 ? '#d9502f' : '#eda04a'; put(c, X + 1, Y, col, 18, 17); put(c, X, Y + 1, col, 20, 15); }
      p.text(String(d), S, many ? '#fffdf6' : k % 7 ? '#a3937a' : '#d08a80', X + 10, Y + 4, 1, 'c');
    }
    if (own.length) p.food(bestOf(own), x + mw - 34, y + mh - 38, 62, (rnd(m, 3) - 0.5) * 24, { edge: 2, shadow: [2, 3, 4, 0.36] }, { name: `month:${m}`, from: own });
  }
  p.text(s.by, B, INK, hx + 14, hy + 870, 2);
  p.text('Flavor Atlas', M, SOFT, hx + hw - 14, hy + 878, 1, 'r');
  return p.done();
}
const wordsOf = (m: Moment): string => m.what === 'first' ? 'First cook of the year' : m.what === 'land' ? `First ${landName(m.land!)} dish` : m.what === 'busy' ? `${m.count} cooks in one day` : m.what === 'star' ? `${landName(m.land!)}, ${m.stars} ${m.stars === 1 ? 'star' : 'stars'}` : `${m.count} ${m.count === 1 ? 'like' : 'likes'}`;
function fridge(s: Scene): Drawn {
  const p = new Page(s), { c } = p, { data, facts } = s, list = momentsOf(data, facts), base = '#8fc3b4';
  // an enamel door: light down its left, a gasket, a chrome handle
  put(c, 0, 0, base, RW, RH);
  for (let x = 0; x < 60; x += 4) put(c, x, 0, mix('#c4e4d8', base, x / 60), 4, RH);
  for (let x = 0; x < 90; x += 5) put(c, RW - 90 + x, 0, mix(base, '#6da394', x / 90), 5, RH);
  for (let y = 4; y < RH; y += 9) for (let x = (y % 4) * 5; x < RW; x += 23) if (rnd(x, y) < 0.2) put(c, x, y, 'rgba(255,255,255,.16)', 3);
  put(c, 0, 0, '#4b776b', RW, 10); put(c, 0, 10, '#d6efe6', RW, 3);
  put(c, 508, 330, 'rgba(20,50,44,.35)', 20, 300);
  for (const [x, w, col] of [[500, 22, '#3e474c'], [501, 20, '#9aa7ad'], [503, 6, '#f4f8f9'], [509, 4, '#cfd8dc'], [517, 4, '#6b777d']] as const) put(c, x, 320, col, w, 300);
  for (const y of [320, 596]) { put(c, 496, y, '#3e474c', 30, 24); put(c, 498, y + 2, '#b9c4c9', 26, 20); put(c, 498, y + 2, '#eef3f5', 26, 4); }
  // the year in letter magnets
  [...data.period].forEach((q, i) => {
    const [k, d, m, h] = [['#5a1420', '#b02a34', '#e24a48', '#ffa08c'], ['#5a3a08', '#d08a18', '#f8c33a', '#fff0a0'], ['#123c6a', '#2a68b0', '#4a94dc', '#b4dcff'], ['#17503a', '#2f8a4e', '#54b866', '#c0f0a8']][i % 4], l = letters(q, 8, { k, ext: d, m, d: m, h, s: d, depth: 3, line: 2 }), x = 114 + i * 82 + (i % 2) * 3, y = 30 + [6, 0, 9, 2][i % 4];
    c.globalAlpha = 0.28; c.drawImage(tint(l, '#10302a'), x + 4, y + 7); c.globalAlpha = 1;
    c.drawImage(l, x, y);
  });
  const at = list.length > 4 ? [[142, 286, -4], [366, 312, 5], [138, 566, 3], [372, 596, -5], [250, 822, 2]] : [[142, 340, -4], [366, 380, 5], [138, 680, 3], [372, 720, -5]], w = 214, ph = 176;
  list.forEach((m, i) => {
    const [x, y, rot] = at[i], turn = (rot * Math.PI) / 180, day = facts.cooks.filter(q => (m.what === 'busy' ? q.day === m.cook.day : q.dish === m.cook.dish)), slot = `moment:${i}`, cook = p.chosen(slot, m.cook, day), shot = s.shots.get(cook.id), h = ph + 62;
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.save(); c.shadowColor = 'rgba(10,40,34,.45)'; c.shadowBlur = 20; c.shadowOffsetX = 8; c.shadowOffsetY = 14; c.fillStyle = '#fdfaf0'; c.fillRect(-w / 2, -h / 2, w, h); c.restore();
    const px = -w / 2 + 10, py = -h / 2 + 10, pw = w - 20;
    if (shot) { const r = Math.max(pw / shot.w, ph / shot.h); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(shot.img, (shot.w - pw / r) / 2, (shot.h - ph / r) / 2, pw / r, ph / r, px, py, pw, ph); c.imageSmoothingEnabled = false; }
    else { put(c, px, py, mix(flagColors(data.dishes[cook.dish].land)[0], '#f3e2c0', 0.35), pw, ph); c.drawImage(bigger(s.sprite(cook.dish), 6), -72, Math.round(py + ph / 2 - 72)); }
    p.text(short(data.dishes[cook.dish].name, B, pw), B, INK, px + 2, py + ph + 8);
    p.text(wordsOf(m), M, '#5a4a3e', px + 2, py + ph + 25);
    p.text(shortDate(m.cook.day), M, RED, px + pw - 2, py + ph + 25, 1, 'r');
    const pic = bigger(ingPic(data.dishes[cook.dish].flavors[0] ?? 'salt'), 2), my = -h / 2 - 12;
    c.globalAlpha = 0.35; c.drawImage(tint(pic, '#1a1010'), Math.round(-pic.width / 2) + 3, my + 5); c.globalAlpha = 1;
    c.drawImage(pic, Math.round(-pic.width / 2), my);
    c.restore();
    p.spots.push({ slot, cook: cook.id, from: day.map(q => q.id), x: x - w / 2, y: y - h / 2, w, h });
  });
  p.text(s.by, B, '#1f4a40', RW - 16, 918, 1, 'r');
  p.text('Flavor Atlas', M, '#2f6256', RW - 16, 934, 1, 'r');
  return p.done();
}
function pals(s: Scene): Drawn {
  const p = new Page(s), { c } = p, { data } = s, cx = 270, cy = 500, R = 218, all = data.pals.slice(0, 9);
  // floor boards, then a round table under a cloth
  for (let y = 0, r = 0; y < RH; y += 40, r++) {
    put(c, 0, y, ['#8a5a36', '#935f3a', '#815331'][r % 3], RW, 40); put(c, 0, y, '#a87048', RW, 2); put(c, 0, y + 38, '#5e3a22', RW, 2);
    for (let x = (r * 137) % 180; x < RW; x += 180) put(c, x, y, '#5e3a22', 2, 40);
    for (let i = 0; i < 9; i++) put(c, Math.floor(rnd(r, i) * RW), y + 8 + Math.floor(rnd(i, r) * 24), 'rgba(60,30,14,.3)', 26 + Math.floor(rnd(i, i + r) * 40));
  }
  const round = (x: number, y: number, r: number, col: string) => { for (let j = -r; j < r; j++) { const w = Math.round(Math.sqrt(r * r - (j + 0.5) ** 2)); put(c, x - w, y + j, col, 2 * w); } };
  round(cx + 8, cy + 16, R + 18, 'rgba(30,12,4,.4)');
  round(cx, cy + 6, R + 18, '#8e2f2a'); round(cx, cy, R + 18, '#c4463c'); round(cx, cy, R + 12, '#fbf0dc'); round(cx, cy, R + 8, '#c4463c');
  for (let j = -R; j < R; j++) { const w = Math.round(Math.sqrt(R * R - (j + 0.5) ** 2)); for (let i = -w; i < w; i += 1) { const a = Math.floor((i + 600) / 20) & 1, b = Math.floor((j + 600) / 20) & 1; put(c, cx + i, cy + j, a && b ? '#d9746a' : a || b ? '#eeb8ac' : '#fbf0dc'); } }
  const title = letters(data.period, 6, { ...CREAM, depth: 6, line: 3 });
  c.drawImage(title, Math.round(cx - title.width / 2), 60);
  const seats = [{ name: s.chef, user: s.by.startsWith('@') ? s.by : '', pic: s.sprite(s.facts.topDish) }, ...all.map(q => ({ name: q.name, user: `@${q.username}`, pic: q.avatar ? spriteCanvas(q.avatar.id, storedSprite(q.avatar.id, q.avatar.sprite as SpriteData | null)) : plateCanvas() }))], n = seats.length, k = n > 7 ? 3 : 4;
  seats.forEach((q, i) => {
    const a = Math.PI / 2 + (i / n) * 2 * Math.PI, x = Math.round(cx + Math.cos(a) * (R - 58)), y = Math.round(cy + Math.sin(a) * (R - 58));
    p.sticker(q.pic, x, y, k, false, 0.4);
    // a folded card in front of each plate, on the outside of the table
    const name = short(q.name, B, 128), w = Math.max(widthOf(name, B), widthOf(q.user, S)) + 18, X = Math.min(RW - w - 8, Math.max(8, Math.round(cx + Math.cos(a) * (R + 34) - w / 2))), Y = Math.round(cy + Math.sin(a) * (R + 34) - 18);
    put(c, X + 3, Y + 5, 'rgba(30,12,4,.4)', w, 38); put(c, X, Y, '#c9b891', w, 38); put(c, X, Y, '#fffdf6', w, 35); put(c, X, Y, '#e9dfc6', w, 5);
    p.text(name, B, INK, X + w / 2, Y + 8, 1, 'c');
    p.text(q.user, S, SOFT, X + w / 2, Y + 23, 1, 'c');
  });
  const pot = bigger(s.sprite(s.facts.topDish), 5);
  c.globalAlpha = 0.35; c.drawImage(tint(pot, '#2a140c'), cx - 56, cy - 50); c.globalAlpha = 1;
  c.drawImage(pot, cx - 60, cy - 60);
  p.text('Flavor Atlas', B, '#fbe6c4', cx, 912, 1, 'c');
  return p.done();
}

export const MONTH_PICTURES: Picture[] = [
  { key: 'calendar', name: 'Calendar', draw: calendar }, { key: 'atlas', name: 'Atlas', draw: atlas }, { key: 'packet', name: 'Packet', draw: packet },
  { key: 'receipt', name: 'Receipt', draw: receipt }, { key: 'table', name: 'Table', draw: table },
];
export const YEAR_PICTURES: Picture[] = [
  { key: 'calendar', name: 'Calendar', draw: yearCalendar }, ...MONTH_PICTURES.slice(1, 4), { key: 'moments', name: 'Moments', draw: fridge },
  { key: 'pals', name: 'Chefs', draw: pals, when: d => d.pals.length > 0 }, MONTH_PICTURES[4],
];
/** Fonts and flags these lands need. */
export const readyFor = (lands: string[]): Promise<void> => ready(lands);
