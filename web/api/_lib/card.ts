// The picture that shows under a pasted link: a chef's best land with their dishes on it, and who they are.
// Drawn at 400 x 210 and sent at three times that (1200 x 630). Never a photo: other companies keep these pictures.
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import type { PublicChef } from '../../src/game/publicSave.js';
import { SZ, hx, type Grid } from '../../src/sprite/engine.js';
import { decodePng, encodeRgba } from './png.js';

export const CARD_W = 400, CARD_H = 210;
const PLATE_Y = 148;
// vercel.json lists both folders in includeFiles, so they travel with the function
// from this file, not the working directory: on Vercel the function starts one folder above web/
const asset = (name: string) => readFileSync(new URL(`./assets/${name}`, import.meta.url));
const picture = (land: string) => readFileSync(new URL(`../../public/share/${land}.png`, import.meta.url));

/* ---------- where lands are ---------- */
interface Lands { unit: number; step: number; ids: string[]; corner: Record<string, [number, number]>; own: Uint8Array; w: number; h: number }
let lands: Lands | null = null;
function loadLands(): Lands {
  if (lands) return lands;
  const { px, w, h } = decodePng(asset('lands.png'));
  return (lands = { ...(JSON.parse(asset('lands.json').toString()) as Omit<Lands, 'own' | 'w' | 'h'>), own: Uint8Array.from({ length: w * h }, (_, k) => px[k * 4]), w, h });
}
/** The land at a map point, or the nearest one for a point at sea. */
export function landAt(x: number, y: number): string | null {
  const { unit, ids, own, w, h } = loadLands(), cx = Math.floor(x / unit), cy = Math.floor(y / unit);
  let best = 0, bd = Infinity;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const o = own[j * w + i], d = (i - cx) ** 2 + (j - cy) ** 2;
    if (o && d < bd) { bd = d; best = o; }
  }
  return best ? ids[best - 1] : null;
}
/** Up to `n` spots on a land inside its picture, spread out, the first nearest the middle. */
function spots(land: string, n: number): [number, number][] {
  const { step, ids, corner, own, w } = loadLands(), [x0, y0] = corner[land], me = ids.indexOf(land) + 1, all: [number, number][] = [];
  const mine = (x: number, y: number) => own[Math.floor((y0 + y) / step) * w + Math.floor((x0 + x) / step)] === me;
  // clear of the shore where the land is wide enough
  for (const inland of [true, false]) if (!all.length) {
    for (let y = 26; y < PLATE_Y - 14; y += step) for (let x = 20; x < CARD_W - 20; x += step) {
      if (mine(x, y) && (!inland || (mine(x - step, y) && mine(x + step, y) && mine(x, y + step)))) all.push([x, y]);
    }
  }
  const out: [number, number][] = [], far = (p: [number, number], q: [number, number]) => Math.hypot(p[0] - q[0], (p[1] - q[1]) * 1.2);
  while (out.length < n && all.length) {
    const score = (p: [number, number]) => (out.length ? Math.min(70, ...out.map(q => far(p, q))) : 0) - far(p, [CARD_W / 2, 90]) * 0.2;
    const next = all.reduce((a, b) => (score(b) > score(a) ? b : a));
    if (out.some(q => far(next, q) < 26)) break;
    out.push(next);
  }
  return out.sort((a, b) => a[1] - b[1]);
}

/* ---------- the pixel font ---------- */
interface Glyph { adv: number; w: number; h: number; x: number; y: number; bits: Uint8Array }
type Face = 'Galmuri11' | 'Galmuri11-Bold';
const faces = new Map<Face, Map<number, Glyph>>();
function face(name: Face): Map<number, Glyph> {
  const had = faces.get(name);
  if (had) return had;
  const b = new Uint8Array(inflateSync(asset(`${name}.bin`))), dv = new DataView(b.buffer, b.byteOffset), out = new Map<number, Glyph>();
  for (let o = 0; o < b.length;) {
    const w = b[o + 3], h = b[o + 4], n = Math.ceil(w / 8) * h;
    out.set(dv.getUint16(o, true), { adv: b[o + 2], w, h, x: dv.getInt8(o + 5), y: dv.getInt8(o + 6), bits: b.subarray(o + 7, o + 7 + n) });
    o += 7 + n;
  }
  faces.set(name, out);
  return out;
}
/** True when the font has every letter of this text. */
export const canWrite = (text: string, name: Face = 'Galmuri11-Bold'): boolean => [...text].every(ch => face(name).has(ch.codePointAt(0)!));
const widthOf = (text: string, name: Face, scale: number) => [...text].reduce((n, ch) => n + (face(name).get(ch.codePointAt(0)!)?.adv ?? 0) * scale, 0);

/* ---------- drawing ---------- */
class Board {
  constructor(readonly px: Uint8Array) {}
  dot(x: number, y: number, c: string): void {
    if (x < 0 || y < 0 || x >= CARD_W || y >= CARD_H) return;
    this.px.set(hx(c), (y * CARD_W + x) * 4);
  }
  rect(x: number, y: number, w: number, h: number, c: string): void {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.dot(i, j, c);
  }
  /** Text with its baseline at `y`; returns where it ends. */
  text(s: string, x: number, y: number, c: string, name: Face, scale = 1): number {
    for (const ch of s) {
      const g = face(name).get(ch.codePointAt(0)!);
      if (!g) continue;
      const row = Math.ceil(g.w / 8);
      for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) {
        if (g.bits[j * row + (i >> 3)] & (128 >> (i & 7))) this.rect(x + (g.x + i) * scale, y - (g.y + g.h - j) * scale, scale, scale, c);
      }
      x += g.adv * scale;
    }
    return x;
  }
  sprite(g: Grid, x: number, y: number, scale = 1): void {
    g.forEach((c, k) => { if (c) this.rect(x + (k % SZ) * scale, y + Math.floor(k / SZ) * scale, scale, scale, c); });
  }
  /** A soft shadow on the ground, `w` wide. */
  shadow(cx: number, cy: number, w: number): void {
    for (let j = -2; j <= 2; j++) for (let i = -w; i <= w; i++) {
      if ((i / w) ** 2 + (j / 2.5) ** 2 > 1) continue;
      const p = ((cy + j) * CARD_W + cx + i) * 4;
      for (let k = 0; k < 3; k++) this.px[p + k] *= 0.72;
    }
  }
}
const STAR = ['....kk....', '...kyyk...', '...kyyk...', 'kkkkyykkkk', 'kyyyyyyyyk', '.kyyyyyyk.', '..kyyyyk..', '..kyyyyk..', '.kyykkyyk.', '.kkk..kkk.'];

export interface CardDish { id: string; land: string; grid: Grid }
/** The land that stands for a chef: most stars, then most points, else their favorite. */
export function bestLand(c: PublicChef): string {
  const own = Object.entries(c.cuisines).filter(([, x]) => x.dishes > 0).sort((a, b) => b[1].stars - a[1].stars || b[1].points - a[1].points);
  const id = own[0]?.[0] ?? c.favoriteCuisine;
  return id && Object.hasOwn(loadLands().corner, id) ? id : 'italian';
}
export const possessive = (name: string): string => `${name}'s map`;
const many = (n: number, one: string, more = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : more}`;
export const countsOf = (c: PublicChef): { dishes: string; lands: string; stars: string } => ({
  dishes: many(Object.keys(c.dishes).length, 'dish', 'dishes'), lands: many(Object.values(c.cuisines).filter(x => x.dishes > 0).length, 'cuisine'),
  stars: many(Object.values(c.cuisines).reduce((n, x) => n + x.stars, 0), 'star'),
});

/** A wooden sign across the foot, lit from above. */
function sign(bd: Board): void {
  bd.rect(0, PLATE_Y, CARD_W, CARD_H - PLATE_Y, '#2a1a10');
  bd.rect(0, PLATE_Y + 1, CARD_W, CARD_H - PLATE_Y, '#8a5630');
  bd.rect(0, PLATE_Y + 1, CARD_W, 2, '#c08850');
  bd.rect(0, PLATE_Y + 5, CARD_W, CARD_H, '#4a2c18');
  bd.rect(0, PLATE_Y + 6, CARD_W, CARD_H, '#5c3a20');
}
/** One postcard: its dish large on its land, and who cooked it. */
export function postCard(p: { land: string; dish: string; chef: string; username: string; stars: number; grid: Grid | null }): Uint8Array {
  const bd = new Board(decodePng(picture(Object.hasOwn(loadLands().corner, p.land) ? p.land : 'italian')).px), k = 5, x0 = Math.round((CARD_W - SZ * k) / 2), y0 = PLATE_Y - SZ * k - 6;
  if (p.grid) { bd.shadow(CARD_W / 2, y0 + SZ * k - 6, 44); bd.sprite(p.grid, x0, y0, k); }
  sign(bd);
  const fit = (t: string, most: number, face: Face, scale: number) => { let s = [...t]; if (widthOf(t, face, scale) <= most) return t; while (s.length && widthOf(`${s.join('')}...`, face, scale) > most) s = s.slice(0, -1); return `${s.join('').trimEnd()}...`; };
  const B = 'Galmuri11-Bold', big = widthOf(p.dish, B, 2) <= CARD_W - 32 ? 2 : 1, name = fit(p.dish, CARD_W - 32, B, big), base = PLATE_Y + (big === 2 ? 34 : 30), y = PLATE_Y + 54;
  bd.text(name, 16 + big, base + big, '#24130b', B, big);
  bd.text(name, 16, base, '#fff3d6', B, big);
  const site = 'Flavor Atlas', end = CARD_W - 12 - widthOf(site, 'Galmuri11', 1);
  bd.text(fit(`Cooked by ${canWrite(p.chef, 'Galmuri11') ? p.chef : `@${p.username}`}`, end - 32, 'Galmuri11', 1), 16, y, '#ecd2a6', 'Galmuri11');
  bd.text(site, end, y, '#c99a64', 'Galmuri11');
  return encodeRgba(bd.px, CARD_W, CARD_H, 3);
}

/** `dishes`: the chef's drawn dishes, most cooked first; the icon is found among them. */
export function chefCard(c: PublicChef, dishes: CardDish[]): Uint8Array {
  const land = bestLand(c), bd = new Board(decodePng(picture(land)).px);
  const here = dishes.filter(d => d.land === land).slice(0, 5);
  spots(land, here.length).forEach(([x, y], i) => { bd.shadow(x, y + 10, 9); bd.sprite(here[i].grid, x - 12, y - 12); });
  sign(bd);

  // the icon in its frame, over the edge of the sign
  const top = [...dishes].find(d => d.id === c.avatarDish) ?? dishes[0], fx = 14, fy = PLATE_Y - 14;
  if (top) {
    bd.rect(fx + 1, fy, 60, 62, '#2a1a10'); bd.rect(fx, fy + 1, 62, 60, '#2a1a10');
    bd.rect(fx + 1, fy + 1, 60, 60, '#b87a44'); bd.rect(fx + 1, fy + 1, 60, 1, '#e0aa6a'); bd.rect(fx + 1, fy + 1, 1, 60, '#e0aa6a');
    bd.rect(fx + 4, fy + 4, 54, 54, '#4a2c18'); bd.rect(fx + 5, fy + 5, 52, 52, '#f3e2bf');
    bd.sprite(top.grid, fx + 7, fy + 7, 2);
  }
  const x = top ? 88 : 16, name = canWrite(possessive(c.chefName)) ? c.chefName : `@${c.username}`, title = possessive(name);
  const big = widthOf(title, 'Galmuri11-Bold', 2) <= CARD_W - x - 12 ? 2 : 1, base = PLATE_Y + (big === 2 ? 34 : 30);
  bd.text(title, x + big, base + big, '#24130b', 'Galmuri11-Bold', big);
  bd.text(title, x, base, '#fff3d6', 'Galmuri11-Bold', big);
  const n = countsOf(c), y = PLATE_Y + 54;
  STAR.forEach((row, j) => [...row].forEach((k, i) => { if (k !== '.') bd.dot(x + i, y - 10 + j, k === 'k' ? '#24130b' : j < 5 ? '#ffe07a' : '#f0b030'); }));
  bd.text(`${n.stars}, ${n.dishes}, ${n.lands}`, x + 14, y, '#ecd2a6', 'Galmuri11');
  const site = 'Flavor Atlas';
  bd.text(site, CARD_W - 12 - widthOf(site, 'Galmuri11', 1), y, '#c99a64', 'Galmuri11');
  return encodeRgba(bd.px, CARD_W, CARD_H, 3);
}
