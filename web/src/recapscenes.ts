// The recap pictures that are places in the game: a market stall for the most cooked dish, the pantry, a picnic with the best
// plates, a trail over an island with a stop for each moment of the year, and the boats of the chefs on their way to
// the player's harbor. Buildings, boats, animals and trees are the ones of the map (recapworld.ts has the ground).
import { lantern } from './art';
import { D } from './core';
import { ingName, ingPic } from './dex';
import { flagColors } from './flags';
import { flagPole } from './flagpole';
import { boatPic, gridPic } from './fleet';
import { wrap } from './game/postcard';
import { bestOf, isYear, momentsOf, nameOf, shortDate, type Moment, type RecapCook } from './game/recap';
import type { ItemId } from './game/shop';
import { house } from './houses';
import { HOMES } from './homeart';
import { landPic } from './landpic';
import { CAPYBARA, FOX, REDPANDA, balloon } from './lifeart';
import { canvas, put, star, up, type Ctx, type Pal } from './pix';
import { bigger } from './postcard';
import { Page, RH, RW, flip, grid, landName, light, mix, rnd, short, tint, vivid, type Scene } from './recappage';
import { B, S, fit, letters, lines, widthOf, type Ink } from './recaptype';
import { DRIFT, PINE, TEAK, UMBER, boards, canopy, chalkboard, cobbles, dusk, earth, fill, gingham, heap, hills, order, parchment, sea as openSea, turf, wicker } from './recaptexture';
import { AH, AW, beam, board, islands, rope, stand, tree, treesOf } from './recapworld';
import { BOATS, CAT, CRANE, DOG, TURTLE, WHALE, type Grid } from './shopart';
import { lighthousePic } from './sky';

/** Paint on wood. */
const PAINT: Ink = { face: '#fff3d0', line: 2, edge: '#3a2012' }, BIG: Ink = { face: '#fff6da', line: 5, edge: '#3a1a10', depth: 7, side: '#c8482e' };
const PEN = '#4a2c1c', CHALK = '#f4f0e0';
const regionOf = (land: string): string => (D.cuisines as { id: string; region: string }[]).find(c => c.id === land)?.region ?? 'europe';
/** A stage of map pixels, laid under the photos and the lettering. */
const stage = (): { cv: HTMLCanvasElement; c: Ctx } => canvas(AW, AH);
const show = (p: Page, cv: HTMLCanvasElement): void => { p.c.drawImage(cv, 0, 0, RW, RH); };
/** Who it is by, on a small board at the foot of a scene; in grid units, centred on `x`. */
function signed(p: Page, x: number, y: number): void {
  const t = `${p.s.by} on Flavor Atlas`, w = Math.ceil((widthOf(t, B) + 28) / 2), q = canvas(w + 3, 18);
  board(q.c, 0, 0, w, 14, 1, { calm: true, ramp: TEAK, nails: false });
  p.c.drawImage(q.cv, Math.round((x - w) / 2) * 2, y, q.cv.width * 2, 36);
  p.text(t, B, '#fff3d0', x, y + 8, 1, 'c');
}
/** An animal of the map, twice as large on the same pixels. */
const pet = (c: Ctx, all: Grid[], x: number, y: number, left = false): void => stand(c, up(gridPic(all[2] ?? all[0], left)), x, y);
/** A paper tag; in map pixels. */
const slip = parchment;
/** A slate in a wooden frame, with a ledge and two ends of chalk. */
function slate(c: Ctx, x: number, y: number, w: number, h: number): void {
  put(c, x + 3, y + 4, 'rgba(24,10,24,.36)', w, h);
  beam(c, x, y, w, 6, { ramp: TEAK }); beam(c, x, y + h - 6, w, 6, { ramp: TEAK }); beam(c, x, y, 6, h, { ramp: TEAK }); beam(c, x + w - 6, y, 6, h, { ramp: TEAK });
  chalkboard(c, x + 5, y + 5, w - 10, h - 10, x);
  put(c, x + w - 25, y + h - 7, '#c8ccc8', 9, 2); put(c, x + w - 25, y + h - 8, '#ffffff', 9); put(c, x + w - 14, y + h - 7, '#e08a9a', 5, 2); put(c, x + w - 14, y + h - 8, '#ffc4cc', 5);
}
/** Dishes to show, drawn ones only once. */
const shown = (s: Scene, n: number): RecapCook[] => s.facts.picks.filter((q, i, all) => s.shots.has(q.id) || all.findIndex(z => z.dish === q.dish) === i).slice(0, n);

/* ---------- the stall ---------- */
/** Two cloth colours from a land's flag, a strong one and a pale one. */
function clothOf(land: string): [string, string] {
  const cols = flagColors(land, 4), strong = cols.filter(q => vivid(q) > 60).sort((a, b) => light(a) - light(b)), other = strong.find(q => q !== strong[0] && light(q) > 0.45);
  return [strong[0] ?? '#c8482e', other && !cols.some(q => light(q) > 0.88) ? other : '#fbf3e0'];
}
const straw = (c: Ctx, x: number, y: number, w: number): void => { for (let i = 0; i < w - 3; i += 2) { const n = rnd(x + i, y), h = 1 + Math.floor(n * 3); put(c, x + i, y - h + 3, n > 0.6 ? '#fbe6a0' : n > 0.3 ? '#e0b45c' : '#a87434', n > 0.5 ? 3 : 1, h); } };
/** A crate of one ingredient. */
function crate(c: Ctx, id: string, x: number, y: number, w: number): void {
  const pic = ingPic(id), n = Math.max(2, Math.floor((w - 6) / 11));
  put(c, x, y + 8, '#2e180e', w, 10);
  for (const [row, dy] of [[0, 0], [1, 5]]) for (let i = 0; i < n - row; i++) c.drawImage(pic, Math.round(x + (w * (i + 0.5 + row / 2)) / n - pic.width / 2), y + 14 + dy - pic.height);
  straw(c, x + 2, y + 13, w - 4);
  put(c, x + 3, y + 34, 'rgba(24,10,24,.36)', w, 3);
  for (const dy of [16, 25]) beam(c, x, y + dy, w, 10, { ramp: PINE, seed: dy + x, nails: true });
  for (const a of [x, x + w - 6]) beam(c, a, y + 14, 6, 22, { ramp: PINE, seed: a });
}
export function stall(s: Scene): HTMLCanvasElement {
  const { facts, data } = s, d = data.dishes[facts.topDish], cooks = facts.cooks.filter(q => q.dish === d.id), p = new Page(s), { cv, c } = stage(), region = regionOf(d.land), kinds = treesOf(d.land), cloth = clothOf(d.land);
  turf(c, 0, 0, AW, AH, d.land.length + 3);
  // the street
  const kerb = (x: number) => 410 + Math.round((hills(x, 3, 22, 2) - 0.5) * 9);
  earth(c, 0, 400, AW, 20, 4, (x, y) => y >= kerb(x) - 2 && y < 420);
  cobbles(c, 0, 400, AW, AH - 400, 5, (x, y) => y >= kerb(x) + 2);
  // the village behind it
  for (const [i, x, y] of [[2, 14, 70], [1, 258, 84]] as const) stand(c, up(house(region, i + 1).cv), x, y);
  for (const [i, x, y] of [[0, 46, 28], [1, 88, 20], [0, 184, 22], [1, 226, 34], [0, 4, 200], [1, 268, 216], [1, 2, 300], [0, 266, 320], [0, 0, 396], [1, 270, 398]] as const) tree(c, `${kinds[i % kinds.length]}${(x + y) % 3}`, x, y);

  // the stall: a dark inside, shelves, posts, the counter and the cloth over it
  const L = 26, R = AW - 26, W = R - L;
  put(c, L - 6, 424, 'rgba(24,30,24,.34)', W + 20, 8);
  boards(c, L, 158, W, 190, 15, { ramp: UMBER });
  for (let j = 0; j < 14; j++) put(c, L, 158 + j, `rgba(14,6,10,${0.6 - j * 0.04})`, W);
  for (const y of [214, 268, 322]) { beam(c, L, y, 34, 6, { ramp: TEAK }); beam(c, R - 34, y, 34, 6, { ramp: TEAK }); put(c, L, y + 6, 'rgba(10,4,12,.45)', 33, 3); put(c, R - 33, y + 6, 'rgba(10,4,12,.45)', 33, 3); }
  const jars = facts.pantry.filter(q => !d.flavors.includes(q.id)).slice(0, 12);
  jars.forEach((q, i) => { const pic = ingPic(q.id), side = i % 2, row = 2 - (Math.floor(i / 4) % 3), x = side ? R - 26 + (i % 4 > 1 ? 16 : 0) : L + 10 + (i % 4 > 1 ? 15 : 0); c.drawImage(pic, Math.round(x - pic.width / 2), 214 + row * 54 - pic.height); });
  for (const x of [L + 13, R - 27]) c.drawImage(lantern(), x, 164);
  for (const x of [L - 8, R - 2]) { beam(c, x, 128, 11, 298, { ramp: TEAK, seed: x }); rope(c, x, 184, 11, 4); }
  // counter
  board(c, L - 2, 346, W + 4, 80, 5, { calm: true });
  for (let j = 0; j < 6; j++) put(c, L - 2, 349 + j, `rgba(24,8,20,${0.42 - j * 0.07})`, W + 4);
  beam(c, L - 11, 336, W + 22, 13, { ramp: PINE, ends: true });
  canopy(c, 8, 116, AW - 16, 52, cloth);
  for (const x of [60, 202]) beam(c, x, 96, 9, 26, { ramp: TEAK });
  board(c, 28, 16, AW - 56, 90, 5);
  for (let i = 0; i < 5; i++) star(c, AW / 2 - 29 + i * 12, 93, i < (data.stars[d.land] ?? 0));
  c.drawImage(flagPole(d.land, true, 0, false), 226, 86);
  // what goes in it, and the slate with the count
  const flavors = d.flavors.slice(0, 3), cw = 47;
  flavors.forEach((q, i) => crate(c, q, 20 + i * (cw + 5), 386, cw));
  const bx = flavors.length ? 184 : 98;
  slate(c, bx, 376, 72, 74);
  for (const x of [bx + 5, bx + 63]) beam(c, x, 448, 5, 11, { ramp: TEAK });
  pet(c, DOG, 34, 472);
  show(p, cv);

  const own = d.native && d.native !== d.name ? d.native : d.name, set = lines(own, 396, 140, 104), rows = set.rows.map(r => letters(r, set.px, { ...BIG, line: 4, depth: 5, side: mix(cloth[0], '#1a0a10', 0.15) })), step = Math.max(...rows.map(r => r.height)) - 2;
  rows.forEach((r, i) => p.word(r, RW / 2 - r.width / 2, 108 - (rows.length * step) / 2 + i * step));
  p.food(bestOf(cooks), RW / 2, 528, 316, { edge: 1, shadow: 0.4 });
  const under = own === d.name ? landName(d.land) : d.name, name = letters(under, fit(under, 440, 34, 38), PAINT);
  p.word(name, RW / 2 - name.width / 2, 724 - name.height / 2);
  flavors.forEach((q, i) => {
    const x = 40 + i * (cw + 5) * 2 + cw, t = wrap(ingName(q), 2, v => widthOf(v, S) <= cw * 2 - 14), h = 8 + t.length * 13;
    p.c.save(); p.c.scale(2, 2); slip(p.c, x / 2 - cw / 2 + 1, 412, cw - 2, Math.ceil(h / 2)); p.c.restore();
    t.forEach((v, k) => p.text(v, S, PEN, x, 828 + k * 13, 1, 'c'));
  });
  const days = [...new Set(cooks.map(q => q.day))], mx = (bx + 36) * 2, once = cooks.length < 2, num = letters(once ? shortDate(days[0]) : `x${cooks.length}`, once ? 26 : 54, { face: CHALK });
  p.word(num, mx - num.width / 2, 774);
  const said = once ? [data.period.slice(0, 4)] : days.length < 3 ? days.map(shortDate) : [`${shortDate(days[0])} to`, shortDate(days[days.length - 1])];
  said.forEach((q, i) => p.text(q, B, '#c8d8c8', mx, 774 + num.height + 9 + i * 17, 1, 'c'));
  signed(p, RW / 2, 922);
  return p.cv;
}

/* ---------- the pantry ---------- */
export function pantry(s: Scene): HTMLCanvasElement {
  const p = new Page(s), { cv, c } = stage(), { facts, data } = s, items = facts.pantry.slice(0, 16), cols = Math.min(4, Math.max(2, items.length)), rows = Math.ceil(items.length / cols), rowH = 66, topY = 66;
  boards(c, 0, 0, AW, AH, 21, { ramp: TEAK, up: true });
  // a window on the land cooked most fills what the shelves leave free
  const end = topY + Math.max(1, rows) * rowH, free = 344 - end;
  if (free > 60) {
    const h = Math.min(130, free - 14), w = Math.min(190, Math.round(h * 1.5)), x = Math.round((AW - w) / 2), y = end + Math.round((free - h) / 2) + 4;
    beam(c, x - 6, y - 6, w + 12, h + 12);
    c.drawImage(landPic({ land: facts.topLand, w: w, h, k: 1, stars: data.stars[facts.topLand] ?? 0 }), x, y);
    put(c, x, y, 'rgba(20,20,40,.35)', w, 2); put(c, x, y, 'rgba(20,20,40,.35)', 2, h);
    beam(c, x + Math.round(w / 2) - 2, y - 2, 4, h + 4); beam(c, x - 2, y + Math.round(h / 2) - 2, w + 4, 4); beam(c, x - 10, y + h + 4, w + 20, 7);
  }
  // the cupboard: a dark back, sides, and a board under each row
  const X = 10, W = AW - 20, deep = rows * rowH;
  put(c, X + 3, topY + 6, 'rgba(24,10,8,.35)', W + 2, deep + 4);
  boards(c, X, topY - 4, W, deep + 4, 24, { ramp: UMBER, up: true, calm: true });
  for (let r = 0; r < rows; r++) for (let j = 0; j < 9; j++) put(c, X, topY + r * rowH + (r ? 0 : -2) + j, `rgba(20,8,8,${0.5 - j * 0.055})`, W);
  const cw = (W - 12) / cols, most = items[0]?.cooks ?? 1;
  items.forEach((q, i) => {
    // the more it was used, the more of it stands there
    const col = i % cols, r = Math.floor(i / cols), in_ = r === rows - 1 ? items.length - r * cols : cols, off = ((cols - in_) * cw) / 2, x = X + 6 + off + (col + 0.5) * cw, y = topY + r * rowH + rowH - 25, small = ingPic(q.id), pic = up(small), n = q.cooks > most * 0.6 ? 3 : q.cooks > most * 0.3 ? 2 : 1;
    if (n > 1) for (const k of n === 3 ? [-1, 1] : [1]) { const ghost = canvas(pic.width, pic.height); ghost.c.drawImage(pic, 0, 0); ghost.c.globalAlpha = 0.45; ghost.c.drawImage(tint(pic, '#2a140c'), 0, 0); c.drawImage(ghost.cv, Math.round(x - pic.width / 2 + k * 14), y - pic.height - 1); }
    put(c, Math.round(x - pic.width / 2) + 3, y - 1, 'rgba(16,6,6,.5)', pic.width - 2, 2);
    c.drawImage(pic, Math.round(x - pic.width / 2), y - pic.height + 1);
  });
  for (let r = 0; r < rows; r++) { const y = topY + r * rowH + rowH - 25; beam(c, X - 2, y, W + 4, 7, { seed: r }); for (let j = 0; j < 5; j++) put(c, X, y + 7 + j, `rgba(12,4,12,${0.5 - j * 0.1})`, W); }
  beam(c, X - 6, topY - 8, 9, deep + 6); beam(c, X + W - 3, topY - 8, 9, deep + 6, { seed: 3 }); beam(c, X - 9, topY - 13, W + 18, 10, { ends: true });
  for (let j = 0; j < 4; j++) put(c, X - 6, topY + deep - 2 + j, `rgba(12,4,12,${0.4 - j * 0.09})`, W + 14);
  // the counter with a slate and the best plates
  const cy = 352;
  put(c, 0, cy - 6, 'rgba(24,10,8,.3)', AW, 6);
  boards(c, 0, cy, AW, AH - cy, 21, { ramp: PINE });
  beam(c, -3, cy - 6, AW + 6, 9, { ramp: PINE });
  for (let j = 0; j < 4; j++) put(c, 0, cy + 3 + j, `rgba(60,20,20,${0.3 - j * 0.07})`, AW);
  slate(c, 10, cy + 14, 96, 92);
  // garlic and chillies hang from the beam
  board(c, 66, 8, 138, 40, 3);
  for (const x of [80, 186]) { put(c, x, 0, '#e2c48a', 2, 9); put(c, x + 1, 0, '#8a6a42', 1, 9); }
  braid(c, 24, 0, 'garlic'); braid(c, 40, 0, 'chilli'); braid(c, 258, 0, 'garlic');
  pet(c, CAT, 228, topY - 11, true);
  show(p, cv);

  const full = isYear(data.period) ? data.period : nameOf(data.period), title = letters(full, fit(full, 240, 52, 66), { ...BIG, line: 3, depth: 4 });
  p.word(title, 270 - title.width / 2, 56 - title.height / 2);
  items.forEach((q, i) => {
    const col = i % cols, r = Math.floor(i / cols), in_ = r === rows - 1 ? items.length - r * cols : cols, off = ((cols - in_) * cw) / 2, x = Math.round(2 * (X + 6 + off + (col + 0.5) * cw)), y = 2 * (topY + r * rowH + rowH - 21), w = Math.floor(cw) - 3, t = wrap(ingName(q.id), 2, v => widthOf(v, S) <= w * 2 - 34);
    p.c.save(); p.c.scale(2, 2); slip(p.c, Math.round(x / 2 - w / 2), y / 2, w, 16); p.c.restore();
    t.forEach((v, k) => p.text(v, S, PEN, x - w + 6, y + (t.length > 1 ? 4 : 11) + k * 12));
    p.text(String(q.cooks), B, '#b8322a', x + w - 6, y + 9, 1, 'r');
  });
  const sx = 34, sr = 196;
  ([['Cooks', facts.cooks.length], ['Dishes', facts.dishes], ['Lands', facts.lands.length], ['New stars', facts.newStars]] as const).forEach(([a, b], i) => {
    const y = 2 * cy + 52 + i * 38, n = letters(String(b), 28, { face: CHALK });
    p.text(a, B, '#c8d8c8', sx, y + 7); p.word(n, sr - n.width, y + 2);
  });
  const best = shown(s, 3), at = best.length === 1 ? [[380, 812, 220]] : best.length === 2 ? [[310, 790, 170], [450, 850, 160]] : [[306, 778, 154], [454, 788, 146], [384, 872, 140]];
  best.forEach((q, i) => p.food(q, at[i][0], at[i][1], at[i][2]));
  signed(p, 116, 926);
  return p.cv;
}
const GARLIC = ['...kk....', '...kwk...', '..kwwdk..', '.kwWwwdk.', 'kwWwwdwdk', 'kwWwwdwdk', 'kwwwwdwdk', '.kwwwddk.', '..kkkkk..'];
const bulb = (c: Ctx, x: number, y: number): void => { c.drawImage(grid(GARLIC, { k: '#6a5060', w: '#f1e6da', W: '#ffffff', d: '#cdb4c4' }), x, y); };
function braid(c: Ctx, x: number, y: number, what: 'garlic' | 'chilli'): void {
  put(c, x, y, '#8a6a42', 1, 44);
  for (let i = 0; i < 6; i++) {
    const X = x + (i % 2 ? 0 : -6), Y = y + 5 + i * 7;
    if (what === 'garlic') bulb(c, X - 1, Y - 1);
    else { const d = i % 2 ? 1 : -1, a = i % 2 ? x + 1 : x - 2; for (let k = 0; k < 6; k++) { put(c, a + d * Math.floor(k * 0.7), Y + k, '#5a1010', k > 4 ? 1 : 4); if (k < 5) put(c, a + d * Math.floor(k * 0.7) + 1, Y + k, k < 2 ? '#f07a58' : '#d8332c', 2); } put(c, a, Y - 1, '#3f8a4a', 3); }
  }
}

/* ---------- the picnic ---------- */
const LEMON = ['.......kk.......', '......kggk......', '....kkkggkkk....', '...kYYyyyyyyk...', '..kYYYyyyyyyyk..', '.kYYyyyyyyyyyok.', '.kYYyyyyyyyyyok.', 'kYYyyyyyyyyyyook', 'kYyyyyyyyyyyyook', 'kYyyyyyyyyyyyook', '.kyyyyyyyyyyook.', '.kyyyyyyyyyoook.', '..kyyyyyyyoook..', '...kkyyyoookk...', '.....kkook......', '.......kk.......'];
const CHERRY = ['..........kkk.', '.......kkkggGk', '......kgkGGgk.', '.....kg.kgkkk.', '....kg...kg...', '...kg.....kg..', '.kkgkk...kkgkk', 'krrrrrk.krrrrr', 'krWrrdk.krWrrd', 'krrrrdk.krrrrd', 'krrrddk.krrrdd', '.kdddk...kddd.', '..kkk.....kkk.'];
const LEAFY: Pal = { k: '#17503a', g: '#3f9a54', G: '#9ad67a', d: '#2a7446' };
/** The checks of the cloth, by month: base, single stripe, crossing. */
const CHECKS: [string, string, string][] = [
  ['#f8f2e4', '#9cb8dc', '#4a78b8'], ['#fbf1e6', '#eea09a', '#cf4a4a'], ['#f8f2de', '#a4cf94', '#5a9e54'], ['#fdf4d8', '#f4d070', '#e0a42c'], ['#f8f2e4', '#8fd0c0', '#3a9a88'], ['#fbf1e6', '#f4a8b8', '#d85a7c'],
  ['#f6f4ea', '#8cc4e4', '#3a8cc4'], ['#fbf1de', '#f4a884', '#dc6440'], ['#fbf3dc', '#ecc07a', '#c8862c'], ['#fbf0dc', '#f0b070', '#d4702c'], ['#faf0dc', '#dc8c88', '#ac3438'], ['#fbf3e6', '#e88884', '#c43a3c'],
];
/** How many plates stand in each row of the cloth. */
const SEATS = [[1], [1, 1], [1, 2], [2, 2], [2, 1, 2], [2, 2, 2], [2, 3, 2], [3, 2, 3], [3, 3, 3]];
export function picnic(s: Scene): HTMLCanvasElement {
  const p = new Page(s), { cv, c } = stage(), { data, facts } = s, year = isYear(data.period), m = year ? 12 : Number(data.period.slice(5)), [base, mid, dark] = CHECKS[m - 1], kinds = treesOf(facts.topLand);
  turf(c, 0, 0, AW, AH, m * 7 + 2, undefined, 0.75);
  const T = 122, H = 330, L = 17, W = AW - 34;
  gingham(c, L, T, W, H, 14, [base, mid, dark], m);
  for (const [i, x, y] of [[0, 12, 40], [1, 50, 26], [0, 96, 20], [1, 168, 20], [0, 218, 28], [1, 258, 42], [1, 2, 92], [0, 268, 100], [0, -2, 210], [1, 272, 236], [1, -2, 340], [0, 272, 368], [0, 4, 470], [1, 264, 478]] as const) tree(c, `${kinds[i % kinds.length]}${Math.abs(x + y) % 3}`, x, y);
  basket(c, 214, 88);
  const fruit = year || m % 2 ? grid(LEMON, { k: '#7a4a12', y: '#ffd23c', Y: '#fff0a0', o: '#eaa21c', g: '#3f8a4a' }) : grid(CHERRY, { ...LEAFY, k: '#4a1018', r: '#d4283a', d: '#9e1a2c', W: '#ffc0b8' });
  pet(c, CAPYBARA, 52, 119); pet(c, FOX, 48, 476); pet(c, DOG, 224, 476, true);
  show(p, cv);

  const word = nameOf(data.period), title = letters(word, fit(word, 420, 124, 170), BIG);
  p.word(title, RW / 2 - title.width / 2, 120 - title.height / 2);
  // the best cooks get the largest places
  const cooks = shown(s, 9), seats = SEATS[cooks.length - 1], tall = (2 * H - 44) / seats.length, at = seats.flatMap((k, r) => Array.from({ length: k }, (_, i) => {
    const w = (2 * W - 36) / k, size = Math.min(w * (k === 1 ? 0.8 : k === 2 ? 0.98 : 1.04), tall * 1.06, 380), lift = k === 1 ? 0 : (i % 2 ? 1 : -1) * (r % 2 ? -1 : 1) * Math.min(12, tall * 0.05);
    return { x: 2 * L + 18 + (i + 0.5) * w + (k === 1 && seats.length === 2 && cooks.length === 2 ? (r ? 40 : -40) : 0), y: 2 * T + 22 + (r + 0.5) * tall + lift, size: size * (1 - rnd(r, i) * 0.08) };
  })), order = at.map((_, i) => i).sort((a, b) => at[b].size - at[a].size);
  // fruit fills the gaps beside a single plate
  if (cooks.length < 6) for (const [x, y] of [[74, 274], [466, 860], [466, 280], [74, 850]]) if (at.every(q => Math.hypot(q.x - x, q.y - y) > q.size / 2 + 26)) p.c.drawImage(bigger(flip(fruit, x > 200, false), 2), x - 16, y - 16);
  cooks.forEach((q, i) => { const a = at[order[i]]; p.food(q, a.x, a.y, a.size); });
  signed(p, RW / 2, 916);
  return p.cv;
}
function basket(c: Ctx, x: number, y: number): void {
  for (let j = 0; j < 6; j++) put(c, x + 1 + j, y + 27 + j, 'rgba(18,34,40,.36)', 44 - j);
  // the handle, bound with willow
  for (let i = 0; i < 42; i++) { const h = Math.round(15 * Math.sqrt(1 - ((i - 20.5) / 21) ** 2)), t = i % 5 < 2; put(c, x + i, y + 11 - h, '#4a2a1c', 1, 6); put(c, x + i, y + 12 - h, t ? '#8a5a30' : '#f8dc9c'); put(c, x + i, y + 13 - h, t ? '#6e4426' : '#dcae66'); put(c, x + i, y + 14 - h, t ? '#6e4426' : '#bc8644'); }
  // bread and a cloth look out
  put(c, x + 6, y + 1, '#5a2e1a', 13, 9); put(c, x + 7, y + 2, '#c87f3c', 11, 8); put(c, x + 7, y + 2, '#f0b868', 9, 2);
  for (const i of [9, 13]) { put(c, x + i, y + 3, '#fbe0a8', 2, 4); put(c, x + i + 2, y + 4, '#8a4a24', 1, 4); }
  fill(c, x + 19, y + 4, 18, 9, (i, j) => (j < Math.abs(i - 8) / 5 ? null : ((i >> 2) + (j >> 2)) % 2 ? (((i + j) & 3) < 2 ? '#d8433c' : '#ee8a80') : i > 13 ? '#e0cfc0' : '#fbf4e8'));
  wicker(c, x - 1, y + 11, 44, 21);
  // a braided rim
  for (let i = 0; i < 46; i++) { put(c, x - 2 + i, y + 9, '#4a2a1c', 1, 5); if (i && i < 45) { const k = (i + 2) % 6; put(c, x - 2 + i, y + 10, k < 3 ? '#f8dc9c' : '#dcae66'); put(c, x - 2 + i, y + 11, k < 2 ? '#dcae66' : k < 4 ? '#bc8644' : '#8a5a30'); put(c, x - 2 + i, y + 12, k < 4 ? '#8a5a30' : '#6e4426'); } }
}

/* ---------- the trail ---------- */
const wordsOf = (m: Moment): string => m.what === 'first' ? 'First cook of the year' : m.what === 'land' ? `First ${landName(m.land!)} dish` : m.what === 'busy' ? `${m.count} cooks in one day` : m.what === 'star' ? `${landName(m.land!)}, ${m.stars} ${m.stars === 1 ? 'star' : 'stars'}` : `${m.count} ${m.count === 1 ? 'like' : 'likes'}`;
export function trail(s: Scene): HTMLCanvasElement {
  const p = new Page(s), { cv, c } = stage(), { data, facts } = s, list = momentsOf(data, facts), n = list.length, low = 404, high = 176, gap = n > 1 ? (low - high) / (n - 1) : 0, kinds = treesOf(facts.topLand);
  const stops = list.map((_, i) => ({ x: i % 2 ? 204 : 66, y: n > 1 ? Math.round(low - i * gap) : 290 })), edge = (y: number) => 9 + 13 * (hills(y, 1, 34, 8) + hills(y, 5, 13, 8) * 0.4);
  const land = (x: number, y: number): boolean => { const t = 108 + 14 * hills(x, 2, 40, 5) + (Math.abs(x - 135) / 135) ** 4 * 60, b = 462 - 12 * hills(x, 7, 36, 5) - (Math.abs(x - 135) / 135) ** 6 * 50; return x > edge(y) && x < AW - edge(y + 200) && y > t && y < b; };
  islands(c, land, 11);
  // the path, from the tent on the beach to the house at the top
  const way = [[135, 446], ...stops.map(q => [q.x, q.y]), [n % 2 ? 176 : 96, 136]], dots: [number, number][] = [];
  for (let i = 1; i < way.length; i++) { const [a, b] = way[i - 1], [e, f] = way[i], k = Math.ceil(Math.hypot(e - a, f - b)); for (let q = 0; q <= k; q++) { const t = q / k, u = t * t * (3 - 2 * t); dots.push([Math.round(a + (e - a) * t), Math.round(b + (f - b) * u)]); } }
  const trod = new Uint8Array(AW * AH);
  dots.forEach(([x, y], i) => { const r = 4.4 + hills(i, 1, 9, 6) * 2; for (let v = -6; v <= 6; v++) for (let u = -6; u <= 6; u++) if (u * u + v * v <= r * r && land(x + u, y + v)) trod[(y + v) * AW + x + u] = 1; });
  earth(c, 0, 120, AW, 340, 8, (x, y) => x >= 0 && x < AW && y < AH && trod[y * AW + x] === 1);
  const spots: [number, number][] = [[30, 142], [240, 150], [22, 452], [250, 440]];
  for (let y = 150; y < 450; y += 15) for (const x of [16, 40, 92, 118, 146, 172, 232, 256]) if (rnd(x, y) < 0.42) spots.push([x, y]);
  const clear = (x: number, y: number) => stops.every((q, i) => Math.hypot(q.x - x, q.y - (y - 16)) > 46 && !(Math.abs((i % 2 ? 78 : 192) - x) < 74 && y > q.y - 26 && y < q.y + 62)) && dots.every(([a, b]) => Math.abs(a - x) > 13 || b > y + 3 || b < y - 40) && land(x - 9, y - 3) && land(x + 9, y - 3) && land(x, y + 6);
  const laid: [number, number][] = [];
  for (const [x, y] of spots.sort((a, b) => a[1] - b[1])) if (clear(x, y) && laid.every(([a, b]) => Math.hypot(a - x, b - y) > 26)) { laid.push([x, y]); tree(c, `${kinds[laid.length % kinds.length]}${laid.length % 3}`, x, y); }
  stand(c, HOMES.farmhouse[0], n % 2 ? 190 : 82, 142); stand(c, HOMES.tent[0], 152, 452);
  // each moment on a board beside its plate
  list.forEach((_, i) => { const { y } = stops[i], x = i % 2 ? 20 : 112; for (const a of [x + 16, x + 112]) { beam(c, a, y + 12, 7, 21, { ramp: TEAK, seed: a }); put(c, a - 2, y + 32, '#428a35', 11); put(c, a - 1, y + 31, '#6cb243', 3); put(c, a + 5, y + 31, '#8ccb55', 3); }
    board(c, x, y - 25, 136, 46, 3, { calm: true }); });
  c.drawImage(gridPic(TURTLE[0]), 30, 458); c.drawImage(gridPic(WHALE[3]), 6, 76); c.drawImage(boatPic(FLEET[1], facts.topLand, true, 0), 214, 58);
  c.drawImage(gridPic(CRANE[1]), 222, 24);
  show(p, cv);
  const title = letters(data.period, fit(data.period, 330, 120, 160), BIG);
  p.word(title, RW / 2 - title.width / 2, 22);
  list.forEach((m, i) => {
    const q = stops[i], mid = (i % 2 ? 20 : 112) * 2 + 136, name = data.dishes[m.cook.dish].name, set = lines(name, 234, 36, 28), rows = set.rows.map(r => letters(r, set.px, PAINT)), step = Math.max(...rows.map(r => r.height)) - 1, y = q.y * 2 - 48;
    p.food(m.cook, q.x * 2, q.y * 2, 126);
    p.text(shortDate(m.cook.day), S, '#ffe2a4', mid, y + 5, 1, 'c');
    rows.forEach((r, k) => p.word(r, mid - r.width / 2, y + 42 - (rows.length * step) / 2 + k * step));
    p.text(short(wordsOf(m), B, 250), B, '#fff3d0', mid, y + 68, 1, 'c');
  });
  signed(p, RW / 2, 922);
  return p.cv;
}

/* ---------- the harbor ---------- */
const FLEET = Object.keys(BOATS) as ItemId[];
const SKY = ['#4a4a94', '#5f58a6', '#7c69b2', '#9d79b6', '#c088b0', '#dc969e', '#f0a690', '#f8bb8a', '#fdd298', '#ffe8b4'];
/** The sea from the horizon to the pier: deep shade, shade, body, light, crest. */
const SEA: [string, string, string, string, string][] = [['#c07f98', '#d8929a', '#eca898', '#f8bfa0', '#ffdcb4'], ['#8a68a0', '#a47aa8', '#bc8cac', '#d4a0ac', '#f4c4b4'], ['#5a5a9c', '#6c6cac', '#8280b6', '#9c94c0', '#d0bcd0'], ['#3e5698', '#4a68a8', '#5a7cb8', '#7494c8', '#b0c8e4'], ['#2c4a8c', '#365a9e', '#426cb0', '#5a88c6', '#9cc4ea'], ['#24407e', '#2c5092', '#3862a6', '#4e7ebe', '#8cbae6']];
const CLOUD: [string, string, string, string] = ['#8a6aa8', '#b482ae', '#e8a4a4', '#ffe0b8'], HIGH: [string, string, string, string] = ['#5a4a96', '#7c5ea6', '#b87cb0', '#f4b4ac'];
/** How many rows of a picture there are down to its last painted one. */
const floor = (cv: HTMLCanvasElement): number => { const d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data; for (let i = d.length - 1; i > 0; i -= 4) if (d[i]) return Math.floor(i / 4 / cv.width) + 1; return cv.height; };
export function harbor(s: Scene): HTMLCanvasElement {
  const p = new Page(s), { cv, c } = stage(), { data, facts } = s, pals = data.pals.slice(0, 9), sea = 138, pier = 384;
  dusk(c, AW, sea + 1, SKY, [135, sea]);
  fill(c, 135 - 27, sea - 27, 54, 27, (i, j) => { const r = Math.hypot(i - 26.5, j - 27); return r > 26.5 ? null : r > 25 ? '#ffd98c' : j % 5 === 4 && j > 12 && hills(i, j, 9, 2) > 0.4 ? '#ffdf98' : r < 17 || (r < 21 && order(i, j) > 0.5) ? '#fffbe0' : '#fff0b8'; });
  heap(c, 172, 100, 70, 3, CLOUD); heap(c, 2, 104, 52, 8, CLOUD); heap(c, 196, 62, 80, 5, CLOUD); heap(c, 84, 2, 62, 4, HIGH); heap(c, 214, 14, 60, 9, HIGH); heap(c, -14, 20, 52, 6, HIGH);
  openSea(c, sea, AW, pier - sea + 14, SEA, 135);
  for (const [x, y] of [[40, 70], [52, 66], [230, 62]]) for (const [a, b] of [[0, 0], [1, 1], [2, 2], [3, 1], [4, 0]]) put(c, x + a, y + b, '#4a3a6a');
  // a far range and the two capes, wooded on top
  for (const [far, body, lit, dim] of [[7, '#8a6a9c', '#a07aa4', '#7a5c94'], [0, '#40566a', '#6c8a6c', '#33445e']] as const) for (let x = 0; x < AW; x++) {
    const side = Math.min(x, AW - 1 - x), h = Math.round((far ? 12 - side * 0.13 : Math.max(16 - x * 0.27, 21 - (AW - x) * 0.27)) + (hills(x, 1 + far, 11, 3) - 0.5) * 7 + (hills(x, 2, 4, 3) - 0.5) * 3);
    for (let j = 0; j < h; j++) { const t = hills(x + j, j * 1.6, 5, 7 + far); put(c, x, sea - h + j, j === 0 ? (far ? '#e8a4a4' : '#c8b07c') : j < 3 || t > 0.62 ? lit : t < 0.36 ? dim : body); }
    if (!far && h > 2) { put(c, x, sea, '#ffe8c4'); put(c, x, sea + 1, x % 5 < 3 ? '#a87898' : '#ffd8b0'); }
  }
  c.drawImage(lighthousePic(), 246, sea - 44);
  stand(c, HOMES.cottage[0], 22, sea - 10);
  const kite = gridPic(balloon(flagColors(facts.topLand, 3), 0));
  c.drawImage(kite, 9, 58);

  // the closest chefs sail in front, the others in one or two rows behind
  const near = Math.min(2, pals.length), rest = pals.length - near, far = rest > 3 ? Math.floor(rest / 2) : 0, rows = [{ from: near + rest - far, n: far, y: sea + 41, k: 1 }, { from: near, n: rest - far, y: far ? sea + 105 : sea + 84, k: 1 }, { from: 0, n: near, y: pier - 25, k: 2 }].filter(r => r.n);
  const names: { i: number; x: number; y: number; w: number; big: boolean }[] = [];
  for (const r of rows) for (let q = 0; q < r.n; q++) {
    const i = r.from + q, a = pals[i].avatar, w = AW / r.n, x = Math.round((q + 0.5) * w), y = r.y + (q % 2 ? -4 : 3), boat = boatPic(FLEET[(i * 5 + 3) % FLEET.length], a?.land ?? null, q >= r.n / 2, i), X = Math.round(x - (boat.width * r.k) / 2), Y = y + 1 - floor(boat) * r.k;
    c.drawImage(boat, X, Y, boat.width * r.k, boat.height * r.k);
    for (let j = 0; j < 2 * r.k; j++) for (let u = 0; u < boat.width * r.k - 6; u += 1) { const n = hills(u, j * 3 + i, 3.4, 5); if (n > 0.42) put(c, X + 3 + u, y - 1 + j, n > 0.6 ? '#f4f8ff' : '#a8c8ec'); else if (j) put(c, X + 3 + u, y - 1 + j, '#2a4684'); }
    names.push({ i, x, y: y + 3, w: Math.min(w - 4, r.k > 1 ? 122 : 84), big: r.k > 1 });
  }
  // the pier, and the feast on it
  boards(c, 0, pier + 14, AW, AH - pier - 14, 17, { ramp: DRIFT, up: true });
  beam(c, -3, pier + 9, AW + 6, 9, { ramp: DRIFT });
  for (let j = 0; j < 4; j++) put(c, 0, pier + 18 + j, `rgba(30,14,40,${0.36 - j * 0.08})`, AW);
  for (const x of [4, 86, 171, 252]) { beam(c, x, pier, 14, 28, { ramp: DRIFT, seed: x }); put(c, x + 1, pier - 2, '#2c2430', 12, 3); put(c, x + 2, pier - 1, '#e2d0b0', 10, 2); rope(c, x, pier + 8, 14, 3); }
  pet(c, REDPANDA, 32, 476); pet(c, CAT, 240, 476, true);
  for (const q of names) { const w = Math.round(q.w), x = Math.round(q.x - w / 2); board(c, x, q.y, w, q.big ? 24 : 21, 2, { calm: true, nails: false }); }
  show(p, cv);

  const year = letters(data.period, fit(data.period, 340, 120, 160), { ...BIG, edge: '#3a1f4a', side: '#d2506a' });
  p.word(year, RW / 2 - year.width / 2, 24);
  for (const q of names) {
    const a = pals[q.i], pic = a.avatar ? s.sprite(a.avatar.id) : null, k = pic ? 1 : 0, side = k ? 34 : 0, room = q.w * 2 - side - 14, x = q.x * 2 - q.w + 6, y = q.y * 2, px = fit(a.name, room, q.big ? 24 : 20, q.big ? 28 : 22), name = px < 13 ? null : letters(a.name, px, { ...PAINT, line: 1 });
    if (pic) p.c.drawImage(pic, Math.round(x + 1), Math.round(y + (q.big ? 12 : 9)), 24, 24);
    const mid = x + side + room / 2;
    if (name) p.word(name, mid - name.width / 2, y + (q.big ? 17 : 15) - name.height / 2); else { const f = widthOf(a.name, B) <= room ? B : S; p.text(short(a.name, f, room), f, '#fff3d0', mid, y + 9, 1, 'c'); };
    p.text(short(`@${a.username}`, S, room), S, '#ffdca0', mid, y + (q.big ? 32 : 27), 1, 'c');
  }
  const best = shown(s, 3), at = best.length === 1 ? [[270, 852, 144]] : best.length === 2 ? [[190, 852, 138], [350, 852, 138]] : [[270, 852, 144], [132, 856, 126], [408, 856, 126]];
  best.forEach((q, i) => p.food(q, at[i][0], at[i][1], at[i][2]));
  signed(p, RW / 2, 926);
  return p.cv;
}
