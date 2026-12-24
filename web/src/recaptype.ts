// The lettering of the recap pictures. Large words are set in Bagel Fat One (Latin and hangul), Dela Gothic One (kana,
// Han, Vietnamese, Cyrillic, Greek) or Kanit (Thai), small print in Rubik; all from Google Fonts under the SIL Open Font
// License. The packages split each font by script, so a browser fetches only the parts a name needs.
import { canvas } from './pix';

const REST = "'Noto Sans','Segoe UI','Helvetica Neue',sans-serif";
export const B = `700 13px Rubik,${REST}`, M = `500 13px Rubik,${REST}`, S = `500 11px Rubik,${REST}`, T = `500 9px Rubik,${REST}`;
/** Output pixels for each grid unit. */
const K = 2;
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
  await Promise.all([...[...by].map(([f, t]) => document.fonts.load(f.replace('PX', '40'), t)), ...[B, M, S, T].map(f => document.fonts.load(f, small))]);
  widths.clear();
}

export interface Ink { face: string; /** Width of the edge around the letters. */ line?: number; edge?: string; /** How far the side falls to the lower right. */ depth?: number; side?: string }
/** A word ready to lay down; its size is in grid units, its canvas K times that. */
export interface Word { cv: HTMLCanvasElement; width: number; height: number }
interface Box { l: number; r: number; a: number; d: number }
function boxOf(str: string, px: number): Box {
  probe.font = fontOf(str, px);
  const m = probe.measureText(str);
  return { l: m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight, a: m.actualBoundingBoxAscent, d: m.actualBoundingBoxDescent };
}
/** A word at a font size in grid units, cut close to its letters. */
export function letters(str: string, px: number, ink: Ink): Word {
  const l = (ink.line ?? 0) * K, d = Math.round((ink.depth ?? 0) * K), b = boxOf(str, px * K), pad = Math.ceil(l) + 1;
  const { cv, c } = canvas(Math.ceil(b.l + b.r) + 2 * pad + d, Math.ceil(b.a + b.d) + 2 * pad + d), x = pad + b.l, y = pad + b.a;
  c.font = fontOf(str, px * K);
  c.textBaseline = 'alphabetic';
  c.lineJoin = 'round';
  c.lineWidth = 2 * l;
  const cast = (col: string, line: boolean, from: number, to: number) => { c.fillStyle = c.strokeStyle = col; for (let i = to; i >= from; i--) { if (line && l) c.strokeText(str, x + i, y + i); c.fillText(str, x + i, y + i); } };
  if (d) { cast(ink.edge ?? ink.side ?? ink.face, true, 0, d); if (ink.side) cast(ink.side, false, 1, d); }
  if (l) { c.fillStyle = c.strokeStyle = ink.edge ?? ink.face; if (d) { c.lineWidth = l * 0.9; } c.strokeText(str, x, y); }
  c.fillStyle = ink.face;
  c.fillText(str, x, y);
  return { cv, width: cv.width / K, height: cv.height / K };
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
