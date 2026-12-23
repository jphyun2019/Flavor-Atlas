// The shop's boats and animals as plain pixel grids (no canvas here, so tools can draw them too).
// Everything faces right as drawn. Light comes from the upper left; each outline pixel is the
// darkest tone of the material it touches.

export interface Grid { w: number; h: number; px: (string | null)[] }
/** `mast` is the top of its mast, where a flagpole is added. `sink` is the waterline row. */
export interface Boat { frames: Grid[]; mast: [number, number]; sink: number; /** Rows the flagpole reaches below `mast`. */ pole: number }

export type Pal = Record<string, string>;

export class Art implements Grid {
  px: (string | null)[];
  constructor(public w: number, public h: number) { this.px = Array(w * h).fill(null); }
  at(x: number, y: number): string | null { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.px[y * this.w + x]; }
  p(x: number, y: number, col: string, w = 1, h = 1): this {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.px[j * this.w + i] = col;
    return this;
  }
  /** Rows of palette letters; anything else is left clear. */
  rows(rows: string[], pal: Pal, x = 0, y = 0): this {
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) this.p(x + i, y + j, pal[ch]); }));
    return this;
  }
  /** Outline what is drawn so far. `ink` maps a colour to its outline. */
  line(ink: (col: string) => string): this {
    const was = this.px.slice(), on = (x: number, y: number) => x < 0 || y < 0 || x >= this.w || y >= this.h ? null : was[y * this.w + x];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (on(x, y)) continue;
      const near = on(x, y + 1) ?? on(x + 1, y) ?? on(x - 1, y) ?? on(x, y - 1);
      if (near) this.p(x, y, ink(near));
    }
    return this;
  }
}

const INK_WOOD = '#2e1a0e';
/** Outline tone per colour; wood brown for anything not listed. */
const INKS: Pal = {};
export const tones = (ink: string, ...cols: string[]): void => cols.forEach(c => { INKS[c] = ink; });
export const ink = (c: string): string => INKS[c] ?? INK_WOOD;

export const WOOD = { a: '#e0aa6a', b: '#c98a52', c: '#a86a3a', d: '#6e4526' };
export const OAK = { a: '#c4824a', b: '#965a34', c: '#754226', d: '#502c1a' };
export const RED = { a: '#f07a58', b: '#d8433c', c: '#a82c34', d: '#5c1420' };
export const CLOTH = { a: '#ffffff', b: '#fbf6ea', c: '#e0d3ba', d: '#6a5640' };
export const STRAW = { a: '#ffe9a8', b: '#ecc572', c: '#c4934a', d: '#6e4a20' };
export const BLUE = { a: '#7cb8e8', b: '#4a86c8', c: '#2f5f9e', d: '#1a3258' };
tones(RED.d, RED.a, RED.b, RED.c);
tones(CLOTH.d, CLOTH.a, CLOTH.b, CLOTH.c);
tones(STRAW.d, STRAW.a, STRAW.b, STRAW.c);
tones(BLUE.d, BLUE.a, BLUE.b, BLUE.c);

/* ---------- boats ---------- */

/** A low rowing boat with a woven roof and a boatman sculling at the stern. */
function sampan(f: number): Grid {
  const g = new Art(32, 26);
  // the oar goes behind the hull
  const reach = [[7, 14], [6, 15], [5, 16], [4, 17], [3, 18], [2, 19], [1, 20]];
  const swing = [[7, 14], [7, 15], [6, 16], [6, 17], [5, 18], [5, 19], [4, 20]];
  (f % 2 ? swing : reach).forEach(([x, y], i) => g.p(x, y, i > 4 ? WOOD.a : WOOD.b, i > 4 ? 2 : 1));
  // boatman: straw hat, blue shirt
  g.p(8, 6, STRAW.a, 2).p(7, 7, STRAW.a, 2).p(9, 7, STRAW.b, 2).p(6, 8, STRAW.b, 5).p(11, 8, STRAW.c);
  g.p(7, 9, '#e8b080', 3).p(9, 9, '#c88a5a');
  g.p(7, 10, BLUE.a, 1, 4).p(8, 10, BLUE.b, 2, 4).p(10, 11, BLUE.c, 1, 3).p(6, 11, BLUE.b, 1, 2).p(6, 13, '#e8b080').p(7, 14, BLUE.d, 3, 3);
  // roof: an arch of woven mats, tied with darker bands
  const arch = [[15, 6], [13, 10], [12, 12], [12, 12], [12, 12], [12, 12]];
  arch.forEach(([x, w], j) => { for (let i = x; i < x + w; i++) {
    const band = i === 15 || i === 20;
    g.p(i, 10 + j, band ? STRAW.c : j === 0 ? STRAW.a : i > 21 ? STRAW.c : (i + j) % 4 === 0 && j > 1 ? STRAW.c : i < 14 ? STRAW.a : STRAW.b);
  } });
  g.p(22, 12, '#5a3a22', 2, 4).p(22, 11, '#5a3a22');
  // hull with lifted ends
  g.p(2, 15, WOOD.a, 2).p(3, 16, WOOD.a, 3).p(28, 14, WOOD.a, 2).p(26, 15, WOOD.a, 3).p(24, 16, WOOD.a, 4);
  g.p(4, 17, WOOD.a, 23).p(5, 18, WOOD.b, 21).p(6, 19, WOOD.c, 19).p(8, 20, WOOD.d, 15);
  g.p(10, 18, WOOD.c, 4).p(19, 18, WOOD.c, 4);
  return g.line(ink);
}

/** A stubby working boat: white wheelhouse, striped hull, nets hung from the boom. */
function trawler(): Grid {
  const g = new Art(32, 30), steel = '#8a94a4', steelD = '#5a6474', net = '#5aa88a', netD = '#3a7a6a';
  tones('#2c3442', steel, steelD);
  tones('#1e4640', net, netD);
  // stern gantry and net, mast and boom
  g.p(5, 9, steel, 1, 10).p(6, 9, steelD, 4);
  g.p(6, 11, net, 3).p(6, 12, net, 4).p(6, 13, netD, 1).p(7, 13, net, 2).p(9, 13, netD).p(6, 14, net, 4).p(7, 15, netD, 1).p(6, 15, net).p(8, 15, net, 2).p(6, 16, netD, 4).p(7, 17, netD, 3);
  g.p(16, 3, steel, 1, 8);
  g.p(15, 5, steel).p(14, 5, steel).p(13, 6, steel).p(12, 6, steel).p(11, 7, steel).p(10, 8, steel);
  // wheelhouse
  g.p(13, 9, RED.a, 9).p(12, 10, RED.b, 11);
  g.p(13, 11, CLOTH.a, 6, 7).p(19, 11, CLOTH.b, 2, 7).p(21, 11, CLOTH.c, 1, 7);
  g.p(14, 12, BLUE.d, 3, 3).p(18, 12, BLUE.d, 3, 3).p(14, 12, BLUE.a, 2).p(14, 13, BLUE.a).p(18, 12, BLUE.a, 2).p(18, 13, BLUE.a);
  g.p(13, 17, CLOTH.c, 8);
  // hull: bow lifts on the right
  g.p(26, 15, CLOTH.a, 4).p(24, 16, CLOTH.a, 6).p(23, 17, CLOTH.b, 6);
  g.p(3, 18, CLOTH.a, 26).p(3, 19, BLUE.a, 6).p(9, 19, BLUE.b, 19).p(4, 20, BLUE.b, 14).p(18, 20, BLUE.c, 9).p(4, 21, BLUE.c, 22).p(5, 22, RED.b, 20).p(6, 23, RED.c, 17);
  // tyre fenders and a buoy on deck
  g.p(11, 19, '#26304a', 2, 2).p(19, 19, '#26304a', 2, 2);
  g.p(23, 15, '#ffa040', 2, 2).p(23, 15, '#ffd08a').p(24, 16, '#d86a20');
  return g.line(ink);
}

/** Battened red sails, each a fan that leans forward, on a hull with a high stern. */
function junk(): Grid {
  const g = new Art(34, 34);
  const sail = (x: number, y: number, h: number, w0: number, w1: number): void => {
    for (let j = 0; j < h; j++) {
      const w = Math.round(w0 + (w1 - w0) * Math.sin((j / (h - 1)) * 1.9) / Math.sin(1.57)), x0 = x - Math.floor(w * 0.36) , batten = j % 4 === 3;
      for (let i = 0; i < w; i++) g.p(x0 + i, y + j, batten ? '#7e2030' : i < 2 ? RED.a : i > w - 3 ? RED.c : j % 4 === 0 ? RED.a : RED.b);
      if (batten) g.p(x0 + w - 1, y + j, '#f2b632');
    }
  };
  tones(RED.d, '#7e2030');
  // masts
  g.p(8, 11, OAK.b, 1, 14).p(17, 3, OAK.b, 1, 22).p(27, 11, OAK.b, 1, 13);
  sail(8, 13, 9, 3, 7);
  sail(27, 13, 9, 3, 6);
  g.line(ink);
  const m = new Art(34, 34);
  const keep = g.px;
  g.px = m.px;
  g.p(17, 3, OAK.b, 1, 3);
  sail(17, 6, 16, 4, 11);
  g.line(ink);
  g.px = keep.map((c, i) => g.px[i] ?? c);
  // hull
  const hull = new Art(34, 34);
  hull.p(2, 19, OAK.a, 5).p(2, 20, '#f2b632', 5).p(2, 21, OAK.b, 6).p(2, 22, OAK.a, 6);
  hull.p(29, 21, OAK.a, 3).p(28, 22, OAK.a, 4);
  hull.p(3, 23, OAK.a, 28).p(3, 24, OAK.b, 27).p(4, 25, RED.b, 25).p(5, 26, OAK.b, 23).p(6, 27, OAK.c, 20).p(8, 28, OAK.d, 16);
  hull.p(3, 21, '#ffd84a').p(5, 21, '#ffd84a').p(28, 24, '#fbf6ea').p(28, 25, INK_WOOD);
  hull.line(ink);
  g.px = g.px.map((c, i) => hull.px[i] ?? c);
  return g;
}

/** A dragon-headed longship with a striped sail, shields on the rail and oars that row. */
function longship(f: number): Grid {
  const g = new Art(42, 34);
  // sail
  g.p(20, 2, OAK.b, 1, 22);
  g.line(ink);
  const s = new Art(42, 34);
  s.p(11, 5, OAK.a, 20);
  for (let j = 0; j < 12; j++) {
    const belly = [0, 0, 1, 1, 1, 2, 2, 2, 1, 1, 1, 0][j];
    for (let i = 0; i < 18; i++) {
      const red = Math.floor(i / 3) % 2 === 0, lo = j > 9, right = i > 14;
      s.p(12 + i + belly, 6 + j, red ? (lo || right ? RED.c : i < 3 && j < 8 ? RED.a : RED.b) : lo || right ? CLOTH.c : CLOTH.b);
    }
  }
  s.line(ink);
  g.px = g.px.map((c, i) => s.px[i] ?? c);
  // hull, with the curled tail and the dragon's head
  const h = new Art(42, 34);
  h.rows(['.aab..', 'ab.bb.', 'b...b.', '....bb', '....ab', '....abb', '.....abb'], OAK, 1, 12);
  h.rows(['..y....', '.aabbb.', '.abebbbr', '.abbbyy', '.abb...', '.ab....', '.ab....', 'aab....', 'ab.....'], { ...OAK, y: '#f2b632', e: '#fff4d0', r: '#d8433c' }, 34, 9);
  h.p(6, 19, OAK.a, 30).p(6, 20, OAK.b, 30).p(7, 21, OAK.b, 28).p(8, 22, OAK.c, 26).p(10, 23, OAK.c, 22).p(12, 24, OAK.d, 18);
  h.line(ink);
  g.px = g.px.map((c, i) => h.px[i] ?? c);
  // shields: a lit rim, a boss in the middle
  const cols = [['#ffe070', '#f2b632'], [RED.a, RED.b], [BLUE.a, BLUE.b]];
  for (let k = 0; k < 6; k++) {
    const [hi, mid] = cols[k % 3], x = 9 + k * 4;
    g.p(x, 18, hi, 3).p(x, 19, hi).p(x + 1, 19, '#fff4d0').p(x + 2, 19, mid).p(x, 20, mid, 3).p(x + 3, 18, INK_WOOD, 1, 3).p(x, 21, INK_WOOD, 3).p(x, 17, INK_WOOD, 3);
  }
  // oars sweep back, down, forward, and lift
  const dx = [-3, -1, 2, 0][f % 4], lift = f % 4 === 3 ? 1 : 0;
  for (let k = 0; k < 5; k++) {
    const x = 11 + k * 5;
    for (let j = 0; j < 6 - lift; j++) g.p(x + Math.round(dx * j / 5), 22 + j, j > 3 - lift ? WOOD.a : WOOD.b);
  }
  return g;
}

/** Lay one drawing over another. */
export const over = (g: Art, top: Art): void => { g.px = g.px.map((c, i) => top.px[i] ?? c); };
const SKINC = '#e8b080';

/** A market boat: a garland on its tall bow, a striped awning, fruit in the middle, a long propeller shaft behind. */
function longtail(f: number): Grid {
  const W = 46, H = 28, g = new Art(W, H);
  // the motor and its shaft
  [[8, 14], [7, 15], [6, 16], [5, 17], [4, 18], [3, 19], [2, 20]].forEach(([x, y]) => g.p(x, y, '#8a94a4', 2));
  g.p(8, 11, '#5a6474', 3, 3).p(8, 11, '#8a94a4', 2);
  if (f % 2) g.p(0, 20, '#ffffff', 2).p(1, 21, '#cdeefa', 2); else g.p(0, 21, '#ffffff', 3).p(2, 19, '#cdeefa');
  // awning on four posts
  g.p(13, 9, OAK.c, 1, 8).p(24, 9, OAK.c, 1, 8);
  for (let i = 0; i < 15; i++) { const red = Math.floor(i / 3) % 2 === 0; g.p(11 + i, 7, red ? RED.a : CLOTH.a).p(11 + i, 8, red ? RED.b : CLOTH.b).p(11 + i, 9, red ? RED.c : CLOTH.c); }
  g.p(12, 6, RED.a, 2).p(14, 6, CLOTH.a, 3).p(17, 6, RED.a, 3).p(20, 6, CLOTH.a, 3).p(23, 6, RED.b, 2);
  // the seller, then baskets of fruit
  g.p(16, 11, SKINC, 3, 2).p(16, 10, '#3a2418', 3).p(16, 13, '#e878a0', 4, 4).p(16, 13, '#f8a8c0', 1, 3);
  g.p(26, 14, '#ffa040', 3, 2).p(26, 13, '#ffc070', 2).p(29, 14, '#8cc45a', 3, 2).p(29, 13, '#c8e88a', 2).p(32, 14, RED.b, 2, 2).p(32, 13, RED.a, 2);
  g.p(21, 15, '#ffd84a', 3, 2).p(21, 14, '#fff0a0', 2);
  // hull with a tall bow
  g.p(41, 7, WOOD.a, 2).p(40, 8, WOOD.a, 2).p(39, 9, WOOD.a, 2, 2).p(38, 11, WOOD.a, 2, 2).p(37, 13, WOOD.a, 2, 2).p(35, 15, WOOD.a, 3).p(33, 16, WOOD.a, 5);
  g.p(41, 8, WOOD.b).p(40, 10, WOOD.b).p(39, 12, WOOD.b).p(38, 14, WOOD.b);
  g.p(8, 17, WOOD.a, 29).p(8, 18, '#3f9a8a', 28).p(9, 19, WOOD.b, 26).p(11, 20, WOOD.c, 22).p(14, 21, WOOD.d, 16);
  g.p(38, 11, '#f878a8', 2).p(38, 12, '#ffd84a', 2).p(37, 13, '#8cc45a', 2).p(37, 14, '#f878a8');
  return g.line(ink);
}

/** A dugout with a float held off its side and a crab-claw sail. */
function outrigger(): Grid {
  const W = 38, H = 32, g = new Art(W, H), tan = { a: '#ffd890', b: '#f0b050', c: '#c87c34' };
  tones('#6a3414', tan.a, tan.b, tan.c, '#b8402c');
  g.p(17, 6, OAK.b, 1, 17);
  // the claw: two curved spars meeting at the deck, open at the top
  const claw = [[8, 3, 28, 2], [9, 5, 26, 4], [9, 20], [10, 19], [10, 18], [11, 17], [11, 16], [12, 15], [12, 14], [13, 12], [13, 11], [14, 10], [14, 9], [15, 7], [15, 6], [16, 5], [16, 4], [17, 2]];
  claw.forEach((r, j) => {
    const y = 4 + j;
    for (let k = 0; k < r.length; k += 2) for (let i = 0; i < r[k + 1]; i++) {
      const edge = i === 0 || i === r[k + 1] - 1;
      g.p(r[k] + i, y, edge ? OAK.b : j === 6 || j === 7 ? '#b8402c' : i < 3 ? tan.a : i > r[k + 1] - 5 ? tan.c : tan.b);
    }
  });
  g.line(ink);
  const h = new Art(W, H);
  h.p(2, 20, WOOD.a, 3).p(3, 21, WOOD.a, 4).p(33, 20, WOOD.a, 3).p(31, 21, WOOD.a, 4).p(5, 22, WOOD.a, 28).p(6, 23, WOOD.b, 26).p(8, 24, WOOD.d, 22);
  h.p(9, 23, CLOTH.b, 2).p(13, 23, CLOTH.b, 2).p(23, 23, CLOTH.b, 2).p(27, 23, CLOTH.b, 2);
  h.line(ink);
  over(g, h);
  // the float rides nearer to us, on two booms
  const o = new Art(W, H).p(12, 23, OAK.a, 1, 5).p(25, 23, OAK.a, 1, 5).p(8, 28, WOOD.a, 21).p(7, 28, WOOD.a).p(9, 29, WOOD.c, 19).p(29, 27, WOOD.a, 2);
  over(g, o.line(ink));
  return g;
}

/** Black and slim, with its silver comb at the bow and a gondolier at the stern. */
function gondola(f: number): Grid {
  const W = 42, H = 30, g = new Art(W, H), coal = { a: '#6a6a86', b: '#3c3c54', c: '#2a2a3e' }, tin = { a: '#f0f4fa', b: '#b4c0d0' };
  tones('#14141f', coal.a, coal.b, coal.c, '#202030');
  tones('#4a5468', tin.a, tin.b);
  // oar, held out behind
  (f % 2 ? [[13, 12], [12, 14], [11, 16], [10, 18], [9, 20], [8, 22]] : [[13, 12], [11, 14], [9, 16], [7, 18], [5, 20], [3, 22]]).forEach(([x, y]) => g.p(x, y, WOOD.a, 2, 2));
  // gondolier: straw hat with a red band, striped shirt
  g.p(9, 3, STRAW.a, 4).p(9, 4, RED.b, 4).p(7, 5, STRAW.b, 8).p(9, 6, SKINC, 4, 2);
  for (let j = 0; j < 5; j++) g.p(8, 8 + j, j % 2 ? BLUE.b : CLOTH.a, 5);
  g.p(13, 10, SKINC, 1, 2).p(8, 13, '#202030', 5, 5);
  // seat with a red cushion and gold trim
  g.p(20, 14, RED.b, 7, 4).p(20, 14, RED.a, 7).p(19, 12, RED.c, 2, 6).p(19, 12, '#f2b632', 2);
  // hull curls up at both ends
  g.p(2, 12, coal.a, 2).p(2, 13, coal.a, 3).p(3, 14, coal.a, 3).p(4, 15, coal.a, 3).p(5, 16, coal.a, 4).p(7, 17, coal.a, 4);
  g.p(35, 13, coal.a, 2, 2).p(33, 15, coal.a, 4).p(31, 16, coal.a, 5).p(29, 17, coal.a, 6);
  g.p(8, 18, coal.a, 26).p(9, 19, coal.b, 24).p(11, 20, coal.b, 20).p(13, 21, coal.c, 16);
  g.p(14, 19, '#f2b632').p(18, 19, '#f2b632').p(22, 19, '#f2b632').p(26, 19, '#f2b632');
  g.line(ink);
  // the comb
  const c = new Art(W, H).p(36, 6, tin.a, 3).p(37, 7, tin.a, 2).p(37, 8, tin.a, 1, 7).p(38, 9, tin.b, 2).p(38, 11, tin.b, 2).p(38, 13, tin.b, 2).p(36, 15, tin.b, 2);
  over(g, c.line(ink));
  return g;
}

/** Bundles of golden reeds, bound with rope and curled up at both ends, under a reed sail. */
function reedboat(): Grid {
  const W = 38, H = 32, g = new Art(W, H);
  g.p(18, 2, OAK.b, 1, 20);
  g.p(11, 4, OAK.a, 15);
  for (let j = 0; j < 12; j++) for (let i = 0; i < 13; i++) g.p(12 + i, 5 + j, i % 4 === 3 ? STRAW.c : j > 9 || i > 10 ? STRAW.c : i < 2 ? STRAW.a : STRAW.b);
  g.p(12, 9, RED.b, 13).p(12, 11, BLUE.b, 13).p(12, 10, CLOTH.b, 13);
  g.line(ink);
  const h = new Art(W, H);
  h.p(1, 9, STRAW.a, 3).p(1, 10, STRAW.a, 4).p(2, 11, STRAW.b, 4, 2).p(3, 13, STRAW.b, 4, 2).p(4, 15, STRAW.b, 4, 2).p(5, 17, STRAW.b, 5, 2);
  h.p(1, 10, STRAW.a, 1).p(2, 11, STRAW.a, 1, 2).p(3, 13, STRAW.a, 1, 2).p(4, 15, STRAW.a, 1, 2).p(5, 17, STRAW.a, 1, 2);
  h.p(34, 9, STRAW.b, 3).p(33, 10, STRAW.b, 4).p(32, 11, STRAW.b, 4, 2).p(31, 13, STRAW.b, 4, 2).p(30, 15, STRAW.b, 4, 2).p(28, 17, STRAW.b, 5, 2);
  h.p(33, 9, STRAW.a, 2).p(32, 11, STRAW.a, 1, 2).p(31, 13, STRAW.a, 1, 2).p(30, 15, STRAW.a, 1, 2);
  h.p(6, 19, STRAW.a, 26).p(6, 20, STRAW.b, 26).p(7, 21, STRAW.a, 24).p(7, 22, STRAW.b, 24).p(8, 23, STRAW.c, 22).p(10, 24, STRAW.c, 18);
  for (const x of [10, 15, 21, 26]) h.p(x, 19, OAK.b, 1, 5);
  h.p(3, 13, OAK.b, 4).p(31, 13, OAK.b, 4);
  over(g, h.line(ink));
  return g;
}

/** One great slanted sail over a carved wooden hull. */
function dhow(): Grid {
  const W = 40, H = 36, g = new Art(W, H);
  g.p(18, 8, OAK.b, 1, 18);
  // the yard rises from the bow to a peak behind the mast
  for (let j = 0; j < 21; j++) {
    const y = 3 + j, x1 = 12 + Math.round(j * 1.05), x0 = 11 - Math.round(Math.sin((j / 20) * 2.6) * 4);
    for (let x = x0; x <= x1; x++) g.p(x, y, x > x1 - 2 ? OAK.a : x < x0 + 3 ? CLOTH.a : (x + j) % 9 === 0 || x > x1 - 5 || j > 18 ? CLOTH.c : CLOTH.b);
  }
  g.line(ink);
  const h = new Art(W, H);
  h.p(2, 20, OAK.a, 7).p(2, 21, BLUE.b, 7).p(2, 22, OAK.a, 8).p(3, 23, OAK.b, 7).p(4, 21, '#ffd84a').p(6, 21, '#ffd84a');
  h.p(35, 20, OAK.a, 3).p(33, 21, OAK.a, 4).p(31, 22, OAK.a, 5).p(29, 23, OAK.a, 6);
  h.p(3, 24, OAK.a, 31).p(4, 25, CLOTH.b, 29).p(4, 26, OAK.b, 28).p(5, 27, OAK.b, 25).p(7, 28, OAK.c, 21).p(9, 29, OAK.d, 16);
  for (let x = 6; x < 31; x += 4) h.p(x, 25, BLUE.b, 2);
  over(g, h.line(ink));
  return g;
}

/** Painted scales, a dragon's head and tail, a drummer and six paddlers in time. */
function dragonboat(f: number): Grid {
  const W = 50, H = 26, g = new Art(W, H), jade = { a: '#8ee0a0', b: '#3fae78', c: '#2a7c5c' };
  tones('#123c30', jade.a, jade.b, jade.c);
  // crew
  for (let k = 0; k < 6; k++) { const x = 11 + k * 4, lean = f % 4 < 2 ? 1 : 0; g.p(x + lean, 9, '#3a2418', 2).p(x + lean, 10, SKINC, 2).p(x, 11, k % 2 ? RED.b : '#ffc83a', 3, 4).p(x, 11, k % 2 ? RED.a : '#ffe890', 1, 3); }
  g.p(36, 7, '#3a2418', 2).p(36, 8, SKINC, 2).p(35, 9, CLOTH.a, 3, 5).p(33, f % 2 ? 9 : 7, WOOD.a, 2).p(32, 11, RED.b, 3, 4).p(32, 11, CLOTH.b, 3);
  g.line(ink);
  const h = new Art(W, H);
  h.rows(['.y....', 'jy....', 'jjy...', '.jjy..', '..jjy.', '..jjj.', '...jjj', '....jj'], { j: jade.b, y: '#ffc83a' }, 1, 7);
  h.rows(['y..y....', '.yy.....', '.jjjj...', 'yjjejjj.', 'rjjjjjjj', 'rjjjwwrr', 'yjjjjrr.', 'rjjww...', 'yjj.....', 'jjj.....'], { j: jade.b, y: '#ffc83a', e: '#fff8e0', r: RED.b, w: '#fff8e0' }, 40, 5);
  h.p(5, 14, '#ffc83a', 37).p(5, 15, RED.b, 37).p(6, 16, RED.b, 35).p(7, 17, RED.c, 32).p(10, 18, RED.c, 27);
  for (let x = 8; x < 40; x += 3) h.p(x, 15, '#ffc83a').p(x + 1, 16, '#ffc83a');
  over(g, h.line(ink));
  // paddles dig in, pull, lift and reach
  const dx = [2, 0, -2, 0][f % 4], up = f % 4 === 3 ? 2 : 0;
  for (let k = 0; k < 6; k++) { const x = 13 + k * 4; for (let j = 0; j < 7 - up; j++) g.p(x + Math.round((dx * j) / 6), 14 + j, j > 4 - up ? '#ffe0a0' : WOOD.b, j > 4 - up ? 2 : 1); }
  return g;
}

/** A river steamer: two white decks, twin chimneys and a turning red wheel. */
function steamer(f: number): Grid {
  const W = 48, H = 38, g = new Art(W, H), iron = { a: '#6a6a7c', b: '#44445a' };
  tones('#1c1c2a', iron.a, iron.b);
  // chimneys with crowns
  for (const x of [29, 34]) g.p(x, 9, iron.b, 2, 9).p(x, 9, iron.a, 1, 9).p(x - 1, 8, '#f2b632', 4).p(x, 12, RED.b, 2);
  // pilot house, upper deck, lower deck
  g.p(20, 9, RED.b, 7).p(19, 10, RED.c, 9).p(20, 11, CLOTH.a, 6, 5).p(21, 12, BLUE.a, 2, 2).p(24, 12, BLUE.b, 2, 2).p(26, 11, CLOTH.c, 1, 5);
  g.p(12, 16, RED.b, 27).p(13, 17, CLOTH.a, 25, 4).p(12, 21, RED.b, 28).p(13, 22, CLOTH.b, 26, 4);
  for (let x = 15; x < 37; x += 4) g.p(x, 18, BLUE.c, 2, 2).p(x, 18, BLUE.a).p(x, 23, BLUE.c, 2, 3).p(x, 23, BLUE.a);
  g.p(36, 17, CLOTH.c, 2, 4).p(37, 22, CLOTH.c, 2, 4);
  // hull
  g.p(10, 26, CLOTH.a, 34).p(10, 27, OAK.a, 34).p(11, 28, OAK.b, 31).p(12, 29, OAK.c, 28).p(14, 30, OAK.d, 24);
  g.line(ink);
  // the wheel: a rim with paddles that step round
  const w = new Art(W, H);
  for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) {
    const X = x - 6, Y = y - 6, r = Math.hypot(X, Y);
    if (r > 6.3) continue;
    const a = ((Math.atan2(Y, X) / (Math.PI / 4)) + (f % 4) / 4 + 8) % 1;
    w.p(2 + x, 18 + y, r < 1.5 ? '#f2b632' : r > 5.2 ? (X + Y < 0 ? RED.a : RED.b) : a < 0.42 ? RED.b : '#5c1420');
  }
  over(g, w.line(ink));
  // steam
  const puff = [[[28, 5, 3], [33, 4, 3]], [[27, 3, 3], [32, 2, 4], [29, 6, 2]], [[25, 2, 4], [31, 1, 3], [33, 5, 3]], [[24, 1, 3], [28, 5, 2], [33, 5, 2]]][f % 4];
  for (const [x, y, n] of puff) g.p(x, y, '#ffffff', n, 2).p(x + 1, y + 2, '#d4dce8', n - 1);
  return g;
}

/** The armoured ship of Admiral Yi: a spiked shell, a dragon that breathes smoke, and oars. */
function turtleship(f: number): Grid {
  const W = 48, H = 34, g = new Art(W, H), shell = { a: '#8aa08a', b: '#5c7864', c: '#425a4c' };
  tones('#1e2e28', shell.a, shell.b, shell.c, '#c8d4d8');
  const tops = [17, 15, 14, 13, 12, 11, 11, 10, 10, 9, 9, 9, 8, 8, 8, 8, 8, 8, 9, 9, 9, 10, 10, 11, 11, 12, 13, 14, 15, 17];
  tops.forEach((t, i) => { for (let y = t; y < 19; y++) {
    const seam = (y - 8) % 4 === 3 || (i + ((y - 8) >> 2) * 3) % 6 === 0;
    g.p(7 + i, y, y < t + 2 && i < 20 ? shell.a : seam ? shell.c : i > 22 ? shell.c : shell.b);
  } });
  [[10, 12], [14, 9], [18, 7], [22, 6], [26, 7], [30, 9], [33, 12]].forEach(([x, y]) => g.p(x, y, '#c8d4d8', 1, 2));
  g.line(ink);
  const h = new Art(W, H);
  h.p(3, 17, OAK.a, 5).p(3, 18, OAK.b, 5).p(4, 19, OAK.a, 35).p(4, 20, OAK.b, 35).p(5, 21, OAK.b, 33).p(5, 22, OAK.a, 32).p(6, 23, OAK.b, 30).p(7, 24, OAK.c, 27).p(9, 25, OAK.d, 23);
  for (let x = 10; x < 36; x += 5) h.p(x, 20, '#241612', 2, 2);
  h.rows(['.y.y...', '.ggggg.', 'yggegggg', 'ygggggww', '.gggrrr.', '.gggggg.', '.ggg....', 'ggg.....'], { g: '#4a9a6a', y: '#f2b632', e: '#fff8e0', w: '#fff8e0', r: RED.b }, 37, 11);
  tones('#143828', '#4a9a6a');
  over(g, h.line(ink));
  const dx = [-2, 0, 2, 0][f % 4], up = f % 4 === 3 ? 1 : 0;
  for (let k = 0; k < 5; k++) for (let j = 0; j < 6 - up; j++) g.p(11 + k * 5 + Math.round((dx * j) / 5), 23 + j, j > 3 - up ? WOOD.a : WOOD.b);
  if (f % 4 === 1) g.p(45, 12, '#ffffff', 2, 2); else if (f % 4 === 2) g.p(45, 10, '#ffffff', 3, 2).p(46, 12, '#d4dce8', 2); else if (f % 4 === 3) g.p(46, 8, '#ffffff', 2, 2).p(45, 11, '#d4dce8');
  return g;
}

const four = (draw: (f: number) => Grid): Grid[] => [0, 1, 2, 3].map(draw);
export const BOATS: Record<string, Boat> = {
  sampan: { frames: [sampan(0), sampan(1)], mast: [25, 6], sink: 20, pole: 10 },
  trawler: { frames: [trawler()], mast: [16, 2], sink: 23, pole: 2 },
  junk: { frames: [junk()], mast: [17, 2], sink: 28, pole: 2 },
  longship: { frames: [0, 1, 2, 3].map(longship), mast: [20, 1], sink: 24, pole: 2 },
  longtail: { frames: [longtail(0), longtail(1)], mast: [28, 3], sink: 21, pole: 13 },
  outrigger: { frames: [outrigger()], mast: [17, 6], sink: 27, pole: 4 },
  gondola: { frames: [gondola(0), gondola(1)], mast: [29, 7], sink: 21, pole: 10 },
  reedboat: { frames: [reedboat()], mast: [18, 1], sink: 24, pole: 2 },
  dhow: { frames: [dhow()], mast: [18, 7], sink: 29, pole: 4 },
  dragonboat: { frames: four(dragonboat), mast: [7, 5], sink: 19, pole: 8 },
  steamer: { frames: four(steamer), mast: [15, 10], sink: 30, pole: 6 },
  turtleship: { frames: four(turtleship), mast: [22, 5], sink: 25, pole: 3 },
};

/* ---------- animals ---------- */
export const make = (rows: string[], pal: Pal): Grid => {
  const w = Math.max(...rows.map(r => r.length));
  return new Art(w + 2, rows.length + 2).rows(rows, pal, 1, 1).line(ink);
};
const FUR: Pal = { o: '#f2a04a', O: '#c8702c', h: '#ffc47a', w: '#fff6e6', W: '#e6d2b4', n: '#e8788a', e: '#2e1a0e', c: '#a8581e' };
tones('#5a2a10', ...Object.values(FUR));
INKS[FUR.e] = '#5a2a10';
const CAT_TOP = ['.o......h..h', 'oo......hooo', 'o.......eooe', 'oo......owwo', '.ohhOhhOoWn.', '..ooOooOooo.', '..Oowwwwoo..'];
/** Walk (2), sit (2, the tail flicks), sleep. */
export const CAT: Grid[] = [
  make([...CAT_TOP, '..o.O..o.O..', '..w.W..w.W..'], FUR),
  make([...CAT_TOP, '...oO...oO..', '...wW...wW..'], FUR),
  make(['..h..h..', '..hooo..', '..eooe..', '..owwo..', '..hoWn..', '.hoOww..', 'ooOoww..', 'oohooo..', '.oowwww.'], FUR),
  make(['..h..h..', '..hooo..', '..eooe..', '..owwo..', 'o.hoWn..', 'ohoOww..', '.oOoww..', '.ohooo..', '.oowwww.'], FUR),
  make(['..hh.h..h..', '.hoOohooo..', 'hoOooocooc.', 'oOoooooWwo.', '.ooWWWwwn..'], FUR),
];

const COAT: Pal = { w: '#fffaf0', W: '#ddd0bc', b: '#a8683a', B: '#7c4826', e: '#2e1a0e', r: '#d8433c', t: '#f08a98' };
tones('#4a2a16', COAT.w, COAT.W, COAT.b, COAT.B, COAT.t);
/** Walk (2), sit (2, the tail wags), lie down. */
export const DOG: Grid[] = [
  make(['w.......bwwb.', 'ww.....bbwwbb', '.w.....Beweb.', '.w......wwwwe', '.wwwbbwwrrww.', '..wbbbbwwww..', '..wwbbwwwwW..', '..w.W..w.W...', '..w.W..w.W...'], COAT),
  make(['........bwwb.', 'ww.....bbwwbb', 'ww.....Beweb.', '.w......wwwwe', '.wwwbbwwrrww.', '..wbbbbwwww..', '..wwbbwwwwW..', '...wW...wW...', '...wW...wW...'], COAT),
  make(['...bwwb.', '..bbwwbb', '..Beweb.', '...wwwwe', '...rrtw.', '..wbww..', '.wbbwwW.', 'wwbbwwW.', '.wwwwwww'], COAT),
  make(['...bwwb.', '..bbwwbb', '..Beweb.', '...wwwwe', '...rrtw.', 'w.wbww..', 'wwbbwwW.', '.wbbwwW.', '.wwwwwww'], COAT),
  make(['......bwwb.', '.....bbwwbb', '.wwbbwBeweb', 'wwbbbbwwwwe', '.wwwwWWwww.'], COAT),
];

const SEA: Pal = { a: '#c8e88a', b: '#8cc45a', c: '#5a9446', d: '#3c6c3c', s: '#f0dc9a', S: '#cdae68', e: '#24402a', m: '#a8d070' };
tones('#24402a', SEA.a, SEA.b, SEA.c, SEA.d, SEA.m, SEA.e);
tones('#5c5a2c', SEA.s, SEA.S);
const SHELL = ['...aabbb...', '.abbdbbdbc.', 'abdaabdbbdc', 'bbdabcdbcdc', 'bcdbbcdbcdc', '.cbdccdccc.', '...ccccc...'];
/** Swimming, seen from a little above: front flippers sweep. */
export const TURTLE: Grid[] = [0, 1, 2, 1].map(f => {
  const g = new Art(20, 17);
  const far = [['.....ss', '....sSs', '....sS.'], ['...s...', '...sS..', '....sS.'], ['.......', '.ssS...', '..sssS.']][f];
  g.rows(far, SEA, 6, 1);
  g.rows([...far].reverse(), SEA, 6, 11);
  g.rows(['ss.', '.sS'], SEA, 1, f === 1 ? 4 : 3).rows(['.sS', 'ss.'], SEA, 1, f === 1 ? 10 : 11);
  g.rows(['.sss.', 'sssse', 'SssSs', '.SSS.'], SEA, 13, 6);
  g.line(ink);
  const s = new Art(20, 17).rows(SHELL, SEA, 3, 4).line(ink);
  g.px = g.px.map((c, i) => s.px[i] ?? c);
  return g;
});
export const HATCHLING: Grid[] = [0, 1].map(f => make(f ? ['.....s...', '.aabbs...', 'abdbdcss.', 'bdcdccse.', '.cccc....', '.....s...'] : ['...s.....', '.aabb....', 'abdbdcss.', 'bdcdccse.', '.cccc....', '...s.....'], SEA));

const BIRD: Pal = { w: '#ffffff', W: '#dfe4ec', g: '#b8c2d0', k: '#2e3040', r: '#e0403c', y: '#d8b060', l: '#4a4a5a' };
tones('#5a6478', BIRD.w, BIRD.W, BIRD.g);
tones('#1c1e2c', BIRD.k, BIRD.l);
tones('#6c1820', BIRD.r);
tones('#6a5026', BIRD.y);
/** A red-crowned crane: wings high, half raised, half lowered, low. Play them there and back. */
export const CRANE: Grid[] = [0, 1, 2, 3].map(f => {
  const y = 12, W = 32, H = 26;
  const wing = [
    ['k..k.......', 'kk.kk......', '.kkkkw.....', '.kkkwww....', '..kwwwww...', '...wwwwww..', '...wwwwwww.', '....wwwwwww', '.....wwwwww', '......wwwww'],
    ['kk.kk......', '.kkkkww....', 'kkkkwwwww..', '..kkwwwwwww', '....wwwwwww', '......wwwww'],
    ['......wwwww', '....wwwwwww', '..kkwwwwwww', 'kkkkwwwwwW.', '.kkkkwwW...', 'kk.kk......'],
    ['......wwwww', '.....wwwwww', '....wwwwwww', '...wwwwwwW.', '...wwwwwW..', '..kwwwwW...', '.kkkwwW....', '.kkkkW.....', 'kk.kk......', 'k..k.......'],
  ][f];
  const high = f < 2, top = high ? y - wing.length + 1 : y;
  // the far wing shows ahead of the near one, in shade
  const g = new Art(W, H).rows(wing.map(r => r.replace(/[wW]/g, 'g')), BIRD, 11, high ? top - 1 : top + 1).line(ink);
  const over = (o: Art): void => { g.px = g.px.map((c, i) => o.px[i] ?? c); };
  over(new Art(W, H).rows([
    '....................rr', '..................kkww', '....wwwwwwwwww..kkkk..', '...WwwwwwwwwwwwkkkK...', '....WWWWwwwwwWW.......',
  ], { ...BIRD, K: BIRD.k }, 5, y - 3).line(ink));
  // legs and beak are too thin for an outline
  g.p(2, y, BIRD.l, 5).p(1, y + 1, BIRD.l, 3).p(27, y - 2, BIRD.y, 3);
  // the near wing grows out of the body, so its outline stops there
  const near = new Art(W, H).rows(wing, BIRD, 5, top).line(ink), edge = ink(BIRD.w);
  g.px = g.px.map((c, i) => near.px[i] === edge && (c === BIRD.w || c === BIRD.W) ? c : near.px[i] ?? c);
  return g;
});

const SKIN = { a: '#8ea6d0', b: '#5f78a8', c: '#46598a', d: '#34426c', ink: '#1c2646', belly: '#f0f4f8', fold: '#b8c6d8' };
tones(SKIN.ink, SKIN.a, SKIN.b, SKIN.c, SKIN.d, SKIN.belly, SKIN.fold);
const FOAM = '#ffffff', FOAM2 = '#cdeefa';
const FLUKE = ['aa......aa', 'abb....bbc', '.abb..bbc.', '..abbbbc..', '....bc....', '....bc....'];
const PALW: Pal = { a: SKIN.a, b: SKIN.b, c: SKIN.c, d: SKIN.d };
/** Back at the surface, blowing (3 frames), then the tail as it dives. */
export const WHALE: Grid[] = [0, 1, 2, 3, 4].map(f => {
  const W = 50, H = 36, g = new Art(W, H), water = 31;
  if (f < 4) {
    // tail stalk and flukes, behind
    if (f) g.rows(FLUKE, PALW, 1, 14).rows(['.abc....', '.abbc...', '..abbc..', '..abbbc.', '...abbbc', '...bbbbb', '....bbbb', '....bbbb', '.....bbb'], PALW, 4, 20);
    const tops = f ? [27, 25, 23, 22, 21, 20, 19, 18, 18, 17, 17, 16, 16, 16, 15, 15, 15, 15, 15, 15, 15, 15, 16, 16, 16, 17, 17, 18, 19, 20, 21, 23, 26]
      : [30, 29, 28, 28, 27, 27, 26, 26, 26, 25, 25, 25, 25, 25, 25, 25, 26, 26, 26, 27, 27, 28, 28, 29, 30];
    const x0 = f ? 11 : 15;
    tops.forEach((t, i) => { for (let y = t; y <= water; y++) {
      const d = y - t, u = i / tops.length;
      let col = d < 2 && u < 0.8 ? SKIN.a : d < 7 ? SKIN.b : SKIN.c;
      // a pale, pleated throat under the line of the mouth
      const jaw = Math.round(28 - Math.sin(Math.min(1, (u - 0.4) / 0.45) * 1.57) * 4);
      if (f && u > 0.4 && y >= jaw) col = y === jaw ? SKIN.d : (y - jaw) % 2 ? SKIN.belly : SKIN.fold;
      g.p(x0 + i, y, col);
    } });
    if (f) {
      g.p(36, 20, SKIN.ink, 2, 2).p(36, 20, '#ffffff');
      g.rows(['abbb..', '.abbb.', '..bbbc', '...bcc'], PALW, 24, 26);
      g.p(30, 17, SKIN.ink, 2);
    } else g.rows(['..a', '.ab', 'abb'], PALW, 24, 22);
    g.line(ink);
    if (f) {
      // the spout opens out and falls
      const j = [['.w.w.', '..w..', '..w..', '..v..'], ['.ww.ww.', 'wvwwwvw', 'w..w..w', '...w...', '...w...', '...v...'], ['w.ww.ww.w', '.wvwwwvw.', 'w...w...w', 'v...w...v', '....w....', '....v....', '....v....']][f - 1];
      g.rows(j, { w: FOAM, v: FOAM2 }, 31 - Math.floor(j[0].length / 2), 15 - j.length);
    }
  } else {
    g.rows(['.aaa..........aaa.', 'aabbbb......bbbbcc', '.abbbbbb..bbbbbcc.', '...abbbbbbbbbcc...', '.....abbbbbcc.....', '.......abbc.......', '.......abbc.......', '......abbbcc......', '......abbbcc......', '.....abbbbbcc.....', '.....abbbbbcc.....'], PALW, 17, 21).line(ink);
  }
  // foam where it breaks the surface
  for (let x = 0; x < W; x++) if (g.at(x, water) && g.at(x, water) !== null) {
    g.p(x, water, (x >> 1) % 3 ? FOAM : FOAM2);
    for (let y = water + 1; y < H; y++) g.px[y * W + x] = null;
  }
  const xs = Array.from({ length: W }, (_, x) => x).filter(x => g.at(x, water));
  g.p(xs[0] - 3, water, FOAM, 3).p(xs[xs.length - 1] + 1, water, FOAM, 3).p(xs[0] + 1, water + 1, FOAM2, Math.floor(xs.length * 0.4)).p(xs[xs.length - 1] - 7, water + 1, FOAM2, 5);
  return g;
});
