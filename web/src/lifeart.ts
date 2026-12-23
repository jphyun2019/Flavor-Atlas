// More of the shop's animals, and what travels over land and through the air, as pixel grids.
// Same rules as shopart.ts: facing right, light from the upper left, outlines in the material's darkest tone.
import { Art, BLUE, CLOTH, OAK, RED, STRAW, WOOD, ink, make, over, tones, type Grid, type Pal } from './shopart';

/* ---------- animals: walk (2), rest (2), lie down ---------- */
const PANDA: Pal = { o: '#d8642c', O: '#f08a48', d: '#a8441e', k: '#5a2e22', w: '#fff4e0', r: '#f0b070', e: '#1e1210', n: '#1e1210' };
tones('#3a1812', PANDA.o, PANDA.O, PANDA.d, PANDA.k, PANDA.w, PANDA.r);
const PANDA_FACE = ['w......w', 'wOOooood', '.owOowd.', 'wOeooeow', 'wwwnnwww', '..wwww..'];
export const REDPANDA: Grid[] = [
  ...[['..kk..kk..kk.....', '..k...k...k......'], ['...kk..kk.kk.....', '...k...k...k.....']].map(legs => over2(17, 13, [
    [[...['.........', '.........', 'OO.......', 'orr......', '.ooOOOOOO', '.drrooooo', '..ddooooo', '..kkkkkkkk', ...legs]], 0, 1], [PANDA_FACE, 9, 0]], PANDA)),
  ...[0, 1].map(f => over2(17, 13, [[['....OOooo...', '...OOooood..', '...Ookkkkd..', '...ookkkkd..', f ? 'OO.ookkkkd..' : '...ookkkkd..', f ? 'orroodkkdd..' : 'OOroodkkdd..', f ? '.ddrkk..kk..' : 'oorrkk..kk..'], 0, 5], [PANDA_FACE, 3, 0]], PANDA)),
  over2(17, 9, [[['.............', '..OOOOOO.....', '.Ooooooooo...', 'Oorroooooooo.', 'orroorrkkkkkk'], 0, 3], [PANDA_FACE, 8, 1]], PANDA),
];

const CAPY: Pal = { a: '#d8a468', b: '#b47c46', c: '#8c5a30', d: '#6a4022', e: '#22140c', n: '#4a2a1a', g: '#5ca048', y: '#ffc04a', o: '#f08a28' };
tones('#3c2212', CAPY.a, CAPY.b, CAPY.c, CAPY.d, CAPY.n);
tones('#8a3c10', CAPY.y, CAPY.o);
tones('#24502a', CAPY.g);
const CAPY_TOP = ['...........cc.....', '..........aaaaaaa.', '..aaaaaaaaabeabbbn', '.aabbbbbbbbbbbbbnn', '.abbbbbbbbbbbbbbbb', 'abbbbbbbbbbccbbcc.', 'bbbbbbbbbbbbc.....', '.cbbbccccbbbc.....'];
export const CAPYBARA: Grid[] = [
  make([...CAPY_TOP, '.dd.cc...dd.cc....', '.d..c....d..c.....'], CAPY),
  make([...CAPY_TOP, '..dd.cc...ddcc....', '...d..c....dc.....'], CAPY),
  ...['...cc..', '..c.c..'].map((ear, f) => make([`.....${ear}....`, '.....aaaaaaaa...', '....aabeabbbbn..', '....abbbbbbbnn..', '...aabbbbbbbbb..', '..aabbbbcccc....', '.aabbbbbbb......', '.abbbbbbbc......', 'abbbbbbbbc......', f ? 'bbccbbdbbd......' : 'bbccbbdbbd......', 'dddd.dd.dd......'], CAPY)),
  make(['............gg....', '...........yyg....', '...........ooo....', '..........aaaaaaa.', '..aaaaaaaaabddbbbn', '.aabbbbbbbbbbbbbnn', 'aabbbbbbbbbbbbbbbb', 'bbbbbbbbbcccccccc.', 'dccccccdddcc......'], CAPY),
];

const FOXY: Pal = { o: '#ee7c2c', O: '#ffa050', d: '#bc5218', w: '#fff8ea', W: '#e0d0bc', k: '#4a2a22', e: '#20120c' };
tones('#4e2010', FOXY.o, FOXY.O, FOXY.d, FOXY.k);
tones('#5a4030', FOXY.w, FOXY.W);
const FOX_FACE = ['k.....k', 'Oo...od', 'OOooood', 'OeoooeO', 'wwooowW', '.wwewW.', '..www..'];
export const FOX: Grid[] = [
  ...[['...k..k....k.k...', '...k..k....k.k...'], ['....k..k..k...k..', '....k...k.k...k..']].map(legs => over2(19, 13, [
    [['......', '......', 'ww....', 'wOO...', '.OOo...OOOOO', '..ooooooooooo', '...oooooooowwW', '....oddddwwwW', ...legs], 0, 3], [FOX_FACE, 11, 0]], FOXY)),
  ...[0, 1].map(f => over2(15, 14, [[['...OOoooo', '...OwwwWo', '...OwwwWd', f ? 'ww.OowWod' : '...OowWod', f ? 'wOooowWod' : 'OOooowWod', f ? '.oooookdk' : 'wwoooookdk'], 0, 7], [FOX_FACE, 3, 0]], FOXY)),
  over2(17, 9, [[['...OOOOOo....', '.OOooooooo...', 'OOooooooooo..', 'oowwwWooooood', '.owwwwwkk.kk.'], 0, 4], [FOX_FACE, 9, 1]], FOXY),
];

const PENG: Pal = { k: '#34405c', K: '#4c5c80', w: '#ffffff', W: '#d4dcea', y: '#ffc83a', o: '#f08a28', e: '#0c1020', g: '#a4aec4', G: '#c4ccdc' };
tones('#141a2c', PENG.k, PENG.K, PENG.e, PENG.g, PENG.G);
tones('#56627c', PENG.w, PENG.W);
tones('#8a3c10', PENG.o, PENG.y);
const PING = ['..Kkk..', '.Kkkkk.', '.kkwekoo', '.kkwww..', '.kyywW..', 'Kkkwwww.', 'kkkwwwW.', 'k.kwwwW.', '..kwwW..'];
const CHICK = ['.kkk..', 'kwewo.', 'kwww..', 'GgGGg.', 'gGGGg.', '.ggg..'];
/** Three together, each waddling out of step. */
const penguins = (f: number): Grid => {
  const g = new Art(29, 15), one = (x: number, up: number, out: boolean) => {
    const a = new Art(29, 15).rows(PING, PENG, x, 3 - up).p(x + 2, 12, PENG.o, 2).p(x + 5, 12, PENG.o, 2);
    if (out) a.p(x - 1, 8 - up, PENG.k, 1, 2);
    over(g, a.line(ink));
  };
  one(2, f === 0 ? 1 : 0, f === 3);
  one(20, f === 1 ? 1 : 0, false);
  over(g, new Art(29, 15).rows(CHICK, PENG, 12, f === 0 || f === 3 ? 5 : 6).p(13, 12, PENG.o).p(16, 12, PENG.o).line(ink));
  return g;
};
export const PENGUINS: Grid[] = [penguins(0), penguins(1), penguins(2), penguins(3), penguins(2)];

const GREY = { a: '#c4c8d8', b: '#9ea4ba', c: '#7c829c', d: '#5e6480', p: '#d8a0a8' };
tones('#33374e', GREY.a, GREY.b, GREY.c, GREY.d, GREY.p);
/** A filled oval, lit from the upper left. */
function oval(g: Art, cx: number, cy: number, rx: number, ry: number, p: { a: string; b: string; c: string }): Art {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    const X = (x + 0.5 - cx) / rx, Y = (y + 0.5 - cy) / ry;
    if (X * X + Y * Y <= 1) g.p(x, y, X * 0.55 + Y > 0.55 ? p.c : X * 0.6 + Y < -0.62 ? p.a : p.b);
  }
  return g;
}
function elephant(f: number): Grid {
  const W = 32, H = 24, g = new Art(W, H), lie = f === 4, dy = lie ? 4 : 0, put = (a: Art) => over(g, a.line(ink)), t = [0, 1, 0, 2, 0][f];
  // tail, far legs, body, near legs
  put(new Art(W, H).p(1, 9 + dy, GREY.c, 1, 4).p(0 + (f % 2), 13 + dy, GREY.d, 2));
  if (!lie) { const s = f < 2 ? (f ? 2 : -1) : 0; put(new Art(W, H).p(7 - s, 15, GREY.d, 4, 6).p(16 + s, 15, GREY.d, 4, 6)); }
  const body = oval(new Art(W, H), 11.5, 11 + dy, 9.8, 7, GREY);
  if (!lie) { const s = f < 2 ? (f ? -2 : 1) : 0; body.p(4 - s, 14, GREY.b, 4, 7).p(4 - s, 14, GREY.a, 1, 6).p(4 - s, 20, '#e8dcc8', 4).p(14 + s, 14, GREY.b, 4, 7).p(14 + s, 14, GREY.a, 1, 6).p(14 + s, 20, '#e8dcc8', 4); }
  else body.p(3, 20, GREY.b, 17, 2).p(3, 21, GREY.c, 17).p(18, 20, '#e8dcc8', 3, 2);
  // a red cloth with a gold edge
  body.p(8, 4 + dy, RED.a, 7).p(7, 5 + dy, RED.b, 9, 4).p(7, 9 + dy, '#ffc83a', 9).p(9, 6 + dy, '#ffc83a').p(13, 6 + dy, '#ffc83a').p(11, 7 + dy, '#ffc83a');
  put(body);
  // trunk: hangs, swings, or lifts
  const head = oval(new Art(W, H), 22.5, 9 + dy, 5, 5.6, GREY);
  const trunk = [[[26, 9], [27, 11], [27, 13], [27, 15], [26, 17]], [[26, 9], [27, 11], [28, 13], [28, 15], [28, 17]], [[26, 9], [28, 8], [29, 6], [29, 4], [28, 2]]][lie ? 0 : t];
  trunk.forEach(([x, y], i) => head.p(x, y + (lie ? Math.min(4, dy) : 0), i % 2 ? GREY.c : GREY.b, 3 - (i > 2 ? 1 : 0), 2));
  head.p(25, 13 + dy, '#fff8e0', 2).p(27, 12 + dy, '#fff8e0');
  if (lie) head.p(23, 8 + dy, '#33374e', 3); else head.p(24, 7, '#1c1e30', 1, 2);
  put(head);
  put(oval(new Art(W, H), 18.5, 9 + dy, f === 3 ? 3.4 : 4, 5, { a: GREY.a, b: GREY.c, c: GREY.d }).p(17, 8 + dy, GREY.p, 2, 4));
  return g;
}
export const ELEPHANT: Grid[] = [0, 1, 2, 3, 4].map(elephant);

const FIN = { a: '#a8d0ec', b: '#6494c4', c: '#44709f', w: '#f4faff', W: '#c8dcea' };
tones('#1e3a5e', FIN.a, FIN.b, FIN.c);
tones('#4a6c8c', FIN.w, FIN.W);
/** A leap in five moments: nose out, rising, over the top, falling, nose in. `turn` tips the arched body. */
function dolphin(turn: number): Grid {
  const S = 28, g = new Art(S, S), cos = Math.cos(turn), sin = Math.sin(turn);
  const at = (u: number): [number, number] => { const x = (u - 0.5) * 22, y = 14 * (u - 0.5) * (u - 0.5) - 1.6; return [S / 2 + x * cos - y * sin, S / 2 + x * sin + y * cos]; };
  const fat = (u: number) => u < 0.12 ? 0.9 : u < 0.5 ? 0.9 + (u - 0.12) * 8.4 : u < 0.8 ? 4.1 - (u - 0.5) * 2.4 : u < 0.88 ? 2.6 : 1.1;
  const spot = (u: number, up: number): [number, number] => { const [x, y] = at(u), [x2, y2] = at(u + 0.01), l = Math.hypot(x2 - x, y2 - y); return [x + ((y2 - y) / l) * up, y - ((x2 - x) / l) * up]; };
  const wedge = (u0: number, u1: number, tip: number, up: number, col: string) => { for (let k = 0; k <= 1; k += 0.08) for (let j = 0; j <= 1; j += 0.1) { const [x, y] = spot(u0 + (u1 - u0) * k + (tip - (u0 + (u1 - u0) * k)) * j, up * j + Math.sign(up) * 2); g.p(Math.floor(x), Math.floor(y), col); } };
  wedge(0.44, 0.6, 0.38, 5.5, FIN.c);
  wedge(0.0, 0.08, -0.08, 2.6, FIN.b);
  wedge(0.0, 0.08, -0.06, -2.6, FIN.c);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let bu = 0, bd = 99, side = 0;
    for (let u = 0; u <= 1; u += 0.02) { const [px, py] = at(u), d = Math.hypot(px - x - 0.5, py - y - 0.5); if (d < bd) { bd = d; bu = u; const [nx, ny] = spot(u, 1); side = (x + 0.5 - px) * (nx - px) + (y + 0.5 - py) * (ny - py); } }
    const f = fat(bu);
    if (bd <= f) g.p(x, y, bu > 0.3 && side < -f * 0.35 ? (bu > 0.55 ? FIN.w : FIN.W) : side > f * 0.45 ? FIN.a : FIN.b);
  }
  wedge(0.6, 0.7, 0.5, -4, FIN.c);
  const [ex, ey] = spot(0.83, 0.4);
  g.p(Math.floor(ex), Math.floor(ey), '#10233c');
  return g.line(ink);
}
export const DOLPHIN: Grid[] = [-0.95, -0.5, 0, 0.5, 0.95].map(dolphin);

/* ---------- travel ---------- */
const shade = (hex: string, k: number): string => '#' + [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, '0'); }).join('');
/** A hot air balloon with its panels in the given colours; the burner flickers. */
export function balloon(cols: string[], f: number): Grid {
  const W = 28, H = 40, g = new Art(W, H), n = cols.length, half = [4, 7, 9, 10, 11, 12, 12, 13, 13, 13, 13, 13, 13, 12, 12, 11, 11, 10, 9, 8, 7, 6, 5, 4];
  const dark = new Map(cols.flatMap(c => [c, shade(c, 0.35), shade(c, -0.25)].map(v => [v, shade(c, -0.6)] as const)));
  half.forEach((h, j) => { for (let x = -h; x < h; x++) {
    // panels bulge: evenly spaced by angle, narrower toward the edges
    const a = Math.asin(Math.max(-1, Math.min(1, (x + 0.5) / h))) / Math.PI + 0.5, p = Math.min(6, Math.floor(a * 7)), c = cols[(p < 4 ? p : 6 - p) % n];
    g.p(14 + x, 1 + j, a < 0.3 && j < 15 && j > 1 ? shade(c, 0.35) : a > 0.8 || j > 20 ? shade(c, -0.25) : c);
  } });
  g.line(c => dark.get(c) ?? ink(c));
  // ropes, flame, basket
  g.p(9, 26, '#5a3a22').p(10, 27, '#5a3a22', 1, 4).p(18, 26, '#5a3a22').p(17, 27, '#5a3a22', 1, 4);
  if (f % 2) g.p(13, 25, '#fff0a0', 2, 2).p(13, 27, '#ffa030', 2); else g.p(13, 26, '#ffc83a', 2, 2);
  const b = new Art(W, H).p(10, 31, STRAW.a, 8).p(10, 32, STRAW.b, 8, 4);
  for (let y = 32; y < 36; y++) for (let x = 10; x < 18; x++) if ((x + y) % 3 === 0) b.p(x, y, STRAW.c);
  b.p(10, 36, STRAW.c, 8);
  over(g, b.line(ink));
  // two travellers looking out
  g.p(11, 28, '#5a3420', 2).p(11, 29, '#e8b080', 2).p(15, 28, STRAW.a, 3).p(15, 29, '#c88858', 2);
  return g;
}

const CAMEL = { a: '#f0c888', b: '#d8a05c', c: '#b07838', d: '#8a5826' };
tones('#4a2c12', CAMEL.a, CAMEL.b, CAMEL.c, CAMEL.d);
/** A loaded camel; `k` picks its load. */
function camel(k: number, f: number): Grid {
  const W = 27, H = 22, g = new Art(W, H), put = (a: Art) => over(g, a.line(ink)), s = f % 2;
  put(new Art(W, H).p(6 + s, 13, CAMEL.d, 2, 7).p(14 - s, 13, CAMEL.d, 2, 7));
  const b = new Art(W, H).p(3, 9, CAMEL.c, 1, 5).p(5, 8, CAMEL.a, 12).p(4, 9, CAMEL.b, 14, 3).p(5, 12, CAMEL.c, 12, 2).p(9, 5, CAMEL.a, 4).p(8, 6, CAMEL.a, 6).p(7, 7, CAMEL.b, 8);
  b.p(5 - s, 13, CAMEL.b, 2, 7).p(15 + s, 13, CAMEL.b, 2, 7).p(5 - s, 13, CAMEL.a, 1, 5).p(15 + s, 13, CAMEL.a, 1, 5);
  // neck and head
  b.p(17, 9, CAMEL.b, 3, 3).p(19, 5, CAMEL.b, 2, 6).p(19, 5, CAMEL.a, 1, 5).p(19, 2, CAMEL.a, 3).p(19, 3, CAMEL.b, 5, 2).p(23, 4, CAMEL.c, 2, 1).p(18, 1, CAMEL.c).p(21, 3, '#2a180a');
  put(b);
  const cloth = [RED, BLUE, { a: '#f0a0c8', b: '#c85a94', c: '#94386c', d: '#4c1838' }][k];
  tones(cloth.d, cloth.a, cloth.b, cloth.c);
  const load = new Art(W, H).p(7, 8, cloth.a, 8).p(7, 9, cloth.b, 8, 4).p(7, 12, '#ffc83a', 8);
  if (k === 0) load.p(8, 2, STRAW.a, 6).p(7, 3, STRAW.b, 8, 3).p(7, 6, cloth.a, 8, 2).p(10, 3, STRAW.c, 1, 3);
  else if (k === 1) load.p(7, 4, '#c87a4a', 3, 4).p(7, 4, '#e8a070', 1, 3).p(12, 4, '#c87a4a', 3, 4).p(12, 4, '#e8a070', 1, 3).p(8, 3, '#8a4a2a').p(13, 3, '#8a4a2a').p(7, 10, STRAW.b, 4, 2);
  else load.p(6, 4, CLOTH.b, 10, 2).p(6, 5, cloth.b, 10, 2).p(6, 3, '#8cc45a', 10).p(9, 9, STRAW.b, 4, 3).p(9, 9, STRAW.a, 4);
  put(load);
  g.p(20, 6, cloth.b, 1, 2);
  return g;
}
/** Three camels with different loads, two steps each. */
export const CAMELS: Grid[][] = [0, 1, 2].map(k => [camel(k, 0), camel(k, 1)]);

const IRON = { a: '#7c88a0', b: '#4c5670', c: '#363e54' }, TEAL = { a: '#6cc4b0', b: '#2f8f80', c: '#1f6a62' };
tones('#181c2a', IRON.a, IRON.b, IRON.c);
tones('#103834', TEAL.a, TEAL.b, TEAL.c);
const GOLD = '#ffc83a';
const wheel = (g: Art, x: number, y: number, r: number, f: number, col = RED.b): void => {
  for (let j = 0; j < r; j++) for (let i = 0; i < r; i++) if (!((i === 0 || i === r - 1) && (j === 0 || j === r - 1))) g.p(x + i, y + j, i === 0 || j === 0 || i === r - 1 || j === r - 1 ? IRON.b : col);
  g.p(x + (r >> 1) - (f % 2 ? 1 : 0), y + (r >> 1) - (f % 4 > 1 ? 1 : 0), GOLD);
};
/** A small steam engine, from the side. */
function engine(f: number): Grid {
  const W = 34, H = 25, g = new Art(W, H);
  // cab
  g.p(2, 4, RED.a, 11).p(1, 5, RED.b, 13).p(3, 6, TEAL.b, 9, 12).p(3, 6, TEAL.a, 1, 12).p(5, 8, '#ffe8a0', 5, 4).p(5, 8, '#fff8e0', 2, 1).p(4, 14, GOLD, 7);
  // boiler with brass bands, dome, funnel
  g.p(12, 9, TEAL.a, 15).p(12, 10, TEAL.a, 16, 2).p(12, 12, TEAL.b, 16, 3).p(12, 15, TEAL.c, 16, 3).p(16, 9, GOLD, 1, 9).p(22, 9, GOLD, 1, 9).p(28, 10, IRON.a, 1, 3).p(28, 13, IRON.b, 1, 5);
  g.p(17, 6, '#ffe890', 3).p(17, 7, GOLD, 4, 2).p(24, 4, IRON.b, 3, 5).p(24, 4, IRON.a, 1, 5).p(23, 2, RED.b, 5, 2).p(23, 2, RED.a, 4);
  g.p(29, 11, '#fff0a0', 1, 2);
  // frame, cowcatcher
  g.p(2, 18, RED.b, 28).p(2, 19, RED.c, 28).p(29, 19, RED.b, 2, 3).p(31, 21, RED.c, 2, 2);
  g.line(ink);
  const w = new Art(W, H);
  wheel(w, 3, 17, 6, f); wheel(w, 11, 17, 6, f); wheel(w, 20, 19, 4, f); wheel(w, 25, 19, 4, f);
  w.p(6 + (f % 4 === 1 ? 1 : f % 4 === 3 ? -1 : 0), 20 + (f % 4 === 0 ? -1 : f % 4 === 2 ? 1 : 0), IRON.a, 10);
  over(g, w.line(ink));
  return g;
}
/** A passenger car (0) or an open car full of produce (1), from the side. */
function car(k: number, f: number): Grid {
  const W = 27, H = 25, g = new Art(W, H);
  if (k === 0) {
    g.p(2, 7, CLOTH.a, 23).p(1, 8, CLOTH.c, 25).p(2, 9, RED.b, 23, 10).p(2, 9, RED.a, 23).p(2, 17, RED.c, 23, 2).p(2, 16, GOLD, 23);
    for (let x = 4; x < 23; x += 5) g.p(x, 11, '#ffe8a0', 3, 4).p(x, 11, '#fff8e0', 1, 2);
  } else {
    g.p(4, 9, '#ffa040', 4, 4).p(5, 8, '#ffc070', 2).p(9, 8, '#8cc45a', 5, 5).p(10, 7, '#c8e88a', 3).p(15, 9, RED.b, 4, 4).p(16, 8, RED.a, 2).p(20, 8, '#a070c0', 4, 5).p(20, 8, '#c8a0e0', 2);
    g.p(2, 12, WOOD.a, 23).p(2, 13, WOOD.b, 23, 2).p(2, 15, WOOD.a, 23).p(2, 16, WOOD.b, 23, 2).p(2, 18, WOOD.c, 23).p(2, 12, OAK.b, 1, 7).p(13, 12, OAK.b, 1, 7).p(24, 12, OAK.b, 1, 7);
  }
  g.p(0, 19, IRON.b, 27).line(ink);
  const w = new Art(W, H);
  wheel(w, 4, 19, 4, f, IRON.a); wheel(w, 9, 19, 4, f, IRON.a); wheel(w, 14, 19, 4, f, IRON.a); wheel(w, 19, 19, 4, f, IRON.a);
  over(g, w.line(ink));
  return g;
}
/** The engine (0) or a car (1, 2) coming toward us or going away. */
function ends(k: number, away: boolean): Grid {
  const W = 17, H = 25, g = new Art(W, H);
  if (k === 0 && !away) {
    g.p(3, 5, RED.a, 11).p(2, 6, RED.b, 13).p(3, 7, TEAL.b, 11, 11).p(3, 7, TEAL.a, 1, 11);
    for (let y = 0; y < 11; y++) for (let x = 0; x < 11; x++) { const r = Math.hypot(x - 5, y - 5); if (r < 5.4) g.p(3 + x, 8 + y, r > 4.3 ? GOLD : r > 3 ? IRON.b : x + y < 9 ? IRON.a : IRON.b); }
    g.p(7, 1, IRON.b, 3, 6).p(7, 1, IRON.a, 1, 6).p(6, 0, RED.b, 5, 2).p(7, 9, '#fff8d0', 3, 2).p(2, 19, RED.b, 13, 2).p(4, 21, RED.c, 9, 2).p(6, 21, GOLD).p(10, 21, GOLD);
  } else if (k === 0) g.p(3, 4, RED.a, 11).p(2, 5, RED.b, 13).p(3, 6, TEAL.b, 11, 13).p(3, 6, TEAL.a, 1, 13).p(5, 8, '#ffe8a0', 3, 4).p(9, 8, '#ffe8a0', 3, 4).p(4, 14, GOLD, 9).p(2, 19, RED.b, 13, 2);
  else if (k === 1) g.p(3, 7, CLOTH.a, 11).p(2, 8, CLOTH.c, 13).p(3, 9, RED.b, 11, 10).p(3, 9, RED.a, 1, 10).p(6, 11, '#ffe8a0', 5, 4).p(3, 16, GOLD, 11).p(2, 19, IRON.b, 13, 2);
  else g.p(4, 9, '#ffa040', 4, 4).p(5, 8, '#ffc070', 2).p(9, 8, '#8cc45a', 4, 5).p(9, 8, '#c8e88a', 2).p(3, 12, WOOD.a, 11).p(3, 13, WOOD.b, 11, 2).p(3, 15, WOOD.a, 11).p(3, 16, WOOD.b, 11, 3).p(2, 19, IRON.b, 13, 2);
  g.line(ink);
  const w = new Art(W, H).p(3, 21, IRON.b, 2, 2).p(12, 21, IRON.b, 2, 2).line(ink);
  g.px = g.px.map((c, i) => c ?? w.px[i]);
  return g;
}
/** Engine, passenger car, produce car: four turns of the wheels from the side, then toward us and away. */
export const TRAIN: { side: Grid[]; down: Grid; up: Grid }[] = [0, 1, 2].map(k => ({ side: [0, 1, 2, 3].map(f => (k ? car(k - 1, f) : engine(f))), down: ends(k, false), up: ends(k, true) }));

/** Parts drawn one over another, each with its own outline. */
function over2(w: number, h: number, parts: [string[], number, number][], pal: Pal): Grid {
  const g = new Art(w + 1, h + 1);
  for (const [rows, x, y] of parts) over(g, new Art(w + 1, h + 1).rows(rows, pal, x + 1, y + 1).line(ink));
  return g;
}
