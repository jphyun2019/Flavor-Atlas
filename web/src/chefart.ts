// The chef, what they can wear, their home on the map and the frames around their icon, as pixel
// grids. Same rules as shopart.ts: light from the upper left, outlines in the material's darkest tone.
import { Art, BLUE, CLOTH, OAK, RED, STRAW, WOOD, ink, over, tones, type Grid } from './shopart';

const put = (g: Art, a: Art): void => over(g, a.line(ink));
const LEAF = { a: '#a8dc6c', b: '#5ca048', c: '#3c7a3c' };
const GOLD = { a: '#ffe890', b: '#ffc83a', c: '#d08a1c' };
const STONE = { a: '#d8d4cc', b: '#aca69c', c: '#80796f' };
const SLATE = { a: '#f08a62', b: '#cc4c38', c: '#9c3230' };
tones('#22482a', LEAF.a, LEAF.b, LEAF.c);
tones('#7a4210', GOLD.a, GOLD.b, GOLD.c);
tones('#443e3a', STONE.a, STONE.b, STONE.c);
tones('#541a1c', SLATE.a, SLATE.b, SLATE.c);

/* ---------- home ---------- */
const smoke = (g: Art, x: number, y: number, f: number): void => {
  const puffs = [[[0, 0, 2], [1, -4, 3]], [[0, -1, 2], [2, -5, 3]], [[1, -2, 3], [2, -6, 2]], [[1, -3, 3], [3, -7, 1]]][f % 4];
  for (const [dx, dy, n] of puffs) g.p(x + dx, y + dy, '#ffffff', n, 2).p(x + dx, y + dy + 2, '#d4dce8', Math.max(1, n - 1));
};
const flowers = (g: Art, x: number, y: number, n: number): void => {
  for (let i = 0; i < n; i++) g.p(x + i * 2, y, ['#f878a8', '#ffd84a', '#ffffff'][i % 3], 1).p(x + i * 2, y + 1, LEAF.b).p(x + i * 2 + 1, y + 1, LEAF.c);
};
/** A canvas tent with a pot over a campfire. */
function tent(f: number): Grid {
  const W = 40, H = 28, g = new Art(W, H), t = new Art(W, H);
  t.p(13, 1, OAK.b, 1, 5).p(14, 1, RED.b, 5, 2).p(14, 2, RED.c, 3, 2);
  for (let j = 0; j < 19; j++) { const h = 1 + Math.round(j * 0.62); for (let x = -h; x <= h; x++) t.p(13 + x, 5 + j, Math.floor((x + 60 + (x < 0 ? 0 : 1)) / 4) % 2 ? (x < 0 ? RED.a : RED.b) : x < -1 ? CLOTH.a : x > 6 ? CLOTH.c : CLOTH.b); }
  // the open flap shows a bedroll and a lamp
  for (let j = 0; j < 12; j++) { const h = Math.round(j * 0.42); t.p(13 - h, 12 + j, j < 3 ? '#4a2c1c' : '#3a2216', h * 2 + 1); }
  t.p(10, 21, BLUE.b, 6, 2).p(10, 21, CLOTH.a, 2).p(13, 16, GOLD.b, 1, 2);
  put(g, t);
  g.p(3, 24, OAK.d).p(23, 24, OAK.d);
  const fire = new Art(W, H).p(28, 14, OAK.b, 1, 10).p(36, 14, OAK.b, 1, 10).p(28, 13, OAK.a, 9).p(32, 14, '#5a6474').p(30, 15, '#6a7488', 5, 4).p(30, 15, '#98a4b8', 1, 3).p(29, 15, '#98a4b8', 7);
  tones('#22283a', '#6a7488', '#98a4b8', '#5a6474');
  put(g, fire);
  g.p(29, 24, OAK.c, 7, 1).p(30, 25, OAK.a, 5, 1);
  g.p(30, 21 - (f % 2), '#ffa030', 5, 3 + (f % 2)).p(31, 22 - (f % 2), '#ffe060', 3, 2).p(f % 2 ? 31 : 33, 19, '#ffa030', 1, 2);
  smoke(g, 31, 9, f);
  return g;
}
const thatch = (a: Art, cx: number, y: number, rows: number, h0: number, slope: number, p: { a: string; b: string; c: string }): void => {
  for (let j = 0; j < rows; j++) { const h = h0 + Math.round(j * slope); for (let x = -h; x <= h; x++) a.p(cx + x, y + j, j === rows - 1 || (j % 4 === 3 && (x + j) % 5 < 3) ? p.c : j < 2 || x < -h + 3 || (j % 4 === 0 && (x + j * 2 + 60) % 6 < 2) ? p.a : p.b); }
};
const pane = (a: Art, x: number, y: number, w = 4, h = 4): void => { a.p(x - 1, y - 1, OAK.b, w + 2, h + 2).p(x, y, '#ffe8a0', w, h).p(x, y, '#fff8e0', w >> 1, 1).p(x + (w >> 1), y, OAK.b, 1, h); };
/** A thatched cottage with a flower bed. */
function cottage(f: number): Grid {
  const W = 40, H = 36, g = new Art(W, H);
  put(g, new Art(W, H).p(27, 7, STONE.b, 5, 10).p(27, 7, STONE.a, 2, 9).p(26, 6, STONE.a, 7, 2).p(29, 11, STONE.c, 2).p(28, 14, STONE.c, 2));
  const b = new Art(W, H).p(7, 19, CLOTH.a, 26, 12).p(28, 19, CLOTH.c, 5, 12).p(7, 29, STONE.b, 26, 3).p(8, 29, STONE.a, 5).p(16, 30, STONE.a, 4).p(25, 29, STONE.a, 4);
  b.p(7, 19, OAK.b, 1, 10).p(32, 19, OAK.b, 1, 10).p(14, 19, OAK.b, 1, 10).p(24, 19, OAK.b, 1, 10);
  put(g, b);
  const d = new Art(W, H).p(17, 22, OAK.a, 5, 10).p(16, 23, OAK.b, 7, 9).p(17, 23, LEAF.b, 5, 9).p(17, 23, LEAF.a, 1, 9).p(20, 27, GOLD.b);
  pane(d, 9, 22); pane(d, 27, 22);
  d.p(8, 27, OAK.a, 6).p(26, 27, OAK.a, 6);
  over(g, d);
  flowers(g, 8, 26, 3); flowers(g, 26, 26, 3);
  const r = new Art(W, H);
  thatch(r, 19, 8, 12, 9, 0.78, STRAW);
  put(g, r);
  g.p(13, 32, STONE.a, 3).p(17, 32, STONE.a, 5).p(16, 34, STONE.b, 4).p(21, 34, STONE.a, 3);
  flowers(g, 2, 31, 3); flowers(g, 32, 31, 3);
  smoke(g, 28, 3, f);
  return g;
}
/** A two-storey farmhouse with a porch, a vegetable bed and a picket fence. */
function farmhouse(f: number): Grid {
  const W = 58, H = 48, g = new Art(W, H);
  put(g, new Art(W, H).p(42, 7, STONE.b, 5, 12).p(42, 7, STONE.a, 2, 11).p(41, 6, STONE.a, 7, 2).p(44, 10, STONE.c, 2));
  // the wing on the left, then the main house
  const wing = new Art(W, H).p(5, 25, CLOTH.a, 18, 16).p(5, 39, STONE.b, 18, 3).p(6, 39, STONE.a, 4).p(14, 40, STONE.a, 4);
  for (let y = 27; y < 39; y += 3) wing.p(5, y, CLOTH.c, 18);
  put(g, wing);
  const wr = new Art(W, H);
  thatch(wr, 13, 17, 9, 7, 0.6, SLATE);
  put(g, wr);
  const main = new Art(W, H).p(21, 17, CLOTH.a, 25, 24).p(41, 17, CLOTH.c, 5, 24).p(21, 39, STONE.b, 25, 3).p(22, 39, STONE.a, 5).p(31, 40, STONE.a, 4).p(39, 39, STONE.a, 4);
  for (let y = 19; y < 39; y += 3) main.p(21, y, CLOTH.c, 25);
  put(g, main);
  const top = new Art(W, H);
  thatch(top, 33, 7, 12, 6, 0.86, SLATE);
  put(g, top);
  const w = new Art(W, H);
  pane(w, 9, 30, 5, 5); pane(w, 26, 21, 4, 4); pane(w, 37, 21, 4, 4); pane(w, 39, 33, 4, 4);
  for (const x of [24, 31, 35, 42]) w.p(x, 21, BLUE.b, 1, 4);
  w.p(7, 30, BLUE.b, 1, 5).p(15, 30, BLUE.b, 1, 5);
  over(g, w);
  // porch
  const porch = new Art(W, H).p(24, 28, SLATE.a, 13).p(23, 29, SLATE.b, 15).p(22, 30, SLATE.c, 17);
  porch.p(24, 31, CLOTH.a, 1, 11).p(36, 31, CLOTH.a, 1, 11).p(23, 41, WOOD.a, 15).p(23, 42, WOOD.b, 15);
  put(g, porch);
  over(g, new Art(W, H).p(28, 32, OAK.b, 6, 9).p(29, 33, RED.b, 4, 8).p(29, 33, RED.a, 1, 8).p(32, 37, GOLD.b));
  flowers(g, 6, 37, 6);
  g.p(27, 43, STONE.a, 4).p(32, 43, STONE.b, 3).p(28, 45, STONE.b, 5);
  // vegetable bed and fence
  const bed = new Art(W, H).p(47, 37, '#7a4a2a', 10, 7).p(47, 39, '#5e3620', 10).p(47, 42, '#5e3620', 10);
  put(g, bed);
  for (const x of [48, 51, 54]) g.p(x, 36, LEAF.a, 2).p(x, 37, LEAF.b, 2).p(x, 38, '#ffa040').p(x, 40, LEAF.a, 2).p(x, 41, RED.b, 2);
  const fence = new Art(W, H).p(1, 43, CLOTH.b, 22).p(38, 45, CLOTH.b, 19);
  for (let x = 2; x < 23; x += 4) fence.p(x, 41, CLOTH.a, 2, 5);
  for (let x = 39; x < 57; x += 4) fence.p(x, 43, CLOTH.a, 2, 5);
  put(g, fence);
  smoke(g, 43, 3, f);
  return g;
}
const four = (draw: (f: number) => Grid): Grid[] => [0, 1, 2, 3].map(draw);
export const HOMES = { tent: four(tent), cottage: four(cottage), farmhouse: four(farmhouse) };

/* ---------- the chef ---------- */
export const SKINS = [['#ffe0c0', '#f4bc94', '#8a4a34'], ['#f6cc9c', '#dea070', '#7a4028'], ['#dca472', '#bc7c4c', '#5e3018'], ['#a86c44', '#88502e', '#3e1e10'], ['#74462c', '#5a321e', '#28120a']];
export const HAIRS = [['#4c4658', '#2e2a3a', '#14121c'], ['#96603a', '#6c4024', '#30180c'], ['#d8703a', '#ac4822', '#4c1c0c'], ['#ffdc84', '#e0ac4c', '#74501c'], ['#e4e4ec', '#b4b6c4', '#565868'], ['#f49ac0', '#d0689a', '#642444']];
export const STYLES = ['Short', 'Long', 'Bun', 'Curly', 'Bald'];
export type Hat = 'bandana' | 'strawhat' | 'beret' | 'toque' | 'goldtoque';
export type Apron = 'whiteapron' | 'stripeapron' | 'denimapron' | 'checkapron';
/** Skin, hair style and hair colour, as numbers joined by dashes: `1-0-1`. */
export type Look = string;
export const PLAIN: Look = '1-0-1';
export const lookOf = (l: Look | null | undefined): [number, number, number] => {
  const v = /^[0-4]-[0-4]-[0-5]$/.test(l ?? '') ? l! : PLAIN;
  return v.split('-').map(Number) as [number, number, number];
};
const TOQUE = (a: Art, p: { a: string; b: string; c: string }): void => {
  a.p(7, 1, p.a, 8, 5).p(5, 2, p.a, 12, 4).p(8, 0, p.a, 5).p(14, 3, p.c, 3, 3).p(9, 4, p.c, 1, 3).p(12, 4, p.c, 1, 3).p(6, 6, p.b, 10).p(6, 7, p.a, 10, 3).p(13, 7, p.c, 3, 3);
};
/** The chef facing us, two moments of breathing; blinks on the third. */
export function chef(look: Look | null, hat: Hat | null, apron: Apron | null, f: number): Grid {
  const W = 22, H = 38, g = new Art(W, H), [s, style, h] = lookOf(look), [skin, skinD, skinK] = SKINS[s], [hair, hairD, hairK] = HAIRS[h], up = f % 4 === 1 ? 1 : 0;
  // these tones depend on the chef, so they are not shared
  const own = new Map([[skin, skinK], [skinD, skinK], [hair, hairK], [hairD, hairK]]), dark = (c: string) => own.get(c) ?? ink(c), lay = (a: Art) => over(g, a.line(dark));
  const y = 1 + up;
  if (style === 1) lay(new Art(W, H).p(4, 12 + y, hairD, 14, 11).p(4, 12 + y, hair, 2, 10));
  if (style === 2 && !hat) lay(new Art(W, H).p(9, 4 + y, hair, 4, 4).p(12, 5 + y, hairD, 1, 3));
  // legs, shirt, arms
  lay(new Art(W, H).p(7, 31, '#5a4a6a', 3, 4).p(12, 31, '#5a4a6a', 3, 4).p(7, 31, '#786890', 1, 4).p(6, 35, OAK.b, 4, 2).p(12, 35, OAK.b, 4, 2));
  lay(new Art(W, H).p(7, 21 + y, '#4aa89a', 8, 10 - up).p(13, 21 + y, '#33847a', 2, 10 - up).p(7, 21 + y, '#7accbc', 2, 3).p(4, 22 + y, '#4aa89a', 3, 4).p(15, 22 + y, '#33847a', 3, 4).p(4, 26 + y, skin, 2, 3).p(16, 26 + y, skinD, 2, 3));
  if (apron) {
    const col = apron === 'denimapron' ? BLUE : CLOTH, a = new Art(W, H).p(8, 23 + y, col.b, 6, 3).p(7, 26 + y, col.b, 8, 7 - up).p(8, 21 + y, col.a, 1, 2).p(13, 21 + y, col.a, 1, 2).p(7, 26 + y, col.a, 1, 6).p(14, 26 + y, col.c, 1, 7 - up);
    const bib = (paint: (x: number, j: number) => string | null) => { for (let j = 23 + y; j < 33; j++) for (let x = 7; x < 15; x++) if (a.at(x, j)) { const c = paint(x, j); if (c) a.p(x, j, c); } };
    if (apron === 'stripeapron') bib(x => (x % 3 === 1 ? BLUE.b : null));
    if (apron === 'checkapron') bib((x, j) => (((x >> 1) + (j >> 1)) % 2 ? RED.b : (x >> 1) % 2 ? RED.a : null));
    if (apron === 'denimapron') a.p(9, 28 + y, BLUE.c, 4, 3).p(9, 28 + y, GOLD.b, 4).p(8, 23 + y, GOLD.b, 1).p(13, 23 + y, GOLD.b, 1);
    if (apron === 'whiteapron') a.p(9, 28 + y, CLOTH.c, 4).p(9, 28 + y, CLOTH.c, 1, 3).p(12, 28 + y, CLOTH.c, 1, 3).p(9, 30 + y, CLOTH.c, 4);
    lay(a);
  }
  // head: round, with ears
  const head = new Art(W, H).p(6, 10 + y, skin, 10, 9).p(5, 12 + y, skin, 12, 5).p(7, 19 + y, skin, 8).p(14, 12 + y, skinD, 2, 6).p(8, 19 + y, skinD, 7).p(4, 14 + y, skin, 1, 2).p(17, 14 + y, skinD, 1, 2);
  if (f % 4 === 2) head.p(8, 15 + y, skinK, 2).p(12, 15 + y, skinK, 2); else head.p(8, 14 + y, '#241a2a', 1, 2).p(13, 14 + y, '#241a2a', 1, 2);
  head.p(7, 16 + y, '#f08a7a', 1).p(14, 16 + y, '#f08a7a', 1).p(10, 17 + y, skinK, 2);
  lay(head);
  const hr = new Art(W, H);
  if (style < 3) hr.p(6, 8 + y, hair, 10, 3).p(5, 10 + y, hair, 12, 2).p(5, 12 + y, hair, 1, 2).p(16, 12 + y, hairD, 1, 2).p(6, 12 + y, hair, 3).p(12, 8 + y, hairD, 4, 2).p(13, 11 + y, hairD, 4);
  if (style === 0) hr.p(9, 7 + y, hair, 5);
  if (style === 1) hr.p(4, 11 + y, hair, 2, 9).p(16, 11 + y, hairD, 2, 9);
  if (style === 3) for (const [x, j] of [[4, 11], [4, 8], [7, 6], [10, 5], [13, 6], [15, 8], [15, 11]]) hr.p(x, j + y, x > 11 ? hairD : hair, 4, 3).p(x + 1, j + y, hair, 1);
  if (style === 3) hr.p(7, 9 + y, hair, 8, 3);
  lay(hr);
  if (!hat) return g;
  const t = new Art(W, H + 1), hy = y;
  if (hat === 'bandana') t.p(6, 7, RED.a, 9).p(5, 8, RED.b, 12, 4).p(5, 8, RED.a, 3, 2).p(7, 10, CLOTH.a).p(10, 9, CLOTH.a).p(13, 10, CLOTH.a).p(17, 10, RED.c, 2, 2).p(18, 12, RED.b, 2, 2);
  else if (hat === 'strawhat') t.p(7, 5, STRAW.a, 8).p(6, 6, STRAW.b, 10, 3).p(6, 6, STRAW.a, 3, 3).p(6, 9, RED.b, 10).p(2, 10, STRAW.a, 18).p(1, 11, STRAW.b, 20).p(4, 12, STRAW.c, 14);
  else if (hat === 'beret') t.p(11, 4, '#8a3a5a', 1, 2).p(6, 6, '#d06a90', 9).p(4, 7, '#d06a90', 6, 2).p(9, 7, '#b04a74', 9, 2).p(4, 9, '#b04a74', 14, 2).p(6, 11, '#8a3a5a', 10);
  else TOQUE(t, hat === 'toque' ? CLOTH : GOLD);
  // a hat rides up and down with the head
  const moved = new Art(W, H);
  t.px.forEach((c, i) => { if (c) moved.p(i % W, Math.floor(i / W) + hy, c); });
  lay(moved);
  return g;
}
tones('#1c4640', '#4aa89a', '#33847a', '#7accbc');
tones('#28203a', '#5a4a6a', '#786890');
tones('#4c1830', '#d06a90', '#b04a74', '#8a3a5a');

/* ---------- frames around the icon ---------- */
export type Frame = 'rope' | 'bamboo' | 'porcelain' | 'laurel' | 'tomato';
export const FRAME_SIZE = 62;
/** A band around a ring of radius 22 centred on the grid; the middle is clear. */
export function frame(kind: Frame): Grid {
  const S = FRAME_SIZE, C = S / 2, g = new Art(S, S), ring = (r0: number, r1: number, col: (a: number, r: number, x: number, y: number) => string | null, into = g) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const X = x + 0.5 - C, Y = y + 0.5 - C, r = Math.hypot(X, Y); if (r >= r0 && r < r1) { const c = col((Math.atan2(Y, X) / (2 * Math.PI) + 1) % 1, r, X, Y); if (c) into.p(x, y, c); } }
  };
  if (kind === 'rope') ring(21.5, 27, (a, r) => { const u = (a * 26 + (r - 22) * 0.16) % 1; return u < 0.18 ? STRAW.d : u < 0.55 ? STRAW.a : u < 0.8 ? STRAW.b : STRAW.c; });
  if (kind === 'bamboo') {
    ring(21.5, 26.5, (a, r, x, y) => { const u = (a * 8) % 1; return u < 0.045 || u > 0.955 ? LEAF.a : u < 0.08 || u > 0.92 ? LEAF.c : r > 25 && x + y > 0 ? LEAF.c : r < 23.5 && x + y > 0 || r > 24.5 && x + y < 0 ? LEAF.a : LEAF.b; });
    for (const [x, y, d] of [[10, 9, 1], [47, 9, -1], [8, 46, 1]]) g.p(x, y, LEAF.a, 5).p(x + d, y + 1, LEAF.b, 4).p(x + 2, y - 2, LEAF.a, 2, 2).p(x + 2 + d, y + 2, LEAF.c, 2, 2);
  }
  if (kind === 'porcelain') ring(21.5, 27.5, (a, r) => { const wave = 24.4 + Math.sin(a * Math.PI * 2 * 14) * 1.3; return r > 26.6 || r < 22.4 ? BLUE.b : Math.abs(r - wave) < 0.8 ? BLUE.b : r < wave ? CLOTH.a : '#dceaf6'; });
  if (kind === 'laurel') {
    ring(22, 24, () => GOLD.c);
    // leaves climb both sides and meet at a gap on top
    for (let k = 0; k < 11; k++) for (const side of [-1, 1]) {
      const a = Math.PI / 2 + side * (0.22 + k * 0.255);
      for (const [r, tip] of [[26.5, 0.1], [22.6, 0.1]]) for (let i = 0; i < 6; i++) {
        const b = a + side * (tip + i * 0.028), rr = r + (r > 25 ? i * 0.35 : -i * 0.1), x = Math.floor(C + Math.cos(b) * rr), y = Math.floor(C + Math.sin(b) * rr);
        g.p(x, y, i < 4 ? (r > 25 ? GOLD.b : GOLD.c) : GOLD.a, i > 0 && i < 4 ? 2 : 1, i > 0 && i < 4 ? 2 : 1);
      }
    }
    g.p(C - 2, S - 7, RED.b, 4, 4).p(C - 5, S - 6, RED.a, 3, 2).p(C + 2, S - 6, RED.c, 3, 2);
  }
  g.line(ink);
  if (kind === 'tomato') {
    ring(21.5, 23.5, () => LEAF.c);
    g.line(ink);
    const N = 18;
    for (let k = 0; k < N; k++) {
      const a = (k / N) * Math.PI * 2, one = new Art(S, S), green = k % 3 === 1;
      const p = green ? LEAF : RED;
      for (let i = 0; i < 9; i++) { const b = a + i * 0.034, r = 23 + Math.sin(i * 0.36) * 3, w = i > 6 ? 1 : i > 1 ? 3 : 2; one.p(Math.floor(C + Math.cos(b) * r - w / 2), Math.floor(C + Math.sin(b) * r - w / 2), i < 2 ? LEAF.b : p.b, w, w); if (i > 1 && i < 6) one.p(Math.floor(C + Math.cos(b) * r - w / 2), Math.floor(C + Math.sin(b) * r - w / 2), p.a); }
      over(g, one.line(ink));
    }
  }
  // the icon's own ring shows through
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (Math.hypot(x + 0.5 - C, y + 0.5 - C) < 21.4) g.px[y * S + x] = null;
  return g;
}
export const FRAMES: Record<Frame, Grid> = { rope: frame('rope'), bamboo: frame('bamboo'), porcelain: frame('porcelain'), laurel: frame('laurel'), tomato: frame('tomato') };

/** The chef as seen on the map, a third of the size. */
export function tinyChef(look: Look | null, hat: Hat | null, apron: Apron | null, step: number): Grid {
  const W = 12, H = 19, g = new Art(W, H), [s, style, h] = lookOf(look), [skin, , skinK] = SKINS[s], [hair, hairD, hairK] = HAIRS[h];
  const own = new Map([[skin, skinK], [hair, hairK], [hairD, hairK]]), dark = (c: string) => own.get(c) ?? ink(c);
  g.p(4 - (step ? 1 : 0), 15, '#5a4a6a', 2, 3).p(7 - (step ? 1 : 0), 15, '#5a4a6a', 2, 3);
  g.p(4, 11, '#4aa89a', 5, 5).p(8, 11, '#33847a', 1, 5).p(3, 11, '#4aa89a', 1, 2).p(9, 11, '#33847a', 1, 2).p(3, 13, skin).p(9, 13, skin);
  if (apron) { const c = apron === 'denimapron' ? BLUE.b : CLOTH.a; g.p(5, 11, c, 3, 5).p(4, 13, c, 5, 3); if (apron === 'stripeapron') g.p(5, 12, BLUE.b, 1, 4).p(7, 12, BLUE.b, 1, 4); if (apron === 'checkapron') g.p(5, 12, RED.b).p(7, 12, RED.b).p(4, 14, RED.b).p(6, 14, RED.b).p(8, 14, RED.b).p(5, 13, RED.a).p(7, 15, RED.a); }
  g.p(3, 6, skin, 7, 5).p(4, 8, '#241a2a').p(8, 8, '#241a2a');
  if (style < 4) g.p(3, 5, hair, 7, 2).p(4, 4, hair, 5).p(8, 5, hairD, 2, 2);
  if (style === 1) g.p(2, 6, hair, 1, 6).p(10, 6, hairD, 1, 6);
  if (style === 2 && !hat) g.p(5, 2, hair, 3, 2);
  if (style === 3) g.p(2, 5, hair, 1, 3).p(10, 5, hairD, 1, 3).p(3, 3, hair, 7, 2);
  if (hat === 'bandana') g.p(3, 5, RED.b, 7, 2).p(4, 4, RED.a, 5).p(10, 6, RED.c, 1, 2);
  if (hat === 'strawhat') g.p(4, 3, STRAW.a, 5, 2).p(4, 5, RED.b, 5).p(1, 6, STRAW.a, 10);
  if (hat === 'beret') g.p(4, 3, '#d06a90', 5).p(3, 4, '#d06a90', 7, 2).p(7, 4, '#b04a74', 3, 2);
  if (hat === 'toque' || hat === 'goldtoque') { const p = hat === 'toque' ? CLOTH : GOLD; g.p(3, 1, p.a, 7, 3).p(4, 4, p.b, 5, 2).p(8, 2, p.c, 2, 3); }
  return g.line(dark);
}
