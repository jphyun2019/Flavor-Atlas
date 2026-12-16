// Cuisine map icons: a round pixel badge pinned to the map, engraved with the cuisine's monogram.
// The frame upgrades as the cuisine's stars (from the rules module) go up: wood, copper, silver,
// gold, gold with laurels, radiant gold. Uncharted cuisines show a faded stone badge.
// Pixel art at 36 x 40, shown at 1x or 2x like every other sprite.
import { crop, inDisc, outlinedText, ringOf } from './pix';

export interface Material { k: string; d: string; m: string; l: string }
const STONE: Material = { k: '#4a4650', d: '#7d7886', m: '#a8a3b0', l: '#d4d0d8' };
const WOOD: Material = { k: '#3b2112', d: '#6b3d1e', m: '#a8693a', l: '#d9a066' };
const COPPER: Material = { k: '#4a210d', d: '#8a4522', m: '#c97a45', l: '#f2b48a' };
const SILVER: Material = { k: '#3c414c', d: '#737a88', m: '#b8bfcb', l: '#f2f5fa' };
const GOLD: Material = { k: '#5a3a0c', d: '#a8700f', m: '#f0b232', l: '#fff0a6' };
const MATERIALS = [STONE, WOOD, COPPER, SILVER, GOLD, GOLD, GOLD];
export const TIER_NAMES = ['Uncharted', 'Wood badge', 'Copper badge', 'Silver badge', 'Gold badge', 'Laurel badge', 'Radiant badge'];

/** Tier 0 is uncharted; tiers 1 to 6 are charted with 0 to 5 stars. */
export function tierOf(charted: boolean, stars: number): number {
  return charted ? 1 + stars : 0;
}

/** A badge is 36 x 40 art pixels; the anchor (pin tip) is at (18, 37). Shown at 1x or 2x. */
export const BW = 36, BH = 40, BAX = 18, BAY = 37;
export function badgeBox(k: number): { w: number; h: number; ax: number; ay: number } {
  return { w: BW * k, h: BH * k, ax: BAX * k, ay: BAY * k };
}

const cache = new Map<string, HTMLCanvasElement>();
const P = (c: CanvasRenderingContext2D, x: number, y: number, col: string, w = 1, h = 1) => { c.fillStyle = col; c.fillRect(x, y, w, h); };

/** The letter a badge shows: the first native glyph when the font draws it (Hangul, kana, Han), else the
 *  first letter of the English name. */
export function monogram(name: string, native: string): string {
  const n = [...(native || '')][0] ?? '';
  return /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(n) ? n : (name.match(/[A-Za-z]/)?.[0] ?? '?').toUpperCase();
}

const glyphs = new Map<string, [number, number][]>();
/** Pixels of one glyph in Galmuri11 bold, thresholded so no edge is half drawn. */
function glyphPixels(ch: string): [number, number][] {
  const hit = glyphs.get(ch);
  if (hit) return hit;
  const t = document.createElement('canvas');
  t.width = t.height = 24;
  const tc = t.getContext('2d')!;
  tc.font = '700 12px Galmuri11';
  tc.textBaseline = 'top';
  tc.fillStyle = '#000';
  tc.fillText(ch, 4, 4);
  const d = tc.getImageData(0, 0, 24, 24).data, out: [number, number][] = [];
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (d[(y * 24 + x) * 4 + 3] >= 128) out.push([x, y]);
  glyphs.set(ch, out);
  return out;
}

/** A pixel badge for a cuisine, showing its monogram. */
export function badge(hue: number, tier: number, glyph: string): HTMLCanvasElement {
  const id = `${hue}:${tier}:${glyph}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = BW;
  cv.height = BH;
  const c = cv.getContext('2d')!;
  const M = MATERIALS[tier], cx = 18, cy = 17, R = 15, charted = tier > 0;
  
  // radiant: two even halo rings
  if (tier >= 6)
    for (let y = -R - 3; y < R + 3; y++) for (let x = -R - 3; x < R + 3; x++) {
      if (inDisc(R, x, y)) continue;
      if (inDisc(R + 1, x, y)) P(c, cx + x, cy + y, 'rgba(255,228,120,.75)');
      else if (inDisc(R + 3, x, y)) P(c, cx + x, cy + y, 'rgba(255,228,120,.35)');
    }
  // ground shadow under the tip
  P(c, cx - 4, BAY + 1, 'rgba(30,20,8,.3)', 8, 1);
  P(c, cx - 3, BAY + 2, 'rgba(30,20,8,.18)', 6, 1);
  // pin tip: straight 45-degree sides, outlined, lit on the left
  for (let j = 0; j < 8; j++) {
    const y = cy + R - 2 + j, half = 6 - j;
    if (half < 1) { P(c, cx - 1, y, M.k, 2, 1); continue; }
    P(c, cx - half - 1, y, M.k, half * 2 + 2, 1);
    P(c, cx - half, y, M.d, half * 2, 1);
    P(c, cx - half, y, M.m, Math.max(1, half - 1), 1);
  }
  // ring: outline, a three-pixel bevelled metal band, a dark inner line, then the face
  for (let y = -R; y < R; y++) for (let x = -R; x < R; x++) {
    const k = ringOf(R, x, y);
    if (k < 0) continue;
    const s = x + y + 1;
    let col: string;
    if (k === 0) col = M.k;
    else if (k === 1) col = s < 2 ? M.l : M.m;
    else if (k === 2) col = s < -R ? M.l : M.m;
    else if (k === 3) col = s > -2 ? M.d : M.m;
    else if (k === 4) col = M.k;
    else if (charted) col = k === 5 && s < -4 ? `hsl(${hue} 50% 95%)` : `hsl(${hue} 42% 84%)`;
    else col = k === 5 && s < -4 ? '#ebe6da' : '#d2cbbd';
    P(c, cx + x, cy + y, col);
  }
  // the monogram, engraved: dark letter with a light edge below it
  const g = glyphPixels(glyph);
  if (g.length) {
    let x0 = 99, x1 = -1, y0 = 99, y1 = -1;
    for (const [x, y] of g) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const ox = cx - Math.ceil((x1 - x0 + 1) / 2) - x0, oy = cy - Math.ceil((y1 - y0 + 1) / 2) - y0;
    const ink = charted ? `hsl(${hue} 45% 26%)` : '#8f887c', lit = charted ? `hsl(${hue} 50% 96%)` : '#efeae0';
    const on = new Set(g.map(([x, y]) => `${x},${y}`));
    for (const [x, y] of g) if (!on.has(`${x},${y + 1}`)) P(c, ox + x, oy + y + 1, lit);
    for (const [x, y] of g) P(c, ox + x, oy + y, ink);
  }
  // laurels
  if (tier >= 5)
    for (const sd of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 2 + sd * (0.9 + i * 0.45), x = Math.round(cx - 0.5 + Math.cos(a) * (R + 1)), y = Math.round(cy - 0.5 + Math.sin(a) * (R + 1));
        P(c, x - 1, y - 1, '#3f5e22', 3, 3);
        P(c, x, y - 1, '#7fae4a', 1, 2);
        P(c, x - 1, y, '#a8d070', 1, 1);
      }
  // gem
  if (tier >= 6) {
    const g = `hsl(${hue} 70% 58%)`, gl = `hsl(${hue} 80% 78%)`;
    P(c, cx - 1, 0, M.k, 2, 1); P(c, cx - 2, 1, M.k, 4, 1); P(c, cx - 3, 2, M.k, 6, 3);
    P(c, cx - 1, 1, gl, 1, 1); P(c, cx - 2, 2, gl, 2, 1); P(c, cx, 2, g, 2, 1); P(c, cx - 2, 3, g, 4, 1);
  }
  cache.set(id, cv);
  return cv;
}

export type Label = HTMLCanvasElement & { cssW: number; cssH: number };
const labels = new Map<string, Label>();

/** Pixel text with a one-pixel outline, shown at 2x. */
export function textLabel(text: string, font: string, fill: string, stroke: string): Label {
  const key = `${text}:${font}:${fill}:${stroke}`;
  const hit = labels.get(key);
  if (hit) return hit;
  const cv = crop(outlinedText(text, font, fill, stroke)) as Label;
  cv.cssW = cv.width * 2;
  cv.cssH = cv.height * 2;
  labels.set(key, cv);
  return cv;
}

/** A cuisine name for the map. */
export function nameLabel(text: string, hue: number, charted: boolean, small = false): Label {
  return textLabel(text, small ? '8px Galmuri7' : '10px Galmuri9', charted ? '#fffaf0' : '#ebe6dc', charted ? `hsl(${hue} 50% 16%)` : '#5a5650');
}

/** A dish name for the map. */
export function dishLabel(text: string): Label {
  return textLabel(text, '8px Galmuri7', '#4a2a12', '#fff6e0');
}

/** Forget cached labels once the fonts have loaded. */
export function clearLabels(): void {
  labels.clear();
  glyphs.clear();
  cache.clear();
}
