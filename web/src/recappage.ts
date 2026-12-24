// What every recap picture is made of: the page with its photos, stickers and small print, paper, and a few helpers.
import { D } from './core';
import { wrap } from './game/postcard';
import type { Facts, Plate, RecapCook, RecapData } from './game/recap';
import { canvas, put, sprite, type Ctx, type Pal } from './pix';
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
export const rgb = (h: string): number[] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const mix = (a: string, b: string, t: number): string => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
export const light = (h: string): number => { const [r, g, b] = rgb(h); return (0.3 * r + 0.59 * g + 0.11 * b) / 255; };
export const vivid = (h: string): number => { const v = rgb(h); return Math.max(...v) - Math.min(...v); };

/* ---------- the sheet ---------- */
export interface FoodLook { /** White edge, 0 for none. */ edge?: number; shadow?: [x: number, y: number, blur: number, alpha: number] }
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
  word(w: Word, x: number, y: number): void { const { c } = this; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(w.cv, x, y, w.width, w.height); c.imageSmoothingEnabled = false; }
  /** A cook as its cut-out plate, a square print of its photo, or its sprite as a sticker. */
  food(cook: RecapCook, x: number, y: number, size: number, rot = 0, look: FoodLook = {}): void {
    const { c, s } = this, shot = s.shots.get(cook.id), edge = look.edge ?? 3, [sx, sy, blur, alpha] = look.shadow ?? [5, 9, 10, 0.42];
    if (!shot) { this.sticker(s.sprite(cook.dish), x, y, Math.max(1, Math.round(size / 27)), edge > 0, alpha); return; }
    c.save();
    c.translate(x, y);
    c.rotate((rot * Math.PI) / 180);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    const cast = (fill: string, path: () => void) => { c.save(); c.shadowColor = `rgba(20,10,20,${alpha})`; c.shadowOffsetX = sx * RK; c.shadowOffsetY = sy * RK; c.shadowBlur = blur * RK; c.fillStyle = fill; c.beginPath(); path(); c.fill(); c.restore(); };
    if (shot.plate) {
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
export function barcode(s: string, h: number, col = '#2a2420'): HTMLCanvasElement {
  const bars: [number, number][] = [[0, 1], [2, 1]];
  let x = 4;
  for (const ch of s) { const v = ch.charCodeAt(0); for (const [w, on] of [[1 + (v & 1), 1], [1 + ((v >> 1) & 1), 0], [1 + ((v >> 2) & 1), 1], [1 + ((v >> 3) & 1), 0]]) { if (on) bars.push([x, w]); x += w; } }
  const { cv, c } = canvas(x + 3, h + 3);
  bars.forEach(([a, w], i) => put(c, a, 0, col, w, i < 2 ? h + 3 : h));
  put(c, x, 0, col, 1, h + 3); put(c, x + 2, 0, col, 1, h + 3);
  return cv;
}
export const grid = (rows: string[], pal: Pal): HTMLCanvasElement => { const { cv, c } = canvas(Math.max(...rows.map(r => r.length)), rows.length); sprite(c, rows, pal, 0, 0); return cv; };
export const flip = (cv: HTMLCanvasElement, x: boolean, y: boolean): HTMLCanvasElement => { const r = canvas(cv.width, cv.height); r.c.translate(x ? cv.width : 0, y ? cv.height : 0); r.c.scale(x ? -1 : 1, y ? -1 : 1); r.c.drawImage(cv, 0, 0); return r.cv; };
export const short = (str: string, font: string, w: number): string => wrap(str, 1, t => widthOf(t, font) <= w)[0] ?? '';
