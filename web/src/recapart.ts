// The recap pictures: a wall calendar and a page of a road atlas (here), and the scenes of recapscenes.ts. Drawn on a grid
// 540 x 960 shown at twice that; photos are laid in sharp and cut along the pixels, the plates by the ellipse the photo
// check found. Small print is set smooth so that it reads on a phone.
// Spec: docs/superpowers/specs/2026-12-23-sharing-design.md, section 4.
import { flagPole } from './flagpole';
import { bestOf, gridOf, isYear, monthName, nameOf, type Facts, type LandCount, type RecapCook, type RecapData } from './game/recap';
import { LF as LF_ } from './land';
import { hubOf, landPic } from './landpic';
import { canvas, disc, put, type Ctx } from './pix';
import { frame, ready } from './postcard';
import { INK, Page, RED, RH, RK, RW, SIGN, SOFT, landName, paper, short, type Scene } from './recappage';
import { harbor, pantry, picnic, stall, trail } from './recapscenes';
import { TEAK, boards } from './recaptexture';
import { AH, AW } from './recapworld';
import { B, M, S, fit, letters, loadType, widthOf } from './recaptype';
import { FH as FH_, FS as FS_, FW as FW_ } from './world';

export interface Picture { key: string; name: string; draw: (s: Scene) => HTMLCanvasElement; /** Left out without this. */ when?: (d: RecapData) => boolean }
const FS = FS_ as number, FW = FW_ as number, FH = FH_ as number, LF = LF_ as { cv: HTMLCanvasElement };

/* ---------- 1. the wall calendar ---------- */
/** The wooden wall it hangs on. */
function wall(c: Ctx): void {
  const q = canvas(AW, AH);
  boards(q.c, 0, 0, AW, AH, 21, { ramp: TEAK, up: true });
  c.drawImage(q.cv, 0, 0, RW, RH);
}
function calendar(s: Scene): HTMLCanvasElement {
  const p = new Page(s), { c } = p, { data, facts } = s, g = gridOf(data.period), hx = 18, hw = 504, hy = 26, hh = 274;
  wall(c);
  put(c, 24, 40, 'rgba(40,18,10,.34)', 504, 900); put(c, 28, 44, 'rgba(40,18,10,.26)', 504, 900);
  for (let i = 3; i > 0; i--) { put(c, hx + i, hy + 10, '#e7dcc2', hw, 892 + i * 2); put(c, hx + i, hy + 901 + i * 2, '#b9a988', hw); }
  paper(c, hx, hy, hw, 902);
  c.drawImage(landPic({ land: facts.topLand, w: hw, h: hh - 20, k: 2, stars: data.stars[facts.topLand] ?? 0 }), hx, hy + 20);
  put(c, hx, hy + hh, '#fbf5e6', hw, 4); put(c, hx, hy + hh + 4, '#a8322a', hw, 3);
  // tin strip and nail
  put(c, hx - 4, hy - 4, '#3b4248', hw + 8, 25); put(c, hx - 3, hy - 3, '#aeb8bd', hw + 6, 23); put(c, hx - 3, hy - 3, '#e6ecee', hw + 6, 3); put(c, hx - 3, hy + 14, '#8a959b', hw + 6, 6);
  for (let x = hx + 4; x < hx + hw; x += 9) put(c, x, hy + 3, '#c6ced2', 4);
  for (const x of [hx + 40, hx + hw - 40]) { put(c, x - 3, hy + 5, '#5d676d', 6, 6); put(c, x - 2, hy + 5, '#d9e0e3', 3, 2); }
  disc(c, RW / 2, hy + 1, 8, { k: '#2a1a12', d: '#6e4a24', m: '#a87432', l: '#d9a850', h: '#f8e0a0' });
  const name = nameOf(data.period), title = letters(name, fit(name, 440, 104, 118), SIGN), year = letters(data.period.slice(0, 4), 46, { ...SIGN, depth: 4, line: 3 });
  p.word(title, RW / 2 - title.width / 2, hy + 24 + (hh - 24 - title.height) / 2 - 14);
  p.word(year, hx + hw - year.width - 14, hy + hh - year.height - 12);

  const cw = 70, ch = Math.min(118, Math.floor(510 / g.weeks)), x0 = hx + 7, y0 = hy + hh + 36, z = Math.min(1, ch / 102), deep = g.weeks * ch;
  ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach((q, i) => p.text(q, B, i ? INK : RED, x0 + i * cw + cw / 2, y0 - 21, 1, 'c'));
  for (let r = 0; r <= g.weeks; r++) put(c, x0, y0 + r * ch - 1, INK, cw * 7, r ? 1 : 2);
  for (let i = 1; i < 7; i++) for (let r = 0; r < g.weeks; r++) put(c, x0 + i * cw, y0 + r * ch + 1, '#d3c5a4', 1, ch - 3);
  for (let k = 0; k < g.weeks * 7; k++) {
    const n = k - g.first + 1, off = n < 1 || n > g.days;
    p.text(String(n < 1 ? g.prev + n : n > g.days ? n - g.days : n), B, off ? '#d2c6aa' : k % 7 ? INK : RED, x0 + (k % 7) * cw + 5, y0 + Math.floor(k / 7) * ch + 6, off ? 1 : 2);
  }
  // up to three cooks of a day lie on it, the best on top
  const days = new Map<number, RecapCook[]>();
  for (const q of facts.cooks) { const n = Number(q.day.slice(8)); days.set(n, [...(days.get(n) ?? []), q]); }
  for (const [n, all] of days) {
    const k = n - 1 + g.first, cx = x0 + (k % 7) * cw + cw / 2 + 3, cy = y0 + Math.floor(k / 7) * ch + ch * 0.62, best = facts.picks.filter(q => all.includes(q)).slice(0, 3).reverse();
    const at = best.length === 1 ? [[-1, 2, 66]] : best.length === 2 ? [[-13, 10, 48], [10, -13, 46]] : [[-15, 10, 44], [10, -21, 44], [12, 16, 44]];
    best.forEach((q, i) => p.food(q, cx + at[i][0], cy + at[i][1] * z, at[i][2] * z));
    if (all.length > 3) p.text(`+${all.length - 3}`, B, SOFT, x0 + (k % 7) * cw + cw - 4, y0 + Math.floor(k / 7) * ch + 8, 1, 'r');
  }
  const foot = y0 + deep + 10;
  p.text(s.by, B, INK, hx + 14, foot + 3, 2);
  p.text('Flavor Atlas', M, SOFT, hx + 14, foot + 32);
  // the corner lifts off the next month
  const X = hx + hw, Y = hy + 902, n = 64;
  for (let j = 0; j < n; j++) put(c, X - j, Y - n + j, '#efe5cd', j);
  for (let j = 0; j < n; j++) { const len = n - j; put(c, X - n, Y - n + j, j < 2 ? '#fffdf6' : '#e9dfc6', len); put(c, X - n + len - 1, Y - n + j, '#b7a682', 2); if (len < n - 5) put(c, X - n + len + 1, Y - n + j, 'rgba(60,40,20,.25)', 4); }
  put(c, X - n, Y - n, '#cbbc99', 1, n); put(c, X - n, Y - n, '#cbbc99', n);
  return p.cv;
}

/* ---------- 2. the road atlas ---------- */
/** The map window; `h` grows when the index under it is short. */
const MAP = { x: 26, y: 26, w: RW - 52, h: 626 }, COLS = 6, ROWS = 7;
interface Box { x: number; y: number; w: number; h: number }
interface View { /** Output pixels for each map pixel. */ z: number; /** Map pixel at the upper left. */ sx: number; sy: number; ids: string[] }
const spot = (id: string): [number, number] => [hubOf(id).x / FS, hubOf(id).y / FS];
/** The stretch of map that holds most of these lands, as large as it can be; `h` is the height kept clear of inset boxes. */
function viewOf(ids: string[], h: number): View {
  let best: View | null = null, score = -1;
  for (const z of [3, 2, 1]) {
    const w = (MAP.w * RK) / z, tall = (h * RK) / z, mx = Math.min(w * 0.14, 70), my = Math.min(tall * 0.12, 70);
    for (const a of ids) for (const b of ids) {
      const x = spot(a)[0], y = spot(b)[1], inside = ids.filter(q => { const [u, v] = spot(q); return u >= x && u <= x + w - 2 * mx && v >= y && v <= y + tall - 2 * my; });
      const n = inside.length + 0.35 * Math.log2(z);
      if (!inside.length || n <= score) continue;
      const us = inside.map(q => spot(q)[0]), vs = inside.map(q => spot(q)[1]), mid = (l: number[]) => (Math.min(...l) + Math.max(...l)) / 2;
      score = n;
      best = { z, ids: inside, sx: Math.round(Math.min(FW - w, Math.max(0, mid(us) - w / 2))), sy: Math.round(Math.min(FH - (MAP.h * RK) / z, Math.max(0, mid(vs) - tall / 2))) };
    }
  }
  return best!;
}
const hits = (a: Box, x: number, y: number, m: number): boolean => x > a.x - m && x < a.x + a.w + m && y > a.y - m && y < a.y + a.h + m;
/** Where to break the index into two columns, and how tall that makes it with at most `most` dishes a land. */
function split(list: LandCount[], most: number): { cut: number; tall: number } {
  const high = (n: number) => 27 + 16 * (Math.min(n, most) + (n > most && most > 1 ? 1 : 0)), h = (a: LandCount[]) => a.reduce((n, l) => n + high(l.dishes.length), 0);
  let best = { cut: list.length, tall: Infinity };
  for (let i = Math.max(1, Math.ceil(list.length / 2) - 2); i <= list.length; i++) { const tall = Math.max(h(list.slice(0, i)), h(list.slice(i))); if (tall < best.tall) best = { cut: i, tall }; }
  return best;
}
function atlas(s: Scene): HTMLCanvasElement {
  const p = new Page(s), { c } = p, { facts, data } = s, byCooks = [...facts.lands].sort((a, b) => b.cooks - a.cooks);
  MAP.h = Math.max(626, Math.min(792, RH - 26 - 30 - 57 - 22 - split(byCooks, 9).tall));
  const { x: fx, y: fy, w: fw, h: fh } = MAP, all = [...facts.lands].sort((a, b) => b.cooks - a.cooks).map(l => l.id);
  let v = viewOf(all, fh), far = all.filter(q => !v.ids.includes(q)), boxes: Box[] = [];
  const at = (id: string): [number, number] => { const [x, y] = spot(id); return [fx + ((x - v.sx) * v.z) / RK, fy + ((y - v.sy) * v.z) / RK]; };
  if (far.length === 1) {
    // one far land goes in a corner no pin is in
    const corner = [[1, 1], [0, 1], [1, 0], [0, 0]].map(([r, b]): Box => ({ x: r ? fx + fw - 196 : fx + 6, y: b ? fy + fh - 178 : fy + 6, w: 190, h: 172 })).find(q => v.ids.every(id => !hits(q, ...at(id), 26)));
    if (corner) boxes = [corner];
  }
  if (far.length && !boxes.length) {
    v = viewOf(all, fh - 176);
    far = all.filter(q => !v.ids.includes(q));
    const n = Math.min(3, far.length), w = n === 1 ? 236 : Math.floor((fw - 6 * (n + 1)) / n);
    boxes = Array.from({ length: n }, (_, i) => ({ x: fx + fw - (n - i) * (w + 6), y: fy + fh - 172, w, h: 166 }));
  }

  paper(c, 0, 0, RW, RH, '#f6efdc', '#ede3c8', '#e0d3b2');
  c.drawImage(LF.cv, v.sx, v.sy, (fw * RK) / v.z, (fh * RK) / v.z, fx, fy, fw, fh);
  const gx = fw / COLS, gy = fh / ROWS, line = 'rgba(255,255,255,.34)';
  for (let i = 1; i < COLS; i++) for (let y = fy; y < fy + fh; y += 6) put(c, Math.round(fx + i * gx), y, line, 1, 3);
  for (let i = 1; i < ROWS; i++) for (let x = fx; x < fx + fw; x += 6) put(c, x, Math.round(fy + i * gy), line, 3);
  frame(c, fx - 18, fy - 18, fw + 36, fh + 36, [INK]);
  frame(c, fx - 3, fy - 3, fw + 6, fh + 6, [INK, '#fbf5e6', INK]);
  for (let i = 0; i < COLS; i++) for (const y of [fy - 15, fy + fh + 6]) { p.text('ABCDEF'[i], S, INK, fx + (i + 0.5) * gx, y, 1, 'c'); if (i) put(c, Math.round(fx + i * gx), y - 2, INK, 1, 14); }
  for (let i = 0; i < ROWS; i++) for (const x of [fx - 10, fx + fw + 10]) { p.text(String(i + 1), S, INK, x, Math.round(fy + (i + 0.5) * gy) - 5, 1, 'c'); if (i) put(c, x - 7, Math.round(fy + i * gy), INK, 14); }

  c.save();
  c.beginPath();
  c.rect(fx, fy, fw, fh);
  c.clip();
  // the road runs through the lands in the order they were first cooked
  const stops = facts.lands.map(l => l.id).filter(id => v.ids.includes(id)).map(at), road: [number, number][] = stops.slice(0, 1);
  for (let i = 1; i < stops.length; i++) {
    const [a, b] = stops[i - 1], [e, f] = stops[i], bow = (i % 2 ? 1 : -1) * 0.14, mx = (a + e) / 2 - (f - b) * bow, my = (b + f) / 2 + (e - a) * bow;
    for (let t = 1; t <= 14; t++) { const u = t / 14; road.push([(1 - u) ** 2 * a + 2 * u * (1 - u) * mx + u * u * e, (1 - u) ** 2 * b + 2 * u * (1 - u) * my + u * u * f]); }
  }
  const along = (f: (x: number, y: number, t: number) => void) => { let t = 0; for (let i = 1; i < road.length; i++) { const [a, b] = road[i - 1], [e, g] = road[i], n = Math.max(1, Math.ceil(Math.hypot(e - a, g - b))); for (let q = 0; q < n; q++) f(Math.round(a + ((e - a) * q) / n), Math.round(b + ((g - b) * q) / n), t++); } };
  along((x, y) => put(c, x - 3, y - 3, '#5a1f14', 7, 7));
  along((x, y) => put(c, x - 2, y - 2, '#fff3cf', 5, 5));
  along((x, y, t) => { if (t % 9 < 5) put(c, x - 1, y - 1, '#d1392c', 3, 3); });

  // a plate for each land, and more of them while there is room
  const main = v.ids.map(id => ({ land: id, cook: facts.picks.find(q => data.dishes[q.dish].land === id)! })), taken = new Set(main.map(m => m.cook.dish));
  for (const q of facts.picks) if (main.length < 6 && v.ids.includes(data.dishes[q.dish].land) && !taken.has(q.dish)) { taken.add(q.dish); main.push({ land: data.dishes[q.dish].land, cook: q }); }
  const pins = v.ids.map(at), room = main.length > 7 ? 0.82 : 1, laid: { x: number; y: number; r: number }[] = [];
  const plates = main.slice(0, 9).map((m, i) => {
    const size = Math.max(76, 152 - i * 13) * room, r = size / 2, [hx, hy] = at(m.land);
    let best = { x: hx, y: hy }, low = Infinity;
    for (let y = fy + r + 6; y <= fy + fh - r - 6; y += 12) for (let x = fx + r + 6; x <= fx + fw - r - 6; x += 12) {
      let cost = Math.abs(Math.hypot(x - hx, y - hy) - r - 34) * 0.6;
      for (const q of laid) cost += Math.max(0, q.r + r + 8 - Math.hypot(x - q.x, y - q.y)) * 9;
      for (const [u, w] of pins) cost += Math.max(0, r + 12 - Math.hypot(x - u, y - w)) * 7;
      for (const b of boxes) if (hits(b, x, y, r)) cost += 60 + 9 * Math.max(0, r - Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y - y, 0, y - b.y - b.h)));
      if (cost < low) { low = cost; best = { x, y }; }
    }
    laid.push({ ...best, r });
    return { ...m, ...best, size, hx, hy };
  });
  for (const q of plates) {
    const n = Math.ceil(Math.hypot(q.x - q.hx, q.y - q.hy));
    for (const [dy, col] of [[2, 'rgba(20,20,40,.3)'], [0, '#fff8e6']] as const) for (let t = 0; t <= n; t++) { const u = t / Math.max(1, n); put(c, Math.round(q.hx + (q.x - q.hx) * u), Math.round(q.hy + (q.y - q.hy) * u + Math.sin(u * Math.PI) * 7) + dy, col, 2, 2); }
  }
  plates.forEach((q, i) => { p.food(q.cook, q.x, q.y, q.size); });
  const pin = (x: number, y: number) => { const none = 'rgba(0,0,0,0)', shade = 'rgba(20,20,40,.35)'; disc(c, Math.round(x) + 1, Math.round(y) + 3, 6, { k: shade, d: none, m: none, l: none, h: none }); disc(c, Math.round(x), Math.round(y), 6, { k: '#4a1410', d: '#a8281e', m: '#d9402f', l: '#f0705a', h: '#ffc9b8' }); };
  for (const [x, y] of pins) pin(x, y);
  c.restore();

  // far lands in boxes of their own
  const ref = new Map<string, string>(), cell = (x: number, y: number) => 'ABCDEF'[Math.min(COLS - 1, Math.max(0, Math.floor((x - fx) / gx)))] + (Math.min(ROWS - 1, Math.max(0, Math.floor((y - fy) / gy))) + 1);
  v.ids.forEach(id => ref.set(id, cell(...at(id))));
  boxes.forEach((b, i) => {
    const id = far[i], [u, w] = spot(id), z = 2, own = facts.picks.find(q => data.dishes[q.dish].land === id)!, sw = ((b.w - 8) * RK) / z, sh = ((b.h - 8) * RK) / z;
    const sx = Math.min(FW - sw, Math.max(0, Math.round(u - sw * 0.3))), sy = Math.min(FH - sh, Math.max(0, Math.round(w - sh * 0.4)));
    put(c, b.x + 3, b.y + 4, 'rgba(20,20,40,.35)', b.w, b.h);
    c.drawImage(LF.cv, sx, sy, sw, sh, b.x + 4, b.y + 4, b.w - 8, b.h - 8);
    frame(c, b.x, b.y, b.w, b.h, [INK, '#fbf5e6', '#fbf5e6', INK]);
    const hx = b.x + 4 + ((u - sx) * z) / RK, hy = b.y + 4 + ((w - sy) * z) / RK, size = Math.min(100, b.w * 0.6);
    p.food(own, b.x + b.w - size / 2 - 9, b.y + b.h - size / 2 - 10, size);
    pin(hx, hy);
    ref.set(id, cell(b.x + b.w / 2, b.y + b.h / 2));
  });
  for (const x of [Math.round(RW / 3), Math.round((RW * 2) / 3)]) { put(c, x, 0, 'rgba(255,255,255,.3)', 1, RH); put(c, x + 1, 0, 'rgba(40,30,20,.16)', 2, RH); put(c, x + 3, 0, 'rgba(40,30,20,.06)', 5, RH); }

  // the title and the index
  const y = fy + fh + 30, L = fx - 14, R = fx + fw + 14;
  p.word(letters(nameOf(data.period), 48, { face: '#c33425' }), L, y - 4);
  p.text(isYear(data.period) ? s.by : `${s.by}, ${data.period.slice(0, 4)}`, B, INK, R, y + 4, 1, 'r');
  p.text('Flavor Atlas', M, SOFT, R, y + 22, 1, 'r');
  put(c, L, y + 46, INK, fw + 28, 2);
  const deep = RH - (y + 57) - 8, wide = 252;
  let most = 9, shown = byCooks;
  while (most > 1 && split(shown, most).tall > deep) most--;
  while (shown.length > 1 && split(shown, most).tall > deep - (shown.length < byCooks.length ? 16 : 0)) shown = shown.slice(0, -1);
  const { cut } = split(shown, most);
  [shown.slice(0, cut), shown.slice(cut)].forEach((column, i) => {
    let yy = y + 57;
    const x = L + i * 264;
    for (const g of column) {
      c.drawImage(flagPole(g.id, true, 0, false), x, yy - 3);
      p.text(short(landName(g.id), B, wide - 74), B, INK, x + 34, yy + 2);
      p.text(ref.get(g.id) ?? '', B, '#d1392c', x + wide, yy + 2, 1, 'r');
      yy += 21;
      const over = g.dishes.length > most;
      for (const q of g.dishes.slice(0, most)) { const n = q.cooks > 1 ? ` x${q.cooks}` : ''; p.text(short(data.dishes[q.id].name, M, wide - 40 - widthOf(n, M)) + n, M, '#5a4a3e', x + 34, yy); yy += 16; }
      if (over && most > 1) { p.text(`and ${g.dishes.length - most} more`, M, SOFT, x + 34, yy); yy += 16; }
      yy += 6;
    }
    if (i && shown.length < byCooks.length) p.text(`and ${byCooks.length - shown.length} more ${byCooks.length - shown.length === 1 ? 'land' : 'lands'}`, M, SOFT, x + 34, yy);
  });
  return p.cv;
}

/* ---------- the calendar of a year: twelve small months ---------- */
function yearCalendar(s: Scene): HTMLCanvasElement {
  const p = new Page(s), { c } = p, { data, facts } = s, hx = 18, hw = 504, hy = 26, hh = 214;
  wall(c);
  put(c, 24, 40, 'rgba(40,18,10,.4)', 504, 900);
  paper(c, hx, hy, hw, 902);
  c.drawImage(landPic({ land: facts.topLand, w: hw, h: hh - 20, k: 2, stars: data.stars[facts.topLand] ?? 0 }), hx, hy + 20);
  put(c, hx, hy + hh, '#fbf5e6', hw, 4); put(c, hx, hy + hh + 4, '#a8322a', hw, 3);
  put(c, hx - 4, hy - 4, '#3b4248', hw + 8, 25); put(c, hx - 3, hy - 3, '#aeb8bd', hw + 6, 23); put(c, hx - 3, hy - 3, '#e6ecee', hw + 6, 3); put(c, hx - 3, hy + 14, '#8a959b', hw + 6, 6);
  for (const x of [hx + 40, hx + hw - 40]) { put(c, x - 3, hy + 5, '#5d676d', 6, 6); put(c, x - 2, hy + 5, '#d9e0e3', 3, 2); }
  const title = letters(data.period, fit(data.period, 400, 110, 150), SIGN);
  p.word(title, RW / 2 - title.width / 2, hy + 24 + Math.round((hh - 24 - title.height) / 2));
  const mw = 164, mh = 152, y0 = hy + hh + 20;
  for (let m = 1; m <= 12; m++) {
    const month = `${data.period}-${String(m).padStart(2, '0')}`, g = gridOf(month), x = hx + 8 + ((m - 1) % 3) * mw, y = y0 + Math.floor((m - 1) / 3) * mh, own = facts.cooks.filter(q => q.day.startsWith(month)), n = new Map<number, number>();
    for (const q of own) n.set(Number(q.day.slice(8)), (n.get(Number(q.day.slice(8))) ?? 0) + 1);
    p.text(monthName(m), B, INK, x + 6, y);
    put(c, x + 6, y + 17, INK, mw - 16);
    for (let d = 1; d <= g.days; d++) {
      const k = d - 1 + g.first, X = x + 6 + (k % 7) * 21, Y = y + 22 + Math.floor(k / 7) * 19, many = n.get(d) ?? 0;
      if (many) { const col = many > 2 ? '#a8281e' : many > 1 ? '#d9502f' : '#eda04a'; put(c, X + 1, Y, col, 18, 17); put(c, X, Y + 1, col, 20, 15); }
      p.text(String(d), S, many ? '#fffdf6' : k % 7 ? '#a3937a' : '#d08a80', X + 10, Y + 4, 1, 'c');
    }
    if (own.length) p.food(bestOf(own), x + mw - 34, y + mh - 38, 62);
  }
  p.text(s.by, B, INK, hx + 14, hy + 870, 2);
  p.text('Flavor Atlas', M, SOFT, hx + hw - 14, hy + 878, 1, 'r');
  return p.cv;
}
export const MONTH_PICTURES: Picture[] = [
  { key: 'calendar', name: 'Calendar', draw: calendar }, { key: 'atlas', name: 'Atlas', draw: atlas }, { key: 'stall', name: 'Stall', draw: stall },
  { key: 'pantry', name: 'Pantry', draw: pantry }, { key: 'picnic', name: 'Picnic', draw: picnic },
];
export const YEAR_PICTURES: Picture[] = [
  { key: 'calendar', name: 'Calendar', draw: yearCalendar }, ...MONTH_PICTURES.slice(1, 4), { key: 'moments', name: 'Moments', draw: trail },
  { key: 'pals', name: 'Chefs', draw: harbor, when: d => d.pals.length > 0 }, MONTH_PICTURES[4],
];
/** Fonts and flags of what is on these pictures. */
export async function readyFor(d: RecapData, f: Facts, chef: string): Promise<void> {
  const names = Object.values(d.dishes).flatMap(q => [q.name, q.native ?? '']), big = [...names, ...d.pals.map(p => p.name), chef, nameOf(d.period), 'Flavor Atlas JANFEBMRPYULGSOCTVD x0123456789'];
  await Promise.all([ready(f.lands.map(l => l.id)), loadType(big, `${names.join('')}${chef}`)]);
}
