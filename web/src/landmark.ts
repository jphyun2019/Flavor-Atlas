// Cuisine map icons: a round badge pinned to the map, showing the cuisine's most-cooked dish.
// The frame upgrades with stars (wood, copper, silver, gold, gold with laurels, radiant gold),
// and five star pips sit on the bottom of the ring. Uncharted cuisines show a faded stone badge.
// Drawn smooth at device resolution; only the dish sprite inside stays pixel art.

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

/** Layout of a badge of diameter D, in CSS pixels. The anchor (ax, ay) is the pin's tip. */
export function badgeBox(D: number): { w: number; h: number; ax: number; ay: number } {
  const pad = Math.round(D * 0.28), tip = Math.round(D * 0.22);
  return { w: D + pad * 2, h: pad + D + tip + 4, ax: (D + pad * 2) / 2, ay: pad + D + tip };
}

const dprNow = () => Math.max(1, Math.min(3, window.devicePixelRatio || 1));

function starPath(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
}

function leaf(c: CanvasRenderingContext2D, x: number, y: number, a: number, s: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.beginPath();
  c.ellipse(0, 0, s, s * 0.42, 0, 0, Math.PI * 2);
  c.fillStyle = '#7fae4a';
  c.fill();
  c.lineWidth = 1;
  c.strokeStyle = '#3f5e22';
  c.stroke();
  c.restore();
}

const cache = new Map<string, HTMLCanvasElement>();

/**
 * A badge canvas at device resolution. `spr` is the 24 x 24 dish sprite to show inside, or null.
 * Draw it at badgeBox(D).w x .h CSS pixels.
 */
export function badge(hue: number, tier: number, spr: HTMLCanvasElement | null, D: number, key = ''): HTMLCanvasElement {
  const dpr = dprNow(), id = `${hue}:${tier}:${D}:${dpr}:${key}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const B = badgeBox(D), cv = document.createElement('canvas');
  cv.width = Math.round(B.w * dpr);
  cv.height = Math.round(B.h * dpr);
  const c = cv.getContext('2d')!;
  c.scale(dpr, dpr);
  const M = MATERIALS[tier], R = D / 2, cx = B.w / 2, cy = B.ay - Math.round(D * 0.22) - R * 0.82;
  const lw = Math.max(1.5, D / 26), charted = tier > 0;

  // ground shadow under the pin tip
  c.fillStyle = 'rgba(20,14,6,.3)';
  c.beginPath();
  c.ellipse(cx, B.ay, R * 0.4, R * 0.12, 0, 0, Math.PI * 2);
  c.fill();

  if (tier >= 6) {
    const g = c.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 1.5);
    g.addColorStop(0, 'rgba(255,226,120,.75)');
    g.addColorStop(1, 'rgba(255,226,120,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, R * 1.5, 0, Math.PI * 2);
    c.fill();
  }
  if (tier >= 5)
    for (const side of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const a = Math.PI / 2 + side * (0.75 + i * 0.36), r = R + D * 0.1;
        leaf(c, cx + Math.cos(a) * r, cy + Math.sin(a) * r, a + Math.PI / 2, D * 0.11);
      }

  // pin tip
  c.beginPath();
  c.moveTo(cx - R * 0.4, cy + R * 0.75);
  c.lineTo(cx, B.ay);
  c.lineTo(cx + R * 0.4, cy + R * 0.75);
  c.closePath();
  c.fillStyle = M.d;
  c.fill();
  c.lineWidth = lw;
  c.strokeStyle = M.k;
  c.lineJoin = 'round';
  c.stroke();

  // the ring, lit from the upper left
  const ring = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  ring.addColorStop(0, M.l);
  ring.addColorStop(0.45, M.m);
  ring.addColorStop(1, M.d);
  c.beginPath();
  c.arc(cx, cy, R, 0, Math.PI * 2);
  c.fillStyle = ring;
  c.fill();
  c.stroke();

  // inner disc in the cuisine's colour
  const ri = R - Math.max(3.5, D * 0.12);
  const disc = c.createRadialGradient(cx - ri * 0.3, cy - ri * 0.35, ri * 0.1, cx, cy, ri);
  disc.addColorStop(0, charted ? `hsl(${hue} 45% 93%)` : '#e6e0d4');
  disc.addColorStop(1, charted ? `hsl(${hue} 42% 72%)` : '#bdb5a6');
  c.beginPath();
  c.arc(cx, cy, ri, 0, Math.PI * 2);
  c.fillStyle = disc;
  c.fill();
  c.lineWidth = Math.max(1.5, D / 30);
  c.strokeStyle = charted ? `hsl(${hue} 45% 30%)` : M.k;
  c.stroke();

  if (spr && charted) {
    const s = Math.max(24, Math.floor((ri * 2 * 0.95) / 12) * 12);
    c.save();
    c.beginPath();
    c.arc(cx, cy, ri - 1, 0, Math.PI * 2);
    c.clip();
    c.imageSmoothingEnabled = false;
    c.drawImage(spr, Math.round(cx - s / 2), Math.round(cy - s / 2), s, s);
    c.restore();
  } else {
    c.strokeStyle = 'rgba(90,80,70,.5)';
    c.lineWidth = Math.max(1.5, D / 22);
    c.beginPath();
    c.arc(cx, cy - ri * 0.15, ri * 0.48, 0.05 * Math.PI, 0.95 * Math.PI);
    c.closePath();
    c.stroke();
  }

  if (tier >= 6) {
    c.beginPath();
    c.moveTo(cx, cy - R - D * 0.13);
    c.lineTo(cx + D * 0.09, cy - R + D * 0.01);
    c.lineTo(cx, cy - R + D * 0.11);
    c.lineTo(cx - D * 0.09, cy - R + D * 0.01);
    c.closePath();
    c.fillStyle = `hsl(${hue} 75% 62%)`;
    c.fill();
    c.lineWidth = lw * 0.8;
    c.strokeStyle = GOLD.k;
    c.stroke();
  }

  // five star pips across the bottom of the ring
  if (charted) {
    const stars = tier - 1, sr = Math.max(3.4, D * 0.085);
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 2 + (2 - i) * 0.42, x = cx + Math.cos(a) * (R - 1), y = cy + Math.sin(a) * (R - 1);
      starPath(c, x, y, sr);
      c.fillStyle = i < stars ? '#ffd23a' : '#6b5644';
      c.fill();
      c.lineWidth = Math.max(1, D / 40);
      c.strokeStyle = '#3a2410';
      c.stroke();
    }
  }
  cache.set(id, cv);
  return cv;
}

export type Label = HTMLCanvasElement & { cssW: number; cssH: number };
const labels = new Map<string, Label>();

/** Outlined text at device resolution, cached. */
export function textLabel(text: string, font: string, size: number, fill: string, stroke: string): Label {
  const dpr = dprNow(), key = `${text}:${font}:${fill}:${stroke}:${dpr}`;
  const hit = labels.get(key);
  if (hit) return hit;
  const m = document.createElement('canvas').getContext('2d')!;
  m.font = font;
  const w = Math.ceil(m.measureText(text).width) + 8, h = size + 8;
  const cv = document.createElement('canvas') as Label;
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  cv.cssW = w;
  cv.cssH = h;
  const c = cv.getContext('2d')!;
  c.scale(dpr, dpr);
  c.font = font;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineWidth = 4;
  c.strokeStyle = stroke;
  c.strokeText(text, w / 2, h / 2 + 1);
  c.fillStyle = fill;
  c.fillText(text, w / 2, h / 2 + 1);
  labels.set(key, cv);
  return cv;
}

/** A cuisine name for the map. */
export function nameLabel(text: string, hue: number, charted: boolean, small = false): Label {
  const size = small ? 13 : 16;
  return textLabel(text, `${small ? 500 : 800} ${size}px 'Alegreya Sans', sans-serif`, size,
    charted ? '#fffaf0' : '#ebe6dc', charted ? `hsl(${hue} 50% 16%)` : 'rgba(60,56,50,.85)');
}

/** A dish name for the map. */
export function dishLabel(text: string): Label {
  return textLabel(text, "700 13px 'Alegreya Sans', sans-serif", 13, '#2c2116', 'rgba(255,250,239,.92)');
}

/** Forget cached labels once the fonts have loaded. */
export function clearLabels(): void {
  labels.clear();
}
