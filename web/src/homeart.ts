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
  const W = 26, H = 19, g = new Art(W, H), t = new Art(W, H);
  t.p(9, 1, OAK.b, 1, 3).p(10, 1, RED.b, 3, 2);
  for (let j = 0; j < 13; j++) { const h = 1 + Math.round(j * 0.55); for (let x = -h; x <= h; x++) t.p(9 + x, 4 + j, Math.floor((x + 61) / 3) % 2 ? (x < 0 ? CLOTH.a : x > 4 ? CLOTH.c : CLOTH.b) : x < 0 ? RED.a : RED.b); }
  // the open flap shows a bedroll
  for (let j = 0; j < 8; j++) { const h = Math.round(j * 0.4); t.p(9 - h, 9 + j, '#3a2216', h * 2 + 1); }
  t.p(7, 15, BLUE.b, 5, 2).p(7, 15, CLOTH.a, 2);
  put(g, t);
  over(g, new Art(W, H).p(19, 9, OAK.d, 7).p(19, 10, OAK.b, 1, 8).p(25, 10, OAK.b, 1, 8).p(20, 11, '#22283a', 5, 4).p(21, 11, '#98a4b8', 3).p(21, 12, '#6a7488', 3, 2).p(22, 10, '#22283a'));
  g.p(20, 18, OAK.d, 5).p(21, 16 - (f % 2), '#ffa030', 3, 2 + (f % 2)).p(22, 17, '#ffe060');
  smoke(g, 21, 6, f);
  return g;
}
const thatch = (a: Art, cx: number, y: number, rows: number, h0: number, slope: number, p: { a: string; b: string; c: string }): void => {
  for (let j = 0; j < rows; j++) { const h = h0 + Math.round(j * slope); for (let x = -h; x <= h; x++) a.p(cx + x, y + j, j === rows - 1 || (j % 3 === 2 && (x + j + 60) % 5 < 3) ? p.c : j < 1 || x < -h + 2 ? p.a : p.b); }
};
const pane = (a: Art, x: number, y: number, h = 3): void => { a.p(x - 1, y - 1, OAK.b, 5, h + 2).p(x, y, '#ffe8a0', 3, h).p(x, y, '#fff8e0', 2); };
/** A thatched cottage with a flower bed. */
function cottage(f: number): Grid {
  const W = 27, H = 25, g = new Art(W, H);
  put(g, new Art(W, H).p(18, 4, STONE.b, 4, 8).p(18, 4, STONE.a, 1, 8).p(17, 4, STONE.a, 6, 2));
  put(g, new Art(W, H).p(5, 13, CLOTH.a, 17, 7).p(19, 13, CLOTH.c, 3, 7).p(5, 13, OAK.b, 1, 7).p(21, 13, OAK.b, 1, 7).p(5, 20, STONE.b, 17, 2).p(6, 20, STONE.a, 4).p(17, 20, STONE.a, 3));
  const d = new Art(W, H).p(11, 15, OAK.b, 5, 7).p(12, 16, LEAF.b, 3, 6).p(12, 16, LEAF.a, 1, 6).p(14, 19, GOLD.b);
  pane(d, 7, 15); pane(d, 17, 15);
  over(g, d);
  const r = new Art(W, H);
  thatch(r, 13, 5, 9, 6, 0.6, STRAW);
  put(g, r);
  g.p(12, 23, STONE.a, 3);
  flowers(g, 5, 22, 3); flowers(g, 17, 22, 3);
  smoke(g, 18, 1, f);
  return g;
}
/** A two-storey farmhouse with a porch, a vegetable bed and a picket fence. */
function farmhouse(f: number): Grid {
  const W = 36, H = 32, g = new Art(W, H);
  put(g, new Art(W, H).p(25, 4, STONE.b, 4, 9).p(25, 4, STONE.a, 1, 9).p(24, 4, STONE.a, 6, 2));
  // the wing on the left, then the main house
  put(g, new Art(W, H).p(3, 18, CLOTH.a, 10, 8).p(3, 26, STONE.b, 10, 2).p(4, 26, STONE.a, 3));
  const wr = new Art(W, H);
  thatch(wr, 8, 12, 7, 4, 0.5, SLATE);
  put(g, wr);
  put(g, new Art(W, H).p(13, 12, CLOTH.a, 15, 14).p(25, 12, CLOTH.c, 3, 14).p(13, 26, STONE.b, 15, 2).p(14, 26, STONE.a, 3).p(24, 26, STONE.a, 3));
  const top = new Art(W, H);
  thatch(top, 20, 4, 9, 4, 0.75, SLATE);
  put(g, top);
  const w = new Art(W, H);
  pane(w, 6, 21); pane(w, 15, 15); pane(w, 23, 15);
  over(g, w);
  // porch
  put(g, new Art(W, H).p(16, 20, SLATE.a, 9).p(15, 21, SLATE.b, 11).p(16, 22, CLOTH.a, 1, 6).p(24, 22, CLOTH.a, 1, 6).p(15, 28, WOOD.a, 11));
  over(g, new Art(W, H).p(18, 22, OAK.b, 5, 6).p(19, 23, RED.b, 3, 5).p(19, 23, RED.a, 1, 5).p(21, 25, GOLD.b));
  // vegetable bed and fence
  put(g, new Art(W, H).p(29, 24, '#7a4a2a', 5, 5).p(29, 26, '#5e3620', 5));
  for (const x of [29, 32]) g.p(x, 23, LEAF.a, 2).p(x, 24, LEAF.b, 2).p(x, 25, '#ffa040', 2);
  const fence = new Art(W, H).p(1, 29, CLOTH.b, 12);
  for (let x = 1; x < 13; x += 3) fence.p(x, 28, CLOTH.a, 2, 3);
  put(g, fence);
  g.p(18, 30, STONE.a, 4);
  smoke(g, 25, 1, f);
  return g;
}
const four = (draw: (f: number) => Grid): Grid[] => [0, 1, 2, 3].map(draw);
export const HOMES = { tent: four(tent), cottage: four(cottage), farmhouse: four(farmhouse) };
