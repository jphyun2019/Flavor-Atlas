// Cuisine landmarks: a round stone dais with five sockets on its front wall, and a marker on it
// that grows as the cuisine earns stars (cairn, brazier, banner pillar, lantern court, roofed
// shrine, gilded shrine). Drawn once per cuisine and tier, then stamped onto the map at UI scale.
import { canvas, crop, outlinedText, put, type Ctx } from './pix';

export const LW = 44, LH = 62;
/** Where the centre of the dais top sits inside the landmark canvas. */
export const BASE_X = 22, BASE_Y = 50;

const STONE = { k: '#38343e', d: '#625e6c', m: '#8c8796', l: '#b4aebd', h: '#d8d3df' };
const MOSS = { d: '#4e6a3a', m: '#6e8f4a' };
const WOOD = { k: '#2e1c10', d: '#58351f', m: '#7a4e2a', l: '#a8744a' };
const GOLDT = { k: '#5a3d12', d: '#c98a1a', m: '#f2b632', l: '#ffd86a', h: '#fff4c0' };

const hueTones = (h: number) => ({
  k: `hsl(${h} 55% 16%)`, d: `hsl(${h} 55% 30%)`, m: `hsl(${h} 58% 43%)`, l: `hsl(${h} 62% 56%)`, h: `hsl(${h} 70% 72%)`,
});

/** A round stone dais: lit top, a dark front wall, five sockets on the wall lit per star. */
function dais(c: Ctx, stars: number, charted: boolean, gilt: boolean): void {
  const rx = 19, ry = 6.5, cx = BASE_X, cy = BASE_Y, wall = 4;
  const S = STONE;
  // front wall first (an ellipse shifted down), then the top over it
  for (let y = -8; y <= 8 + wall; y++)
    for (let x = -20; x <= 20; x++) {
      const eTop = Math.hypot((x + 0.5) / rx, (y + 0.5) / ry);
      let inWall = false;
      for (let k = 1; k <= wall; k++) if (Math.hypot((x + 0.5) / rx, (y - k + 0.5) / ry) <= 1 && y >= 0) inWall = true;
      if (eTop <= 1) {
        let col: string;
        if (eTop > 0.9) col = S.k;
        else if (eTop > 0.78) col = y < -1 ? (x < 2 ? S.h : S.l) : S.m;
        else col = y < -2 && x < 0 ? S.l : S.m;
        // paving joints on the top, on a fixed pattern
        if (eTop <= 0.78 && eTop > 0.2 && ((x + 40) % 7 === 0 || (y + 40) % 4 === 0) && (x + y * 3 + 40) % 3 !== 0) col = S.d;
        if (eTop <= 0.78 && charted && gilt && eTop > 0.62) col = GOLDT.l;
        put(c, cx + x, cy + y, col);
      } else if (inWall) {
        const bottom = Math.hypot((x + 0.5) / rx, (y - wall - 0.5) / ry) > 1;
        const col = x <= -rx + 1 || x >= rx - 2 || bottom ? S.k : (x + 40) % 6 === 0 ? S.k : x < -10 ? S.m : S.d;
        put(c, cx + x, cy + y, col);
      }
    }
  if (!charted) {
    // moss on an unlit dais
    for (const [x, y] of [[-14, 1], [-13, 1], [-12, 2], [9, 3], [10, 3], [11, 2], [-3, 5], [-2, 5]]) put(c, cx + x, cy + y, MOSS.m);
    for (const [x, y] of [[-14, 2], [10, 4], [-2, 6]]) put(c, cx + x, cy + y, MOSS.d);
  }
  // five sockets on the front wall
  for (let i = 0; i < 5; i++) {
    const sx = cx - 13 + i * 6, sy = cy + Math.round(ry * Math.sqrt(1 - ((sx - cx + 0.5) / rx) ** 2)) + 1;
    const on = i < stars;
    put(c, sx - 1, sy - 1, S.k, 4, 4);
    put(c, sx, sy, on ? '#ffc93a' : '#4a4652', 2, 2);
    if (on) put(c, sx, sy, '#fff4c0');
  }
}

function stonePillar(c: Ctx, cx: number, base: number, w: number, h: number, gilt = false): void {
  const x0 = cx - Math.floor(w / 2), top = base - h;
  for (let y = top; y < base; y++)
    for (let i = 0; i < w; i++) {
      const row = y - top;
      let col = i === 0 || i === w - 1 ? STONE.k : i <= 1 ? STONE.h : i <= 2 ? STONE.l : i >= w - 3 ? STONE.d : STONE.m;
      if (row === 0) col = STONE.k;
      else if (row % 7 === 0 && i > 0 && i < w - 1) col = STONE.d;
      else if (i > 2 && i < w - 3 && row % 7 !== 0 && i === (Math.floor(row / 7) % 2 ? 3 : w - 4)) col = STONE.d;
      if (gilt && (i === 1 || i === w - 2) && row > 0) col = GOLDT.m;
      put(c, x0 + i, y, col);
    }
}

function capital(c: Ctx, cx: number, y: number, w: number, gilt = false): void {
  const x0 = cx - Math.floor(w / 2) - 2, ww = w + 4;
  put(c, x0, y, STONE.k, ww, 4);
  put(c, x0 + 1, y + 1, gilt ? GOLDT.l : STONE.h, ww - 2, 1);
  put(c, x0 + 1, y + 2, gilt ? GOLDT.d : STONE.d, ww - 2, 1);
}

function cloth(c: Ctx, cx: number, y: number, w: number, h: number, hue: number, gilt: boolean): void {
  const T = hueTones(hue), x0 = cx - Math.floor(w / 2);
  for (let j = 0; j < h; j++) {
    const notch = j >= h - 3 ? j - (h - 3) : -1;
    for (let i = 0; i < w; i++) {
      const mid = Math.abs(i - (w - 1) / 2);
      if (notch >= 0 && mid < notch) continue;
      let col = i === 0 || i === w - 1 || (notch >= 0 && mid < notch + 1) || j === h - 1 ? T.k : i === 1 ? T.l : i === w - 2 ? T.d : T.m;
      if (gilt && (i === 1 || i === w - 2) && notch < 0) col = GOLDT.m;
      put(c, x0 + i, y + j, col);
    }
  }
  // emblem: a small steaming bowl
  const ey = y + Math.floor(h / 2) - 2, e = gilt ? GOLDT.h : T.h;
  put(c, cx - 2, ey + 1, e, 4, 1);
  put(c, cx - 1, ey + 2, e, 2, 1);
  put(c, cx - 1, ey - 1, e);
  put(c, cx, ey - 2, e);
}

function lantern(c: Ctx, cx: number, y: number): void {
  put(c, cx - 2, y, WOOD.k, 5, 1);
  put(c, cx - 3, y + 1, WOOD.k, 7, 6);
  put(c, cx - 2, y + 2, '#ffd36b', 5, 4);
  put(c, cx - 1, y + 2, '#fff3c2', 2, 2);
  put(c, cx - 2, y + 5, '#f2a93a', 5, 1);
  put(c, cx - 2, y + 7, WOOD.k, 5, 1);
}

/** A stone brazier bowl with a flame. */
function brazier(c: Ctx, cx: number, y: number, big = false): void {
  const w = big ? 12 : 10, x0 = cx - w / 2;
  put(c, x0, y, STONE.k, w, 4);
  put(c, x0 + 1, y + 1, STONE.l, w - 2, 1);
  put(c, x0 + 1, y + 2, STONE.d, w - 2, 1);
  put(c, x0 + 2, y + 4, STONE.k, w - 4, 1);
  // flame: three tongues, light from the core
  const F = [[0, -1, 4], [-2, -3, 3], [1, -4, 4], [-1, -6, 3], [0, -8, 2]];
  for (const [dx, dy, ww] of F) put(c, cx + dx - 2, y + dy, '#e8682a', ww + 1, 2);
  put(c, cx - 2, y - 2, '#ffb43a', 4, 2);
  put(c, cx - 1, y - 4, '#ffb43a', 2, 2);
  put(c, cx - 1, y - 1, '#fff1b0', 2, 1);
}

function glow(c: Ctx, cx: number, cy: number, r: number, a: number): void {
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y * 1.2);
      if (d > r) continue;
      // banded, not smooth: three steps of light
      const t = d / r, al = t < 0.4 ? a : t < 0.7 ? a * 0.6 : a * 0.3;
      c.fillStyle = `rgba(255,220,120,${al.toFixed(3)})`;
      c.fillRect(cx + x, cy + y, 1, 1);
    }
}

function roof(c: Ctx, cx: number, y: number, w: number, gold: boolean, hue: number): void {
  const T = gold ? GOLDT : hueTones(hue);
  const rows = 6;
  for (let j = 0; j < rows; j++) {
    const half = Math.floor(w / 2) - 3 + j * 2 + (j === rows - 1 ? 1 : 0), x0 = cx - half;
    for (let i = 0; i <= half * 2; i++) {
      let col = j === 0 || i === 0 || i === half * 2 ? T.k : j === 1 ? T.l : j === rows - 1 ? T.d : (i + j) % 4 === 0 ? T.d : T.m;
      if (j === rows - 1 && (i < 2 || i > half * 2 - 2)) col = T.k;
      put(c, x0 + i, y + j, col);
    }
  }
  // upturned eaves and a finial
  const half = Math.floor(w / 2) - 3 + (rows - 1) * 2 + 1;
  put(c, cx - half - 1, y + rows - 3, T.k, 1, 2);
  put(c, cx + half + 1, y + rows - 3, T.k, 1, 2);
  put(c, cx - 1, y - 3, T.k, 3, 3);
  put(c, cx, y - 2, gold ? GOLDT.h : T.l, 1, 1);
}

/** A small post on the dais rim holding a lantern. */
function sidePost(c: Ctx, x: number, base: number): void {
  put(c, x - 1, base - 10, STONE.k, 3, 10);
  put(c, x, base - 9, STONE.l, 1, 9);
  lantern(c, x, base - 18);
}

/** Tier 0 is uncharted; tiers 1 to 6 are charted with 0 to 5 stars. */
export function tierOf(charted: boolean, stars: number): number {
  return charted ? 1 + stars : 0;
}

const cache = new Map<string, HTMLCanvasElement>();

export function landmark(hue: number, tier: number): HTMLCanvasElement {
  const key = `${hue}:${tier}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const { cv, c } = canvas(LW, LH);
  const cx = BASE_X, base = BASE_Y;
  const stars = Math.max(0, tier - 1);
  if (tier >= 6) glow(c, cx, base - 26, 20, 0.5);
  else if (tier >= 4) glow(c, cx, base - 24, 12, 0.35);
  dais(c, stars, tier > 0, tier >= 6);
  switch (tier) {
    case 0: // an empty dais with a fallen stone
      put(c, cx - 4, base - 3, STONE.k, 8, 4);
      put(c, cx - 3, base - 2, STONE.l, 6, 1);
      put(c, cx - 3, base - 1, STONE.d, 6, 1);
      break;
    case 1: // a cairn of three stones with a pennant
      put(c, cx - 5, base - 4, STONE.k, 10, 5); put(c, cx - 4, base - 3, STONE.l, 8, 1); put(c, cx - 4, base - 2, STONE.m, 8, 2);
      put(c, cx - 4, base - 8, STONE.k, 8, 4); put(c, cx - 3, base - 7, STONE.h, 6, 1); put(c, cx - 3, base - 6, STONE.m, 6, 1);
      put(c, cx - 2, base - 11, STONE.k, 5, 3); put(c, cx - 1, base - 10, STONE.l, 3, 1);
      put(c, cx + 1, base - 22, WOOD.k, 1, 11);
      cloth(c, cx + 5, base - 22, 7, 6, hue, false);
      break;
    case 2: // a stone plinth with a lit brazier
      stonePillar(c, cx, base, 8, 9);
      brazier(c, cx, base - 13);
      break;
    case 3: // pillar with a banner and a brazier on top
      stonePillar(c, cx, base, 10, 20);
      capital(c, cx, base - 23, 10);
      cloth(c, cx, base - 19, 8, 13, hue, false);
      brazier(c, cx, base - 27);
      break;
    case 4: // pillar, banner, brazier, two lantern posts on the rim
      sidePost(c, cx - 14, base + 1);
      sidePost(c, cx + 14, base + 1);
      stonePillar(c, cx, base, 10, 24);
      capital(c, cx, base - 27, 10);
      cloth(c, cx, base - 23, 8, 15, hue, false);
      brazier(c, cx, base - 31, true);
      break;
    case 5: // a roofed shrine
      sidePost(c, cx - 14, base + 1);
      sidePost(c, cx + 14, base + 1);
      stonePillar(c, cx, base, 12, 26);
      capital(c, cx, base - 29, 12);
      cloth(c, cx, base - 25, 10, 16, hue, false);
      for (const dx of [-6, 5]) { put(c, cx + dx, base - 37, STONE.k, 2, 8); put(c, cx + dx, base - 37, STONE.l, 1, 8); }
      lantern(c, cx, base - 37);
      roof(c, cx, base - 42, 16, false, hue);
      break;
    default: // five stars: the gilded shrine
      sidePost(c, cx - 14, base + 1);
      sidePost(c, cx + 14, base + 1);
      stonePillar(c, cx, base, 12, 26, true);
      capital(c, cx, base - 29, 12, true);
      cloth(c, cx, base - 25, 10, 16, hue, true);
      for (const dx of [-6, 5]) { put(c, cx + dx, base - 37, GOLDT.k, 2, 8); put(c, cx + dx, base - 37, GOLDT.m, 1, 8); }
      lantern(c, cx, base - 37);
      roof(c, cx, base - 42, 18, true, hue);
      break;
  }
  cache.set(key, cv);
  return cv;
}

const labels = new Map<string, HTMLCanvasElement>();

/** Outlined pixel name label for a cuisine, cached. */
export function nameLabel(text: string, hue: number, charted: boolean, small = false): HTMLCanvasElement {
  const key = `${text}:${hue}:${charted}:${small}`;
  const hit = labels.get(key);
  if (hit) return hit;
  const cv = charted
    ? outlinedText(text, small ? '10px Galmuri9' : 'bold 12px Galmuri11', '#fffaf0', `hsl(${hue} 55% 18%)`)
    : outlinedText(text, '10px Galmuri9', '#f6f1e6', '#5a5650');
  labels.set(key, crop(cv));
  return labels.get(key)!;
}

/** Forget cached text once the pixel fonts have loaded. */
export function clearLabels(): void {
  labels.clear();
}
