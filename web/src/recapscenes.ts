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
import { AH, AW, beam, board, hills, islands, meadow, planking, stand, tree, treesOf } from './recapworld';
import { BOATS, CAT, CRANE, DOG, TURTLE, WHALE, type Grid } from './shopart';
import { lighthousePic } from './sky';

/** Paint on wood. */
const PAINT: Ink = { face: '#fff3d0', line: 2, edge: '#3a2012' }, BIG: Ink = { face: '#fff6da', line: 5, edge: '#3a1a10', depth: 7, side: '#c8482e' };
const PAPER = '#fbf1d8', PEN = '#4a2c1c', CHALK = '#f4f0e0';
const regionOf = (land: string): string => (D.cuisines as { id: string; region: string }[]).find(c => c.id === land)?.region ?? 'europe';
/** A stage of map pixels, laid under the photos and the lettering. */
const stage = (): { cv: HTMLCanvasElement; c: Ctx } => canvas(AW, AH);
const show = (p: Page, cv: HTMLCanvasElement): void => { p.c.drawImage(cv, 0, 0, RW, RH); };
/** Who it is by, on a small board at the foot of a scene; in grid units, centred on `x`. */
function signed(p: Page, x: number, y: number): void {
  const t = `${p.s.by} on Flavor Atlas`, w = Math.ceil((widthOf(t, B) + 28) / 2), q = canvas(w + 3, 18);
  board(q.c, 0, 0, w, 14, 1);
  p.c.drawImage(q.cv, Math.round((x - w) / 2) * 2, y, q.cv.width * 2, 36);
  p.text(t, B, '#fff3d0', x, y + 8, 1, 'c');
}
/** An animal of the map, twice as large on the same pixels. */
const pet = (c: Ctx, all: Grid[], x: number, y: number, left = false): void => stand(c, up(gridPic(all[2] ?? all[0], left)), x, y);
/** A paper tag; in map pixels. */
const slip = (c: Ctx, x: number, y: number, w: number, h: number): void => { put(c, x + 1, y + 2, 'rgba(30,16,10,.35)', w, h); put(c, x, y, '#8a6a42', w, h); put(c, x + 1, y + 1, PAPER, w - 2, h - 2); put(c, x + 1, y + h - 2, '#e0cfa6', w - 2); };
const slate = (c: Ctx, x: number, y: number, w: number, h: number): void => {
  put(c, x + 2, y + 3, 'rgba(24,16,20,.32)', w, h); beam(c, x, y, w, h);
  put(c, x + 4, y + 4, '#2a3a36', w - 8, h - 8); put(c, x + 4, y + 4, '#1c2826', w - 8); put(c, x + 4, y + 4, '#1c2826', 1, h - 8);
};
/** Dishes to show, drawn ones only once. */
const shown = (s: Scene, n: number): RecapCook[] => s.facts.picks.filter((q, i, all) => s.shots.has(q.id) || all.findIndex(z => z.dish === q.dish) === i).slice(0, n);

/* ---------- the stall ---------- */
/** Two cloth colours from a land's flag, a strong one and a pale one. */
function clothOf(land: string): [string, string] {
  const cols = flagColors(land, 4), strong = cols.filter(q => vivid(q) > 60).sort((a, b) => light(a) - light(b)), other = strong.find(q => q !== strong[0] && light(q) > 0.45);
  return [strong[0] ?? '#c8482e', other && !cols.some(q => light(q) > 0.88) ? other : '#fbf3e0'];
}
function awning(c: Ctx, x: number, y: number, w: number, h: number, [a, b]: [string, string]): void {
  const n = Math.round(w / 18), lean = 9;
  for (let j = 0; j < h; j++) {
    const t = j / (h - 1), l = Math.round(x + lean * (1 - t)), r = Math.round(x + w - lean * (1 - t));
    for (let i = l; i < r; i++) {
      const u = ((i - l) / (r - l)) * n, k = Math.floor(u), f = u - k, col = k % 2 ? b : a, low = j > h - 11, cx = Math.abs(f - 0.5) * 2, deep = h - 4 + (cx < 0.45 ? 4 : cx < 0.75 ? 3 : cx < 0.92 ? 1 : -1);
      if (j >= deep) continue;
      put(c, i, y + j, j === deep - 1 || i === l || i === r - 1 || !j ? mix(a, '#1a0a10', 0.7) : j < 3 ? mix(col, '#ffffff', 0.4) : j === h - 11 ? mix(col, '#2a1020', 0.42) : low ? mix(col, '#2a1020', 0.12) : t > 0.55 ? mix(col, '#2a1020', 0.1) : f < 0.12 ? mix(col, '#ffffff', 0.22) : col);
    }
  }
}
/** A crate of one ingredient. */
function crate(c: Ctx, id: string, x: number, y: number, w: number): void {
  const pic = ingPic(id), n = Math.max(2, Math.floor((w - 6) / 11));
  put(c, x, y + 8, '#2e180e', w, 10);
  for (const [row, dy] of [[0, 0], [1, 5]]) for (let i = 0; i < n - row; i++) c.drawImage(pic, Math.round(x + (w * (i + 0.5 + row / 2)) / n - pic.width / 2), y + 14 + dy - pic.height);
  beam(c, x, y + 16, w, 8); beam(c, x, y + 23, w, 8); beam(c, x + 2, y + 14, 4, 18); beam(c, x + w - 6, y + 14, 4, 18);
}
export function stall(s: Scene): HTMLCanvasElement {
  const { facts, data } = s, d = data.dishes[facts.topDish], cooks = facts.cooks.filter(q => q.dish === d.id), p = new Page(s), { cv, c } = stage(), region = regionOf(d.land), kinds = treesOf(d.land), cloth = clothOf(d.land);
  meadow(c, 0, 0, AW, AH, d.land.length + 3);
  // the street
  for (let y = 404; y < AH; y++) for (let x = 0; x < AW; x++) { const top = 412 + Math.round((hills(x, 3, 30, 2) - 0.5) * 10); if (y >= top) put(c, x, y, y === top ? '#53983a' : '#d8bd88'); }
  for (let j = 0, y = 418; y < AH; y += 9, j++) for (let x = (j % 2) * -8; x < AW; x += 16) { const r = rnd(x, y); put(c, x + 1, y, r < 0.3 ? '#c9ab76' : '#e6cf9e', 14, 7); put(c, x + 1, y, '#f3e2b8', 13); put(c, x + 1, y + 7, '#a88a5a', 14); put(c, x + 15, y, '#a88a5a', 1, 7); }
  // the village behind it
  for (const [i, x, y] of [[2, 14, 70], [1, 258, 84]] as const) stand(c, up(house(region, i + 1).cv), x, y);
  for (const [i, x, y] of [[0, 46, 28], [1, 88, 20], [0, 184, 22], [1, 226, 34], [0, 4, 200], [1, 268, 216], [1, 2, 300], [0, 266, 320], [0, 0, 396], [1, 270, 398]] as const) tree(c, `${kinds[i % kinds.length]}${(x + y) % 3}`, x, y);

  // the stall: a dark inside, shelves, posts, the counter and the cloth over it
  const L = 26, R = AW - 26, W = R - L;
  put(c, L - 6, 424, 'rgba(24,30,24,.34)', W + 20, 8);
  planking(c, L, 158, W, 190, 16, { k: '#22120c', d: '#2e1a10', m: '#4a2c1c', l: '#5a3824' });
  for (let j = 0; j < 14; j++) put(c, L, 158 + j, `rgba(14,6,10,${0.6 - j * 0.04})`, W);
  for (const y of [214, 268, 322]) { beam(c, L, y, 34, 5); beam(c, R - 34, y, 34, 5); }
  const jars = facts.pantry.filter(q => !d.flavors.includes(q.id)).slice(0, 12);
  jars.forEach((q, i) => { const pic = ingPic(q.id), side = i % 2, row = 2 - (Math.floor(i / 4) % 3), x = side ? R - 26 + (i % 4 > 1 ? 16 : 0) : L + 10 + (i % 4 > 1 ? 15 : 0); c.drawImage(pic, Math.round(x - pic.width / 2), 214 + row * 54 - pic.height); });
  for (const x of [L + 13, R - 27]) c.drawImage(lantern(), x, 164);
  for (const x of [L - 7, R - 1]) beam(c, x, 128, 8, 298);
  // counter
  board(c, L - 2, 346, W + 4, 80, 5);
  beam(c, L - 10, 338, W + 20, 11);
  awning(c, 8, 116, AW - 16, 52, cloth);
  for (const x of [60, 202]) beam(c, x, 98, 7, 22);
  board(c, 28, 16, AW - 56, 90, 5);
  for (let i = 0; i < 5; i++) star(c, AW / 2 - 29 + i * 12, 93, i < (data.stars[d.land] ?? 0));
  c.drawImage(flagPole(d.land, true, 0, false), 226, 86);
  // what goes in it, and the slate with the count
  const flavors = d.flavors.slice(0, 3), cw = 47;
  flavors.forEach((q, i) => crate(c, q, 20 + i * (cw + 5), 386, cw));
  const bx = flavors.length ? 184 : 98;
  slate(c, bx, 376, 72, 74);
  for (const x of [bx + 5, bx + 63]) beam(c, x, 449, 4, 9);
  pet(c, DOG, 34, 472);
  show(p, cv);

  const own = d.native && d.native !== d.name ? d.native : d.name, set = lines(own, 396, 140, 104), rows = set.rows.map(r => letters(r, set.px, { ...BIG, line: 4, depth: 5, side: mix(cloth[0], '#1a0a10', 0.15) })), step = Math.max(...rows.map(r => r.height)) - 2;
  rows.forEach((r, i) => p.word(r, RW / 2 - r.width / 2, 108 - (rows.length * step) / 2 + i * step));
  p.food(bestOf(cooks), RW / 2, 528, 316, { edge: 1, shadow: 0.4 });
  const under = own === d.name ? landName(d.land) : d.name, name = letters(under, fit(under, 440, 34, 38), PAINT);
  p.word(name, RW / 2 - name.width / 2, 724 - name.height / 2);
  flavors.forEach((q, i) => {
    const x = 40 + i * (cw + 5) * 2 + cw, t = wrap(ingName(q), 2, v => widthOf(v, S) <= cw * 2 - 8), h = 8 + t.length * 13;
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
  planking(c, 0, 0, AW, AH, 20, { k: '#6a4024', d: '#7e4e2c', m: '#9a643a', l: '#ae7646' });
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
  planking(c, X, topY - 4, W, deep + 4, 22, { k: '#3a2014', d: '#442818', m: '#5a3622', l: '#66402a' });
  for (let r = 0; r < rows; r++) for (let j = 0; j < 9; j++) put(c, X, topY + r * rowH + (r ? 0 : -2) + j, `rgba(20,8,8,${0.5 - j * 0.055})`, W);
  const cw = (W - 12) / cols, most = items[0]?.cooks ?? 1;
  items.forEach((q, i) => {
    // the more it was used, the more of it stands there
    const col = i % cols, r = Math.floor(i / cols), in_ = r === rows - 1 ? items.length - r * cols : cols, off = ((cols - in_) * cw) / 2, x = X + 6 + off + (col + 0.5) * cw, y = topY + r * rowH + rowH - 25, small = ingPic(q.id), pic = up(small), n = q.cooks > most * 0.6 ? 3 : q.cooks > most * 0.3 ? 2 : 1;
    if (n > 1) for (const k of n === 3 ? [-1, 1] : [1]) { const ghost = canvas(pic.width, pic.height); ghost.c.drawImage(pic, 0, 0); ghost.c.globalAlpha = 0.45; ghost.c.drawImage(tint(pic, '#2a140c'), 0, 0); c.drawImage(ghost.cv, Math.round(x - pic.width / 2 + k * 14), y - pic.height - 1); }
    put(c, Math.round(x - pic.width / 2) + 3, y - 1, 'rgba(16,6,6,.5)', pic.width - 2, 2);
    c.drawImage(pic, Math.round(x - pic.width / 2), y - pic.height + 1);
  });
  for (let r = 0; r < rows; r++) { const y = topY + r * rowH + rowH - 25; beam(c, X - 2, y, W + 4, 6); put(c, X, y + 6, 'rgba(16,6,6,.45)', W, 3); }
  beam(c, X - 4, topY - 8, 7, deep + 6); beam(c, X + W - 3, topY - 8, 7, deep + 6); beam(c, X - 7, topY - 12, W + 14, 8);
  // the counter with a slate and the best plates
  const cy = 352;
  put(c, 0, cy - 6, 'rgba(24,10,8,.3)', AW, 6);
  planking(c, 0, cy, AW, AH - cy, 16, { k: '#8a5a30', d: '#a87040', m: '#cf9a5e', l: '#e2b47a' });
  beam(c, -3, cy - 3, AW + 6, 6);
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
  meadow(c, 0, 0, AW, AH, m * 7 + 2, undefined, 0.26);
  const T = 122, H = 330, L = 17, W = AW - 34, n = 14, wave = (t: number, k: number) => Math.round(Math.sin(t / 19 + k) * 1.6 + Math.sin(t / 7 + k * 3) * 0.7);
  for (let j = -2; j < H + 2; j++) for (let i = -2; i < W + 2; i++) {
    const l = wave(j, 1), r = W + wave(j, 2), t = wave(i, 3), b = H + wave(i, 4);
    if (i < l || i >= r || j < t || j >= b) continue;
    put(c, L + i + 3, T + j + 5, 'rgba(24,56,24,.34)');
  }
  for (let j = -2; j < H + 2; j++) for (let i = -2; i < W + 2; i++) {
    const l = wave(j, 1), r = W + wave(j, 2), t = wave(i, 3), b = H + wave(i, 4);
    if (i < l || i >= r || j < t || j >= b) continue;
    const a = Math.floor((i + 7) / n) & 1, q = Math.floor((j + 7) / n) & 1, in_ = Math.min(i - l, r - 1 - i, j - t, b - 1 - j);
    let col = a && q ? dark : a ? (j % 2 ? mid : mix(mid, base, 0.3)) : q ? (i % 2 ? mid : mix(mid, base, 0.3)) : base;
    if (!in_) col = mix(dark, '#2a1020', 0.5); else if (in_ < 4) col = in_ === 3 ? mix(dark, '#2a1020', 0.15) : base;
    // two folds in the cloth
    const f = Math.abs(i - W * 0.36 - Math.sin(j / 40) * 4), g = Math.abs(j - H * 0.52 - Math.sin(i / 40) * 3);
    if (in_ && (f < 1 || g < 1)) col = mix(col, '#ffffff', 0.4); else if (in_ && ((f < 3 && i > W * 0.36) || (g < 3 && j > H * 0.52))) col = mix(col, '#3a1a30', 0.13);
    put(c, L + i, T + j, col);
  }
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
  put(c, x + 3, y + 30, 'rgba(24,56,24,.34)', 40, 4);
  for (let i = 0; i < 40; i++) { const h = Math.round(13 * Math.sqrt(1 - ((i - 19.5) / 20) ** 2)); put(c, x + i, y + 12 - h, '#5a3418', 1, 4); put(c, x + i, y + 13 - h, '#c4934a', 1, 2); }
  put(c, x + 3, y + 7, '#8a2a2a', 34, 6); for (let i = 0; i < 34; i++) put(c, x + 3 + i, y + 8, (i >> 2) % 2 ? '#fbf1e6' : '#d8433c', 1, 4);
  put(c, x - 1, y + 11, '#5a3418', 42, 20);
  for (let j = 0; j < 18; j++) for (let i = 0; i < 40; i++) { const k = (Math.floor(i / 4) + Math.floor(j / 3)) % 2; put(c, x + i, y + 12 + j, j < 2 ? '#ffe9a8' : j % 3 === 2 ? '#8a5c2a' : k ? '#ecc572' : '#c4934a'); }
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
  for (const [r, col] of [[6, '#53983a'], [5, '#b08a50'], [4, '#e6cf9e']] as const) for (const [x, y] of dots) for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); put(c, x - w, y + j, col, w * 2 + 1); }
  dots.forEach(([x, y], i) => { if (i % 7 === 0) put(c, x + Math.round(rnd(i, 1) * 5) - 3, y + Math.round(rnd(i, 2) * 4) - 2, i % 2 ? '#c9ab76' : '#f8ebc8', 3, 2); });
  const spots: [number, number][] = [[30, 142], [240, 150], [22, 452], [250, 440]];
  for (let y = 150; y < 450; y += 15) for (const x of [16, 40, 92, 118, 146, 172, 232, 256]) if (rnd(x, y) < 0.42) spots.push([x, y]);
  const clear = (x: number, y: number) => stops.every((q, i) => Math.hypot(q.x - x, q.y - (y - 16)) > 46 && !(Math.abs((i % 2 ? 78 : 192) - x) < 74 && y > q.y - 26 && y < q.y + 62)) && dots.every(([a, b]) => Math.abs(a - x) > 13 || b > y + 3 || b < y - 40) && land(x - 9, y - 3) && land(x + 9, y - 3) && land(x, y + 6);
  const laid: [number, number][] = [];
  for (const [x, y] of spots.sort((a, b) => a[1] - b[1])) if (clear(x, y) && laid.every(([a, b]) => Math.hypot(a - x, b - y) > 26)) { laid.push([x, y]); tree(c, `${kinds[laid.length % kinds.length]}${laid.length % 3}`, x, y); }
  stand(c, HOMES.farmhouse[0], n % 2 ? 190 : 82, 142); stand(c, HOMES.tent[0], 152, 452);
  // each moment on a board beside its plate
  list.forEach((_, i) => { const { y } = stops[i], x = i % 2 ? 20 : 112; for (const a of [x + 16, x + 112]) beam(c, a, y + 14, 5, 18); board(c, x, y - 25, 136, 46, 3); });
  c.drawImage(gridPic(TURTLE[0]), 30, 458); c.drawImage(gridPic(WHALE[3]), 6, 76); c.drawImage(boatPic(FLEET[1], facts.topLand, true, 0), 214, 58);
  c.drawImage(gridPic(CRANE[1]), 222, 24);
  show(p, cv);
  const title = letters(data.period, fit(data.period, 330, 120, 160), BIG);
  p.word(title, RW / 2 - title.width / 2, 22);
  list.forEach((m, i) => {
    const q = stops[i], mid = (i % 2 ? 20 : 112) * 2 + 136, name = data.dishes[m.cook.dish].name, set = lines(name, 244, 36, 30), rows = set.rows.map(r => letters(r, set.px, PAINT)), step = Math.max(...rows.map(r => r.height)) - 1, y = q.y * 2 - 48;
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
const SKY = ['#5a5aa8', '#7a68b4', '#a478b4', '#d288a8', '#f09c94', '#f8b888', '#fcd49a'], SEA = ['#f0a890', '#c088a8', '#8a80b8', '#6078b8', '#4870b0', '#3a64a4'];
/** Bands of colour that run into each other through a checked row or two. */
function bands(c: Ctx, y: number, h: number, cols: string[]): void {
  const step = h / cols.length;
  cols.forEach((q, i) => { const a = Math.round(y + i * step), b = Math.round(y + (i + 1) * step); put(c, 0, a, q, AW, b - a); if (i) for (let j = 0; j < 4; j++) for (let x = (j % 2) * (j > 1 ? 2 : 1); x < AW; x += j > 1 ? 4 : 2) put(c, x, a + j, cols[i - 1]); });
}
function cloud(c: Ctx, x: number, y: number, w: number): void {
  for (const [dx, dy, k] of [[0, 6, 1], [0.12, 3, 0.7], [0.3, 0, 0.36]]) { put(c, Math.round(x + dx * w), y + dy, '#ffe6c8', Math.round(w * k), 4); put(c, Math.round(x + dx * w) + 3, y + dy + 3, '#f4b0a0', Math.round(w * k) - 3, 2); }
}
export function harbor(s: Scene): HTMLCanvasElement {
  const p = new Page(s), { cv, c } = stage(), { data, facts } = s, pals = data.pals.slice(0, 9), sea = 138, pier = 384;
  bands(c, 0, sea, SKY);
  bands(c, sea, pier - sea + 8, SEA);
  for (let j = -26; j < 0; j++) { const w = Math.round(Math.sqrt(26 * 26 - j * j)); put(c, 135 - w, sea + j, '#ffe9a8', w * 2); if (w > 5) put(c, 135 - w + 4, sea + j, '#fff6d0', w); }
  for (let j = 0; j < 90; j += 3) { const w = Math.round(30 - j * 0.24 + rnd(j, 3) * 12); put(c, 135 - w + Math.round(rnd(j, 5) * 8), sea + j, j < 40 ? '#ffe2a8' : '#f4b8a0', w * 2 - 8); }
  cloud(c, 176, 104, 52); cloud(c, 196, 80, 58); cloud(c, 96, 6, 44); cloud(c, 226, 30, 40);
  for (const [x, y] of [[40, 70], [52, 66], [230, 62]]) for (const [a, b] of [[0, 0], [1, 1], [2, 2], [3, 1], [4, 0]]) put(c, x + a, y + b, '#4a3a6a');
  // capes on both sides, a lighthouse on one
  for (let x = 0; x < AW; x++) { const h = Math.round(Math.max(0, 15 - x * 0.24, 20 - (AW - x) * 0.26) + (hills(x, 1, 9, 3) - 0.5) * 5); if (h > 2) { put(c, x, sea - h, '#4a5a6a', 1, h); put(c, x, sea - h, '#7a8a78', 1, 2); put(c, x, sea, '#fbd8b0'); } }
  c.drawImage(lighthousePic(), 246, sea - 44);
  stand(c, HOMES.cottage[0], 22, sea - 10);
  for (let y = sea + 10; y < pier; y += 11) for (let x = 4; x < AW - 14; x += 23) if (rnd(x, y) < 0.4) { const w = 5 + Math.round((y - sea) / 30); put(c, x + Math.round(rnd(y, x) * 12), y, y < sea + 60 ? '#ffd8b0' : '#8aa8d8', w); put(c, x + 2 + Math.round(rnd(y, x) * 12), y + 1, y < sea + 60 ? '#a878a8' : '#345a98', w); }
  const kite = gridPic(balloon(flagColors(facts.topLand, 3), 0));
  c.drawImage(kite, 9, 58);

  // the closest chefs sail in front, the others in one or two rows behind
  const near = Math.min(2, pals.length), rest = pals.length - near, far = rest > 3 ? Math.floor(rest / 2) : 0, rows = [{ from: near + rest - far, n: far, y: sea + 44, k: 1 }, { from: near, n: rest - far, y: far ? sea + 111 : sea + 84, k: 1 }, { from: 0, n: near, y: pier - 25, k: 2 }].filter(r => r.n);
  const names: { i: number; x: number; y: number; w: number; big: boolean }[] = [];
  for (const r of rows) for (let q = 0; q < r.n; q++) {
    const i = r.from + q, a = pals[i].avatar, w = AW / r.n, x = Math.round((q + 0.5) * w), y = r.y + (q % 2 ? -4 : 3), boat = boatPic(FLEET[(i * 5 + 3) % FLEET.length], a?.land ?? null, q >= r.n / 2, i), X = Math.round(x - (boat.width * r.k) / 2), Y = y - boat.height * r.k;
    c.drawImage(boat, X, Y, boat.width * r.k, boat.height * r.k);
    for (let j = 0; j < 2 * r.k; j++) for (let u = 0; u < boat.width * r.k - 6; u += 1) if (((u >> 2) + j) % 3) put(c, X + 3 + u, y - 1 + j, j ? '#5a80bc' : '#e8f0ff');
    names.push({ i, x, y: y + 3, w: Math.min(w - 4, r.k > 1 ? 122 : 84), big: r.k > 1 });
  }
  // the pier, and the feast on it
  planking(c, 0, pier + 14, AW, AH - pier - 14, 14, { k: '#6a4024', d: '#8a5a34', m: '#b07a48', l: '#cf9a62' });
  beam(c, -3, pier + 10, AW + 6, 7);
  for (const x of [6, 88, 172, 252]) { beam(c, x, pier + 2, 11, 24); put(c, x + 1, pier + 9, '#e2c48a', 9, 3); put(c, x + 1, pier + 11, '#a88a5a', 9); }
  pet(c, REDPANDA, 32, 476); pet(c, CAT, 240, 476, true);
  for (const q of names) { const w = Math.round(q.w), x = Math.round(q.x - w / 2); board(c, x, q.y, w, q.big ? 24 : 21, 2); }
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
