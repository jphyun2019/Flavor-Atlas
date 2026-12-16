// Cuisine map icons: a round pixel badge pinned to the map, engraved with the cuisine's monogram.
// The frame upgrades as the cuisine's stars (from the rules module) go up: wood, copper, silver,
// gold, gold with laurels, radiant gold. Uncharted cuisines show a faded stone badge.
// Pixel art at 36 x 40, shown at 1x or 2x like every other sprite.
import { crop, inDisc, outlinedText, ringOf } from './pix';
import { FLAGS, flagImg, onFlagLoad } from './flags';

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

/* ---------- flag badges ----------
   Drawn smooth at the screen's own resolution (not pixel art), so they stay crisp at every zoom.
   A round pin holding the cuisine's flags (one whole, or split into slices), framed by the tier's
   material. Uncharted cuisines show grey flags inside a thin dark outline only. */

/** Badge size in CSS pixels at scale 1; the anchor is the pin tip. */
export const FBW = 40, FBH = 54, FBAX = 20, FBAY = 51;
export function flagBox(k: number): { w: number; h: number; ax: number; ay: number } {
  return { w: FBW * k, h: FBH * k, ax: FBAX * k, ay: FBAY * k };
}
interface Mat { L: string; M: string; D: string; K: string }
const MAT: Record<string, Mat> = {
  wood: { L: '#c9955e', M: '#8f5d33', D: '#5a371b', K: '#2e1a0c' },
  copper: { L: '#ffd0a8', M: '#e0844a', D: '#9a4520', K: '#4a1e0a' },
  silver: { L: '#ffffff', M: '#c3cad6', D: '#6f7888', K: '#2c313a' },
  gold: { L: '#fff6c0', M: '#f2b632', D: '#a8700f', K: '#4e3206' },
};
const matOf = (tier: number): Mat => MAT[tier <= 1 ? 'wood' : tier === 2 ? 'copper' : tier === 3 ? 'silver' : 'gold'];
const fcache = new Map<string, HTMLCanvasElement>();
onFlagLoad(() => fcache.clear());

/** A five-pointed star path. */
function starPath(c: CanvasRenderingContext2D, x: number, y: number, rr: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? rr * 0.45 : rr;
    c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath();
}

/** Tier 0 uncharted; 1 wood (charted); 2 copper (1 star); 3 silver; 4 gold; 5 gold with laurels; 6 radiant. */
export function flagBadge(id: string, tier: number, k = 1): HTMLCanvasElement {
  const dpr = Math.min(2, window.devicePixelRatio || 1), s = k * dpr, key = `${id}:${tier}:${s}`;
  const hit = fcache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(FBW * s); cv.height = Math.ceil(FBH * s);
  const c = cv.getContext('2d')!;
  c.scale(s, s);
  const cx = 20, cy = 23, charted = tier > 0, R = charted ? 16.5 : 14, r = charted ? 11.5 : 13;
  const m = matOf(tier), TAU = Math.PI * 2;
  const ringPath = () => { c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.arc(cx, cy, r, 0, TAU, true); };

  // radiant: soft sunburst behind everything
  if (tier >= 6) {
    c.save();
    c.translate(cx, cy);
    for (let i = 0; i < 12; i++) {
      c.rotate(TAU / 12);
      const g = c.createLinearGradient(0, 0, 0, -R - 8);
      g.addColorStop(0, 'rgba(255,214,90,.0)'); g.addColorStop(0.55, 'rgba(255,214,90,.75)'); g.addColorStop(1, 'rgba(255,214,90,0)');
      c.fillStyle = g;
      c.beginPath(); c.moveTo(-2.4, 0); c.lineTo(0, -R - 8); c.lineTo(2.4, 0); c.fill();
    }
    c.restore();
  }
  // ground shadow
  c.fillStyle = 'rgba(20,12,4,.32)';
  c.beginPath(); c.ellipse(cx, FBAY + 0.5, 5.5, 1.8, 0, 0, TAU); c.fill();

  // pin tip, with a ridge down the middle lit on the left
  const tip = () => { c.beginPath(); c.moveTo(cx - 7, cy + R - 5); c.quadraticCurveTo(cx - 2, cy + R + 4, cx, FBAY); c.quadraticCurveTo(cx + 2, cy + R + 4, cx + 7, cy + R - 5); c.closePath(); };
  tip();
  if (charted) {
    const g = c.createLinearGradient(cx - 7, 0, cx + 7, 0);
    g.addColorStop(0, m.L); g.addColorStop(0.5, m.M); g.addColorStop(1, m.D);
    c.fillStyle = g;
  } else c.fillStyle = '#4a4744';
  c.fill(); c.lineWidth = 1; c.strokeStyle = charted ? m.K : '#1e1c1a'; c.stroke();
  if (charted) { c.beginPath(); c.moveTo(cx, cy + R); c.lineTo(cx, FBAY - 1.5); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 0.7; c.stroke(); }

  if (charted) {
    // laurel wreath behind the ring
    if (tier >= 5) {
      for (const sd of [-1, 1]) {
        c.strokeStyle = '#3c5a1a'; c.lineWidth = 1;
        c.beginPath(); c.arc(cx, cy, R + 1.5, Math.PI / 2 + sd * 0.5, Math.PI / 2 + sd * 2.5, sd < 0); c.stroke();
        for (let i = 0; i < 6; i++) {
          const a = Math.PI / 2 + sd * (0.65 + i * 0.36), x = cx + Math.cos(a) * (R + 2.2), y = cy + Math.sin(a) * (R + 2.2);
          c.beginPath(); c.ellipse(x, y, 3.4, 1.5, a + sd * 1.1, 0, TAU);
          c.fillStyle = i % 2 ? '#6f9e34' : '#88b84a'; c.fill(); c.strokeStyle = '#2f4a14'; c.lineWidth = 0.6; c.stroke();
        }
      }
    }
    // ring body: metal or wood, lit from the upper left
    ringPath();
    const g = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    g.addColorStop(0, m.L); g.addColorStop(0.42, m.M); g.addColorStop(1, m.D);
    c.fillStyle = g; c.fill('evenodd');
    c.save(); ringPath(); c.clip('evenodd');
    if (tier === 1) {
      // wood: grain rings and two knots, matte
      c.strokeStyle = 'rgba(46,26,12,.45)'; c.lineWidth = 0.6;
      for (const [rr, a0, a1] of [[15.2, 0.3, 2.4], [14.1, 2.9, 5.1], [13.0, 4.4, 6.6], [12.4, 1.1, 3.0], [15.6, 3.6, 5.6]] as const) { c.beginPath(); c.arc(cx, cy, rr, a0, a1); c.stroke(); }
      for (const a of [0.9, 4.2]) { const x = cx + Math.cos(a) * 14, y = cy + Math.sin(a) * 14; c.fillStyle = '#4a2c14'; c.beginPath(); c.ellipse(x, y, 1.6, 1, a, 0, TAU); c.fill(); }
    } else if (tier === 2) {
      // copper: hammered dimples and green patina low on the right
      for (let i = 0; i < 18; i++) { const a = i * 0.349 + 0.2, rr = 13.2 + (i % 3) * 1.1, x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr; c.fillStyle = 'rgba(255,230,200,.35)'; c.beginPath(); c.arc(x - 0.3, y - 0.3, 0.6, 0, TAU); c.fill(); c.fillStyle = 'rgba(90,30,8,.35)'; c.beginPath(); c.arc(x + 0.3, y + 0.3, 0.6, 0, TAU); c.fill(); }
      for (const [a, rr, z] of [[0.5, 15, 1.8], [0.9, 12.8, 1.3], [1.3, 15.3, 1.2], [5.9, 13.5, 1.1]] as const) { c.fillStyle = 'rgba(64,170,140,.7)'; c.beginPath(); c.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, z, 0, TAU); c.fill(); }
    } else if (tier === 3) {
      // silver: engraved ticks all round
      c.strokeStyle = 'rgba(44,49,58,.55)'; c.lineWidth = 0.6;
      for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU; c.beginPath(); c.moveTo(cx + Math.cos(a) * (r + 1.2), cy + Math.sin(a) * (r + 1.2)); c.lineTo(cx + Math.cos(a) * (r + (i % 4 ? 2.4 : 3.6)), cy + Math.sin(a) * (r + (i % 4 ? 2.4 : 3.6))); c.stroke(); }
    } else {
      // gold: a beaded band
      for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, x = cx + Math.cos(a) * ((R + r) / 2), y = cy + Math.sin(a) * ((R + r) / 2); c.fillStyle = m.D; c.beginPath(); c.arc(x + 0.35, y + 0.35, 1.25, 0, TAU); c.fill(); c.fillStyle = m.L; c.beginPath(); c.arc(x - 0.2, y - 0.2, 1, 0, TAU); c.fill(); }
    }
    c.restore();
    // rivets at the four corners for metals
    if (tier >= 2 && tier <= 3) for (const a of [0.785, 2.356, 3.927, 5.498]) { const x = cx + Math.cos(a) * ((R + r) / 2), y = cy + Math.sin(a) * ((R + r) / 2); c.fillStyle = m.K; c.beginPath(); c.arc(x + 0.3, y + 0.4, 1.4, 0, TAU); c.fill(); c.fillStyle = m.M; c.beginPath(); c.arc(x, y, 1.2, 0, TAU); c.fill(); c.fillStyle = m.L; c.beginPath(); c.arc(x - 0.4, y - 0.4, 0.5, 0, TAU); c.fill(); }
    // shine along the upper left, edges
    c.beginPath(); c.arc(cx, cy, R - 0.9, Math.PI * 1.05, Math.PI * 1.6); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 0.9; c.stroke();
    c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.strokeStyle = m.K; c.lineWidth = 1.1; c.stroke();
    c.beginPath(); c.arc(cx, cy, r + 0.5, 0, TAU); c.strokeStyle = m.K; c.lineWidth = 1.4; c.stroke();
  }

  // flags behind glass
  const codes = FLAGS[id] ?? [], ims = codes.map(flagImg);
  c.save();
  c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip();
  c.fillStyle = '#ddd'; c.fillRect(cx - r, cy - r, r * 2, r * 2);
  if (!charted) c.filter = 'grayscale(1) brightness(.9)';
  const n = ims.length, x0 = cx - r, y0 = cy - r, S = r * 2;
  ims.forEach((im, i) => {
    if (!im) return;
    if (n <= 1) c.drawImage(im, x0, y0, S, S);
    else if (n === 4) c.drawImage(im, x0 + (i % 2) * r, y0 + Math.floor(i / 2) * r, r, r);
    else { const w = S / n; c.drawImage(im, im.width * (0.5 - 0.5 / n), 0, im.width / n, im.height, x0 + i * w, y0, w, S); }
  });
  c.filter = 'none';
  c.strokeStyle = 'rgba(20,14,8,.55)'; c.lineWidth = 0.8;
  c.beginPath();
  if (n === 4) { c.moveTo(cx, y0); c.lineTo(cx, y0 + S); c.moveTo(x0, cy); c.lineTo(x0 + S, cy); }
  else for (let i = 1; i < n; i++) { const x = x0 + (S / n) * i; c.moveTo(x, y0); c.lineTo(x, y0 + S); }
  c.stroke();
  // inner shadow under the rim, then a glass glint
  const sh = c.createRadialGradient(cx, cy, r - 3, cx, cy, r);
  sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.35)');
  c.fillStyle = sh; c.fillRect(x0, y0, S, S);
  c.beginPath(); c.ellipse(cx - r * 0.35, cy - r * 0.45, r * 0.55, r * 0.22, -0.6, 0, TAU); c.fillStyle = 'rgba(255,255,255,.28)'; c.fill();
  c.restore();
  if (!charted) { c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.lineWidth = 1.4; c.strokeStyle = '#1e1c1a'; c.stroke(); }

  // radiant: a cut gem set at the top of the ring
  if (tier >= 6) {
    const gx = cx, gy = cy + R - 0.5;   // hangs where the ring meets the tip
    c.beginPath(); c.moveTo(gx, gy - 3.2); c.lineTo(gx + 3, gy); c.lineTo(gx, gy + 3.2); c.lineTo(gx - 3, gy); c.closePath();
    c.fillStyle = '#e0465a'; c.fill(); c.strokeStyle = '#5a0e18'; c.lineWidth = 0.8; c.stroke();
    c.beginPath(); c.moveTo(gx, gy - 3.2); c.lineTo(gx - 3, gy); c.lineTo(gx, gy); c.closePath(); c.fillStyle = '#ffb0bc'; c.fill();
  }
  // earned stars only, fanned over the top of the badge
  const earned = Math.max(0, tier - 1);
  for (let i = 0; i < earned; i++) {
    const a = -Math.PI / 2 + (i - (earned - 1) / 2) * 0.36, x = cx + Math.cos(a) * (R + 0.5), y = cy + Math.sin(a) * (R + 0.5);
    starPath(c, x, y, 3.6); c.fillStyle = '#ffd23a'; c.fill(); c.lineWidth = 0.9; c.strokeStyle = '#6a4206'; c.stroke();
    starPath(c, x - 0.5, y - 0.5, 1.4); c.fillStyle = '#fff6c4'; c.fill();
  }
  fcache.set(key, cv);
  return cv;
}
