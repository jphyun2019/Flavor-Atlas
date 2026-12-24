// What every recap picture is made of: the page with its photos, stickers and small print, paper, and a few helpers.
import { D } from './core';
import { wrap } from './game/postcard';
import type { Facts, Plate, RecapCook, RecapData } from './game/recap';
import { canvas, put, sprite, up, type Ctx, type Pal } from './pix';
import { bigger } from './postcard';
import { widthOf, type Ink, type Word } from './recaptype';

export const RW = 540, RH = 960, RK = 2;
/** A photo ready to draw, with its plate when the check found one. */
export interface Shot { img: CanvasImageSource; w: number; h: number; plate: Plate | null }
export interface Scene {
  data: RecapData; facts: Facts; shots: Map<string, Shot>; sprite: (dish: string) => HTMLCanvasElement;
  /** Who it is signed by: @name while their map is public, else their chef name. */ by: string; chef: string; rank: string;
}

/** Painted sign letters: cream on a dark edge, with a red side. */
export const SIGN: Ink = { face: '#fff6da', line: 5, edge: '#3a120e', depth: 8, side: '#d2382a' };
export const INK = '#3a2e26', SOFT = '#8a7462', RED = '#b8322a';
export const landName = (id: string): string => (D.cuisines as { id: string; name: string }[]).find(c => c.id === id)?.name ?? id;
export const rnd = (a: number, b = 0): number => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
export const tint = (cv: HTMLCanvasElement, col: string): HTMLCanvasElement => { const r = canvas(cv.width, cv.height); r.c.drawImage(cv, 0, 0); r.c.globalCompositeOperation = 'source-in'; put(r.c, 0, 0, col, cv.width, cv.height); return r.cv; };
const rgb = (h: string): number[] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number): string => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const light = (h: string): number => { const [r, g, b] = rgb(h); return (0.3 * r + 0.59 * g + 0.11 * b) / 255; };
export const vivid = (h: string): number => { const v = rgb(h); return Math.max(...v) - Math.min(...v); };

/* ---------- the sheet ---------- */
export interface FoodLook { /** Width of the pale edge in pixels, 0 for none. */ edge?: number; /** How dark the shadow is. */ shadow?: number }
/** A picture being drawn: `c` is in grid units, on a canvas RK times as large. */
export class Page {
  readonly cv: HTMLCanvasElement;
  readonly c: Ctx;
  constructor(readonly s: Scene) { ({ cv: this.cv, c: this.c } = canvas(RW * RK, RH * RK)); this.c.scale(RK, RK); }
  text(str: string, font: string, col: string, x: number, y: number, k = 1, al: 'l' | 'c' | 'r' = 'l'): void {
    if (!str) return;
    const px = Number(/(\d+)px/.exec(font)![1]), w = widthOf(str, font, k);
    this.c.font = font.replace(/\d+px/, `${px * k}px`);
    this.c.fillStyle = col;
    this.c.textBaseline = 'alphabetic';
    this.c.fillText(str, x - (al === 'c' ? w / 2 : al === 'r' ? w : 0), y + px * k * 0.78);
  }
  word(w: Word, x: number, y: number): void { this.c.drawImage(w.cv, Math.round(x), Math.round(y), w.width, w.height); }
  /** A cook as its cut-out plate, a square print of its photo, or its sprite: sharp inside, cut along the pixels of the map. */
  food(cook: RecapCook, x: number, y: number, size: number, look: FoodLook = {}): void {
    const { c, s } = this, shot = s.shots.get(cook.id), edge = look.edge ?? 1;
    if (!shot) { this.sticker(s.sprite(cook.dish), x, y, size / 27, look.shadow ?? 0.3); return; }
    const u = size < 80 ? 1 : 2, k0 = size / 2, r = shot.plate ? Math.max(shot.plate[2] * shot.w, shot.plate[3] * shot.h) : 0, half = shot.plate ? [(shot.plate[2] * shot.w * k0) / r, (shot.plate[3] * shot.h * k0) / r] : [size * 0.43, size * 0.43];
    const m = edge + 1, w = 2 * Math.round(half[0] / u + m), h = 2 * Math.round(half[1] / u + m), inside = (i: number, j: number, off: number): boolean => { const a = i + 0.5 - w / 2, b = j + 0.5 - h / 2, p = half[0] / u + off, q = half[1] / u + off; return shot.plate ? (a / p) ** 2 + (b / q) ** 2 <= 1 : Math.abs(a) <= p && Math.abs(b) <= q; };
    const back = canvas(w, h), hole = canvas(w, h), white = '#fff8e6', rim = '#4a2c1c';
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { if (inside(i, j, 0)) put(hole.c, i, j, '#000'); if (inside(i, j, m)) put(back.c, i, j, edge && inside(i, j, edge) ? white : rim); }
    const X = Math.round(x / u) * u - (w * u) / 2, Y = Math.round(y / u) * u - (h * u) / 2;
    c.globalAlpha = look.shadow ?? 0.3;
    c.drawImage(tint(back.cv, '#2a140c'), X + 2 * u, Y + 3 * u, w * u, h * u);
    c.globalAlpha = 1;
    c.drawImage(back.cv, X, Y, w * u, h * u);
    const pic = canvas(w * u * RK, h * u * RK), q = pic.c, cx = pic.cv.width / 2, cy = pic.cv.height / 2;
    q.drawImage(hole.cv, 0, 0, pic.cv.width, pic.cv.height);
    q.globalCompositeOperation = 'source-in';
    q.imageSmoothingEnabled = true;
    q.imageSmoothingQuality = 'high';
    if (shot.plate) { const k = (k0 / r) * RK; q.drawImage(shot.img, cx - shot.plate[0] * shot.w * k, cy - shot.plate[1] * shot.h * k, shot.w * k, shot.h * k); }
    else { const side = Math.min(shot.w, shot.h), z = 2 * half[0] * RK; q.drawImage(shot.img, (shot.w - side) / 2, (shot.h - side) / 2, side, side, cx - z / 2, cy - z / 2, z, z); }
    c.drawImage(pic.cv, X, Y, w * u, h * u);
  }
  /** A drawn dish; one shown large gets its corners rounded once, as in the dish book. */
  sticker(small: HTMLCanvasElement, x: number, y: number, size: number, alpha: number): void {
    const large = size >= 3.5, pic = large ? up(small) : small, k = Math.max(1, Math.round(large ? size / 2 : size)), X = Math.round(x - (pic.width * k) / 2), Y = Math.round(y - (pic.height * k) / 2), q = this.c;
    q.globalAlpha = alpha * 0.8;
    q.drawImage(bigger(tint(pic, '#2a140c'), k), X + Math.min(4, k), Y + Math.min(6, Math.ceil(k * 1.5)));
    q.globalAlpha = 1;
    q.drawImage(bigger(pic, k), X, Y);
  }
}

/* ---------- pieces ---------- */
/** Paper with fibre. */
export function paper(c: Ctx, x: number, y: number, w: number, h: number, a = '#fbf5e6', b = '#f3ead4', d = '#e8dcc0'): void {
  put(c, x, y, a, w, h);
  for (let j = 3; j < h - 2; j += 7) for (let i = 3 + (j % 3) * 4; i < w - 4; i += 11) {
    const r = rnd(i, j);
    if (r < 0.22) put(c, x + i, y + j, b, 3); else if (r < 0.3) { put(c, x + i, y + j, d); put(c, x + i + 1, y + j + 1, d); }
  }
}
export const grid = (rows: string[], pal: Pal): HTMLCanvasElement => { const { cv, c } = canvas(Math.max(...rows.map(r => r.length)), rows.length); sprite(c, rows, pal, 0, 0); return cv; };
export const flip = (cv: HTMLCanvasElement, x: boolean, y: boolean): HTMLCanvasElement => { const r = canvas(cv.width, cv.height); r.c.translate(x ? cv.width : 0, y ? cv.height : 0); r.c.scale(x ? -1 : 1, y ? -1 : 1); r.c.drawImage(cv, 0, 0); return r.cv; };
export const short = (str: string, font: string, w: number): string => wrap(str, 1, t => widthOf(t, font) <= w)[0] ?? '';
