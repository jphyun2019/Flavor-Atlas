// The player's home on the map in three sizes, as pixel grids. Same rules as shopart.ts: light from
// the upper left, outlines in the material's darkest tone.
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
