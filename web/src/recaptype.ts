// The lettering of the recap pictures. Large words are set on the pixel grid in Bagel Fat One (Latin and hangul), Dela Gothic One (kana,
// Han, Vietnamese, Cyrillic, Greek) or Kanit (Thai), small print in Rubik; all from Google Fonts under the SIL Open Font
// License. The packages split each font by script, so a browser fetches only the parts a name needs.
import { canvas } from './pix';

const REST = "'Noto Sans','Segoe UI','Helvetica Neue',sans-serif";
export const B = `700 13px Rubik,${REST}`, M = `500 13px Rubik,${REST}`, S = `500 11px Rubik,${REST}`;
const probe = canvas(1, 1).c;
const widths = new Map<string, number>();
export function widthOf(str: string, font: string, k = 1): number {
  const key = font + str;
  let w = widths.get(key);
  if (w === undefined) { probe.font = font; widths.set(key, w = probe.measureText(str).width); }
  return w * k;
}

/** The face that has every letter of a word, so that no word is set in two. */
const BAGEL = "400 PXpx 'Bagel Fat One'", DELA = "400 PXpx 'Dela Gothic One'", KANIT = "800 PXpx Kanit";
/** Years, months, counts and the game's name; the names of dishes and chefs read better in the plainer face. */
const TITLES = /^([x\d]+|Flavor Atlas.*|[A-Z][a-z]{2,8}ber|January|February|March|April|May|June|July|August|[A-Z]{3})$/;
export function faceOf(str: string): string {
  if (/[\u0e00-\u0e7f]/.test(str)) return KANIT;
  if (/[\uac00-\ud7af]/.test(str) || TITLES.test(str)) return BAGEL;
  return DELA;
}
const fontOf = (str: string, px: number) => `${faceOf(str).replace('PX', String(px))},${REST}`;
/** Loads what these words need: `big` in the large faces, `small` in the small print. */
export async function loadType(big: string[], small: string): Promise<void> {
  // the list of parts is long, so it only comes with a recap
  await Promise.all([import('@fontsource/bagel-fat-one/400.css'), import('@fontsource/dela-gothic-one/400.css'), import('@fontsource/kanit/800.css'), import('@fontsource/rubik/500.css'), import('@fontsource/rubik/700.css')]);
  const by = new Map<string, string>();
  for (const w of big) by.set(faceOf(w), (by.get(faceOf(w)) ?? '') + w);
  await Promise.all([...[...by].map(([f, t]) => document.fonts.load(f.replace('PX', '40'), t)), ...[B, M, S].map(f => document.fonts.load(f, small))]);
  widths.clear();
}

export interface Ink { face: string; /** Width of the edge around the letters. */ line?: number; edge?: string; /** How far the side falls to the lower right. */ depth?: number; side?: string }
/** A word ready to lay down; its size is in grid units. */
export interface Word { cv: HTMLCanvasElement; width: number; height: number }
interface Box { l: number; r: number; a: number; d: number }
function boxOf(str: string, px: number): Box {
  probe.font = fontOf(str, px);
  const m = probe.measureText(str);
  return { l: m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight, a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent };
}
const hex = (h: string): number[] => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const toward = (h: string, to: string, t: number): number[] => { const a = hex(h), b = hex(to); return a.map((v, i) => Math.round(v + (b[i] - v) * t)); };
/** A word at a font size in grid units, set on the pixel grid and lit from the upper left; cut close to its letters. */
export function letters(str: string, px: number, ink: Ink): Word {
  // large words use the pixels of the map, smaller ones pixels of half that so that they stay readable
  const u = px >= 58 ? 2 : 1, l = Math.round((ink.line ?? 0) / u), d = Math.round((ink.depth ?? 0) / u), b = boxOf(str, px / u), pad = l + 1;
  const w = Math.ceil(b.l + b.r) + 2 * pad + d, h = Math.ceil(b.a + b.d) + 2 * pad + d, t = canvas(w, h);
  t.c.font = fontOf(str, px / u);
  t.c.textBaseline = 'alphabetic';
  t.c.fillText(str, pad + b.l, pad + b.a);
  const src = t.c.getImageData(0, 0, w, h).data, on = new Uint8Array(w * h), at = (m: Uint8Array, x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : m[y * w + x]);
  for (let i = 0; i < on.length; i++) on[i] = src[i * 4 + 3] > 118 ? 1 : 0;
  // a pixel that sticks out alone is taken off and a hole of one is filled
  const near = (m: Uint8Array, x: number, y: number) => at(m, x - 1, y) + at(m, x + 1, y) + at(m, x, y - 1) + at(m, x, y + 1);
  if (u === 2) { const m = on.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = near(m, x, y); if (m[y * w + x] ? n < 2 : n > 3) on[y * w + x] ^= 1; } }
  const grow = (m: Uint8Array, r: number): Uint8Array => { if (!r) return m; const o = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + 1 && x + i >= 0 && y + j >= 0 && x + i < w && y + j < h) o[(y + j) * w + x + i] = 1; return o; };
  const fall = (m: Uint8Array): Uint8Array => { const o = m.slice(); for (let i = 1; i <= d; i++) for (let y = i; y < h; y++) for (let x = i; x < w; x++) if (m[(y - i) * w + x - i]) o[y * w + x] = 1; return o; };
  const im = t.c.createImageData(w, h), lay = (m: Uint8Array, col: (x: number, y: number) => number[]) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { const [r, g, q] = col(x, y), p = (y * w + x) * 4; im.data[p] = r; im.data[p + 1] = g; im.data[p + 2] = q; im.data[p + 3] = 255; } };
  if (l || d) { const edge = hex(ink.edge ?? ink.side ?? ink.face); lay(fall(grow(on, l)), () => edge); }
  if (ink.side && d) { const side = hex(ink.side), low = toward(ink.side, '#1a0a14', 0.3), all = fall(on); lay(all, (x, y) => (at(all, x, y + 1) && at(all, x + 1, y) ? side : low)); if (l) { const rim = hex(ink.edge ?? ink.side), ring = grow(on, Math.max(1, l - 1)); lay(ring, () => rim); } }
  // small words stay flat: there is no room in them for light and shade
  const face = hex(ink.face), dark = (ink.line || ink.depth) && u === 2, lit = toward(ink.face, '#ffffff', 0.75), low = toward(ink.face, '#d07a2a', 0.42);
  lay(on, (x, y) => (!dark ? face : !at(on, x, y + 1) || !at(on, x, y + 2) || !at(on, x + 1, y) ? low : !at(on, x, y - 1) || !at(on, x - 1, y) ? lit : face));
  t.c.putImageData(im, 0, 0);
  return { cv: t.cv, width: w * u, height: h * u };
}
/** The largest font size, up to `most`, at which a word fits. */
export function fit(str: string, w: number, h: number, most: number): number {
  const b = boxOf(str, 100);
  return Math.min(most, (w * 100) / (b.l + b.r), (h * 100) / (b.a + b.d));
}
/** Han, kana or hangul, which may break between any two letters. */
const CJK = /^[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]+$/;
/** The way to break a name into lines that lets its letters be largest. */
export function lines(name: string, w: number, h: number, most: number): { rows: string[]; px: number } {
  const chars = CJK.test(name), parts = chars ? [...name] : name.split(/\s+/), join = (a: string[]) => a.join(chars ? '' : ' ');
  let best = { rows: [name], px: fit(name, w, h, most) };
  for (let n = 2; n <= Math.min(4, parts.length); n++) {
    const rows: string[] = [], per = join(parts).length / n;
    let row: string[] = [];
    parts.forEach((p, i) => { const left = parts.length - i, need = n - rows.length; if (row.length && need > 1 && (join([...row, p]).length > per * 1.12 || left < need)) { rows.push(join(row)); row = []; } row.push(p); });
    rows.push(join(row));
    const px = Math.min(...rows.map(r => fit(r, w, (h - (rows.length - 1) * 8) / rows.length, most)));
    if (px > best.px * 1.04) best = { rows, px };
  }
  return best;
}
