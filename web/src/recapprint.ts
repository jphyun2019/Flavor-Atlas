// Two pictures of a year in flat printing inks: a sheet of matchbox labels, one for each moment, and a wrestling poster
// with the chefs of the year on the bill. Drawn at full sharpness, not on the pixel grid. After Czech and Japanese
// matchbox labels of the 1950s and 60s and Mexican letterpress posters; nothing is copied from one.
import { flagColors } from './flags';
import { momentsOf, shortDate, type Moment } from './game/recap';
import { plateCanvas, spriteCanvas } from './spriteCanvas';
import { storedSprite } from './sprite/stored';
import type { SpriteData } from './sprite/types';
import type { Ctx } from './pix';
import { Page, RH, RW, landName, rnd, short, type Scene } from './recappage';
import { B, S, fit, letters, lines, widthOf, type Ink } from './recaptype';

const PAPER = '#f4ebd7', KEY = '#1d1a20';
const box = (c: Ctx, col: string, x: number, y: number, w: number, h: number) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
const oval = (c: Ctx, col: string, x: number, y: number, rx: number, ry = rx) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
const shape = (c: Ctx, col: string, pts: number[][]) => { c.fillStyle = col; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.fill(); };
/** Screen dots at 45 degrees; `size` gives each its radius, from 0 to about 0.7 of the pitch. */
function dots(c: Ctx, col: string, x: number, y: number, w: number, h: number, pitch: number, size: (x: number, y: number) => number): void {
  c.fillStyle = col;
  c.beginPath();
  for (let j = 0, v = y; v <= y + h; v += pitch / 2, j++) for (let u = x + (j % 2 ? pitch / 2 : 0); u <= x + w; u += pitch) { const r = size(u, v) * pitch; if (r > 0.1) { c.moveTo(u + r, v); c.arc(u, v, r, 0, 7); } }
  c.fill();
}
/** The shadow a plate throws on a print: an oval of screen dots to the lower right. */
const cast = (c: Ctx, col: string, x: number, y: number, r: number, flat: number) => dots(c, col, x - r, y - r, r * 3, r * 3, 3.6, (u, v) => (Math.hypot((u - x - r * 0.34) / 1.12, (v - y - r * 0.3) / flat) < r ? 0.36 : 0));

/* ---------- the matchbox labels ---------- */
interface Area { x: number; y: number; w: number; h: number }
/** Where a design leaves room for its plate and its words. */
interface Spots { plate: [x: number, y: number, size: number]; words: Area; ink: Ink; small: string; tilt?: number; /** What lies over the plate. */ over?: () => void }
type Design = (c: Ctx, a: Area) => Spots;
const DESIGNS: Design[] = [
  // a cafe table under an awning
  (c, { x, y, w, h }) => {
    box(c, '#8fc4b4', x, y, w, h);
    const r = Math.min(w, h) * 0.37, px = x + w * 0.5, py = y + h * 0.65;
    oval(c, '#f4ebd7', x + w * 0.5, y + h * 1.22, w * 0.86, h * 0.86);
    const n = Math.round(w / 21), q = w / n;
    for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? '#f4ebd7' : '#e0432f'; c.beginPath(); c.rect(x + i * q, y, q, 20); c.arc(x + (i + 0.5) * q, y + 20, q / 2, 0, Math.PI); c.fill(); }
    return { plate: [px, py, r * 2], words: { x: x + 10, y: y + 38, w: w - 20, h: h * 0.2 }, ink: { face: KEY }, small: KEY };
  },
  // a zebra crossing over a black block
  (c, { x, y, w, h }) => {
    const cut = h * 0.7, step = 46;
    box(c, KEY, x, y, w, h);
    c.save(); c.beginPath(); c.rect(x, y, w, cut); c.clip();
    for (let i = -8; i * step < w + 40; i++) shape(c, '#f7c52d', [[x + i * step, y + cut], [x + i * step + step / 2, y + cut], [x + i * step + step / 2 + cut * 0.75, y], [x + i * step + cut * 0.75, y]]);
    c.restore();
    const r = Math.min(w, cut) * 0.42;
    return { plate: [x + w / 2, y + cut * 0.52, r * 2], words: { x: x + 12, y: y + cut + 8, w: w - 24, h: h - cut - 34 }, ink: { face: '#f7c52d' }, small: '#f4ebd7' };
  },
  // a moon over hills
  (c, { x, y, w, h }) => {
    box(c, '#23479a', x, y, w, h);
    const px = x + w * 0.5, py = y + h * 0.4, r = Math.min(w, h) * 0.35;
    oval(c, '#f3d04e', px, py, r * 1.3);
    for (const [u, v, k] of [[0.07, 0.1, 1], [0.9, 0.08, 1], [0.95, 0.5, 0.8], [0.05, 0.56, 0.8], [0.13, 0.3, 0.6], [0.9, 0.27, 0.6]]) { const a = x + u * w, b = y + v * h, q = 6 * k; shape(c, '#f4ebd7', [[a, b - q], [a + q * 0.28, b - q * 0.28], [a + q, b], [a + q * 0.28, b + q * 0.28], [a, b + q], [a - q * 0.28, b + q * 0.28], [a - q, b], [a - q * 0.28, b - q * 0.28]]); }
    oval(c, '#e8644a', x + w * 0.1, y + h * 1.08, w * 0.6, h * 0.42); oval(c, '#e8644a', x + w * 0.95, y + h * 1.12, w * 0.6, h * 0.42);
    dots(c, KEY, x, y + h * 0.62, w, h * 0.38, 4, (u, v) => (Math.hypot((u - x - w * 0.95) / (w * 0.6), (v - y - h * 1.12) / (h * 0.42)) < 1 ? 0.12 + 0.3 * Math.max(0, (u - x) / w - 0.4) : 0));
    oval(c, KEY, x + w * 0.5, y + h * 1.28, w * 0.95, h * 0.55);
    return { plate: [px, py, r * 2], words: { x: x + 12, y: y + h * 0.77, w: w - 24, h: h * 0.23 - 28 }, ink: { face: '#f3d04e' }, small: '#f4ebd7' };
  },
  // a checked cloth with a slanted band
  (c, { x, y, w, h }) => {
    box(c, '#f4ebd7', x, y, w, h);
    const n = Math.round(w / 26), q = w / n;
    for (let j = 0; j * q < h; j++) for (let i = 0; i < n; i++) if ((i + j) % 2) box(c, '#e0432f', x + i * q, y + j * q, q, q);
    const lift = w * 0.13, top = h * 0.66, deep = h * 0.25;
    const r = Math.min(w, h) * 0.38, px = x + w * 0.5, py = y + h * 0.37;
    const over = () => {
      shape(c, KEY, [[x, y + top + lift - 6], [x + w, y + top - lift - 6], [x + w, y + h], [x, y + h]]);
      shape(c, '#f7c52d', [[x, y + top + lift], [x + w, y + top - lift], [x + w, y + top - lift + deep], [x, y + top + lift + deep]]);
    };
    return { plate: [px, py, r * 2], words: { x: x + 14, y: y + top + 8, w: w - 28, h: deep - 16 }, ink: { face: KEY }, small: '#f4ebd7', tilt: -Math.atan2(2 * lift, w), over };
  },
  // rows of waves
  (c, { x, y, w, h }) => {
    box(c, '#f4a63a', x, y, w, h);
    const r = Math.min(w, h) * 0.38, px = x + w * 0.5, py = y + h * 0.62, n = 6, q = w / n;
    for (let j = 0; y + h * 0.5 + j * q * 0.42 < y + h + q; j++) for (let i = -1; i <= n; i++) { const u = x + (i + (j % 2 ? 1 : 0.5)) * q, v = y + h * 0.5 + j * q * 0.42; for (const [k, col] of [[0.54, '#f4ebd7'], [0.48, '#1f6f78'], [0.33, '#f4ebd7'], [0.27, '#1f6f78'], [0.12, '#f4ebd7']] as const) oval(c, col, u, v, q * k); }
    return { plate: [px, py, r * 2], words: { x: x + 10, y: y + 10, w: w - 20, h: h * 0.2 }, ink: { face: '#8c1f1c' }, small: '#8c1f1c' };
  },
];
const wordsOf = (m: Moment): string => m.what === 'first' ? 'First cook of the year' : m.what === 'land' ? `First ${landName(m.land!)} dish` : m.what === 'busy' ? `${m.count} cooks in one day` : m.what === 'star' ? `${landName(m.land!)}, ${m.stars} ${m.stars === 1 ? 'star' : 'stars'}` : `${m.count} ${m.count === 1 ? 'like' : 'likes'}`;
/** Specks where the paper shows through the ink. */
const worn = (c: Ctx, { x, y, w, h }: Area, seed: number) => { c.fillStyle = PAPER; for (let i = 0; i < (w * h) / 420; i++) { const s = 0.5 + rnd(i, seed + 2) * 0.9; c.fillRect(x + rnd(i, seed) * w, y + rnd(i, seed + 1) * h, s, s); } };
/** A row of matches, some with other heads. */
function matches(c: Ctx, { x, y, w, h }: Area, sticks: number): void {
  const step = w / sticks;
  for (let i = 0; i < sticks; i++) {
    const u = x + (i + 0.5) * step, v = y + rnd(i, 5) * h * 0.16;
    box(c, KEY, u - 1.5, v + 9, 7, h); box(c, '#f4ebd7', u - 3, v + 8, 6, h); box(c, '#e2b46a', u + 1, v + 8, 2, h);
    oval(c, KEY, u + 1, v + 9, 5.5, 8.5); oval(c, i % 3 === 1 ? '#f7c52d' : '#23479a', u, v + 8, 5, 8); oval(c, '#f4ebd7', u - 1.6, v + 5, 1.2, 2.2);
  }
}
export function labels(s: Scene): HTMLCanvasElement {
  const p = new Page(s), { c } = p, { data, facts } = s, list = momentsOf(data, facts), X = 24, Y = 26, gap = 18, W = RW - 2 * X, H = RH - 2 * Y - 14;
  box(c, PAPER, 0, 0, RW, RH);
  dots(c, '#e6dabf', 0, 0, RW, RH, 9, (x, y) => (rnd(Math.round(x), Math.round(y)) < 0.12 ? 0.1 : 0));
  // the title takes one place, a wide one when the count is even
  const wide = list.length % 2 === 0, rows = Math.ceil((list.length + 1) / 2), hh = wide ? 190 : 0, half = (W - gap) / 2, tall = (H - (wide ? hh + gap : 0) - gap * (rows - (wide ? 2 : 1))) / (wide ? rows - 1 : rows);
  const cell = (i: number): Area => { const k = wide ? i : i + 1; return { x: X + (k % 2) * (half + gap), y: Y + (wide ? hh + gap : 0) + Math.floor(k / 2) * (tall + gap), w: half, h: tall }; };
  const print = (a: Area, left: string, right: string, draw: (a: Area) => void) => {
    const q = { x: a.x, y: a.y, w: a.w, h: a.h - 13 };
    c.save(); c.beginPath(); c.rect(q.x, q.y, q.w, q.h); c.clip(); draw(q); c.restore();
    p.text(left, S, KEY, a.x, a.y + a.h - 9); p.text(right, S, KEY, a.x + a.w, a.y + a.h - 9, 1, 'r');
    for (const [u, v, dx, dy] of [[a.x, a.y, -1, -1], [a.x + a.w, a.y, 1, -1], [a.x, a.y + a.h, -1, 1], [a.x + a.w, a.y + a.h, 1, 1]]) { box(c, KEY, dx < 0 ? u - 7 : u + 2, v - 0.25, 5, 0.6); box(c, KEY, u - 0.25, dy < 0 ? v - 7 : v + 2, 0.6, 5); }
  };
  print(wide ? { x: X, y: Y, w: W, h: hh } : { x: X, y: Y, w: half, h: tall }, s.by, 'Flavor Atlas', a => {
    box(c, '#e0432f', a.x, a.y, a.w, a.h);
    worn(c, a, 90);
    const parts = wide ? [data.period] : [data.period.slice(0, 2), data.period.slice(2)], zone = wide ? { w: a.w * 0.66, h: a.h - 36 } : { w: a.w - 36, h: a.h * 0.66 }, px = Math.min(...parts.map(t => fit(t, zone.w, (zone.h - 10 * (parts.length - 1)) / parts.length, 300)));
    const set = parts.map(t => letters(t, px, { face: '#f4ebd7', depth: 6, side: KEY })), high = set.reduce((n, t) => n + t.height, 0) + 4 * (set.length - 1);
    let v = wide ? a.y + (a.h - high) / 2 : a.y + 16;
    for (const t of set) { p.word(t, wide ? a.x + 20 : a.x + (a.w - t.width) / 2, v); v += t.height + 4; }
    matches(c, wide ? { x: a.x + a.w * 0.74, y: a.y + 26, w: a.w * 0.22, h: a.h } : { x: a.x + 12, y: a.y + a.h * 0.75, w: a.w - 24, h: a.h * 0.4 }, wide ? 6 : 11);
  });
  list.forEach((m, i) => print(cell(i), shortDate(m.cook.day), 'Flavor Atlas', a => {
    const d = DESIGNS[i % DESIGNS.length](c, a);
    worn(c, a, i * 7);
    const name = data.dishes[m.cook.dish].name, set = lines(name, d.words.w, d.words.h - 14, 44), rows = set.rows.map(r => letters(r, set.px, d.ink)), step = Math.max(...rows.map(r => r.height)) + 3;
    const [px, py, size] = d.plate, shot = s.shots.get(m.cook.id);
    // a plate throws a round shadow, a print a square one, a drawn dish a low one of its own width
    if (shot?.plate) cast(c, KEY, px, py, size / 2, shot.plate[3] * shot.h / Math.max(shot.plate[2] * shot.w, shot.plate[3] * shot.h));
    else if (shot) dots(c, KEY, px - size * 0.38, py - size * 0.38, size * 0.92, size * 0.92, 3.6, () => 0.36);
    else dots(c, KEY, px - size, py, size * 2, size, 3.6, (u, v) => (Math.hypot((u - px - size * 0.12) / 1.75, v - py - size * 0.27) < size * 0.23 ? 0.36 : 0));
    p.food(m.cook, px, py, size, 0, { edge: 0, shadow: [0, 0, 0, 0] });
    d.over?.();
    c.save();
    c.translate(d.words.x + d.words.w / 2, d.words.y + d.words.h / 2);
    if (d.tilt) c.rotate(d.tilt);
    const top = -(rows.length * step + (d.tilt ? 0 : 16)) / 2;
    rows.forEach((r, k) => p.word(r, -r.width / 2, top + k * step));
    if (!d.tilt) p.text(wordsOf(m), B, d.small, 0, top + rows.length * step + 3, 1, 'c');
    c.restore();
    if (d.tilt) p.text(wordsOf(m), B, d.small, a.x + a.w - 10, a.y + a.h - 18, 1, 'r');
  }));
  // the printer's patches in the margin
  [KEY, '#e0432f', '#f7c52d', '#23479a', '#1f6f78', '#f4a63a', '#8fc4b4'].forEach((q, i) => box(c, q, X + i * 15, RH - 19, 12, 10));
  for (const x of [RW / 2, RW - X - 8]) { c.strokeStyle = KEY; c.lineWidth = 0.7; c.beginPath(); c.arc(x, RH - 14, 4.5, 0, 7); c.moveTo(x - 8, RH - 14); c.lineTo(x + 8, RH - 14); c.moveTo(x, RH - 22); c.lineTo(x, RH - 6); c.stroke(); }
  return p.cv;
}

/* ---------- the poster ---------- */
/** How many names stand in each row of the bill. */
const BILL = [[1], [1, 1], [1, 2], [1, 1, 2], [1, 2, 2], [1, 2, 3], [1, 2, 2, 2], [1, 2, 2, 3], [1, 2, 3, 3]];
export function poster(s: Scene): HTMLCanvasElement {
  const p = new Page(s), { c } = p, { data, facts } = s, all = data.pals.slice(0, 9), m = 16, red = '#d3202e';
  box(c, '#fbf6ea', 0, 0, RW, RH);
  // three inks run into each other on the roller
  const g = c.createLinearGradient(0, m, 0, RH - m);
  for (const [t, q] of [[0, '#ffd51f'], [0.2, '#ffc21f'], [0.45, '#ff7a2f'], [0.62, '#ff5a6a'], [0.8, '#ff9a3c'], [1, '#ffd51f']] as const) g.addColorStop(t, q);
  c.fillStyle = g;
  c.fillRect(m, m, RW - 2 * m, RH - 2 * m);
  const L = m + 14, R = RW - L, w = R - L;
  box(c, KEY, m, m, RW - 2 * m, 30);
  p.text('Flavor Atlas', B, '#ffd51f', L, m + 9); p.text(s.by, B, '#ffd51f', R, m + 9, 1, 'r');
  const year = letters(data.period, fit(data.period, w - 10, 170, 400), { face: KEY, depth: 7, side: red });
  p.word(year, RW / 2 - year.width / 2, m + 42);
  // the best dishes of the year stand in front, on a ground of screen dots
  const cy = 392, some = facts.picks.filter((q, i, a) => a.findIndex(z => z.dish === q.dish) === i).slice(0, 3);
  dots(c, red, m, 230, RW - 2 * m, 330, 9, (x, y) => Math.max(0, 0.62 - Math.hypot(x - RW / 2, (y - cy) * 1.25) / 420));
  const at = some.length === 1 ? [[RW / 2, cy, 300]] : some.length === 2 ? [[RW / 2 - 110, cy, 250], [RW / 2 + 116, cy, 240]] : [[RW / 2, cy + 6, 286], [RW / 2 - 168, cy - 30, 188], [RW / 2 + 168, cy - 30, 188]];
  some.map((q, i) => ({ q, i })).reverse().forEach(({ q, i }) => p.food(q, at[i][0], at[i][1], at[i][2], i ? (i === 1 ? -9 : 9) : 0, { edge: 4, shadow: [5, 6, 0, 1] }));
  // the chef whose year it was, on a slanted band
  c.save();
  c.translate(RW / 2, 528);
  c.rotate(-0.055);
  box(c, KEY, -RW, -31, RW * 2, 72); box(c, red, -RW, -36, RW * 2, 70); box(c, '#fbf6ea', -RW, -31, RW * 2, 2); box(c, '#fbf6ea', -RW, 27, RW * 2, 2);
  const chef = letters(s.chef, fit(s.chef, w - 40, 44, 62), { face: '#fff6da', depth: 3, side: KEY });
  p.word(chef, -chef.width / 2, -1 - chef.height / 2);
  c.restore();
  // everyone else on the bill, the closest chefs largest
  const rows = BILL[all.length - 1] ?? [], share = (n: number) => [0, 1.25, 1, 0.8][n], top = 590, deep = RH - m - 34 - top, sum = rows.reduce((n, q) => n + share(q), 0);
  let y = top, k = 0;
  for (const n of rows) {
    const h = Math.min(120, (deep * share(n)) / sum), cw = w / n;
    for (let i = 0; i < n; i++, k++) {
      const q = all[k], pic = q.avatar ? spriteCanvas(q.avatar.id, storedSprite(q.avatar.id, q.avatar.sprite as SpriteData | null)) : plateCanvas(), z = n === 1 ? 3 : 2, side = 24 * z + 6, room = cw - side - 12, set = lines(q.name, room, h - 26, 80), names = set.rows.map(r => letters(r, set.px, { face: KEY })), step = Math.max(...names.map(r => r.height)) + 2, small = n > 2 ? S : B, user = short(`@${q.username}`, small, room);
      const wide = Math.max(...names.map(r => r.width), widthOf(user, small)), x = L + i * cw + (cw - side - wide) / 2, high = names.length * step + 15, v = y + (h - high) / 2;
      p.sticker(pic, x + side / 2 - 3, y + h / 2, z, true, 0.5);
      names.forEach((r, j) => p.word(r, x + side, v + j * step));
      p.text(user, small, '#7a0f22', x + side + 1, v + names.length * step + 2);
    }
    y += h;
    if (k < all.length) box(c, KEY, L, y - 1, w, 2);
  }
  box(c, KEY, m, RH - m - 22, RW - 2 * m, 22);
  const lands = facts.lands.slice(0, 40).map(l => flagColors(l.id, 3)), step = w / Math.max(1, lands.length);
  // a line of the year's flags along the foot
  lands.forEach((q, i) => { const f = Math.min(24, step - 4); q.forEach((col, j) => box(c, col, L + i * step + (step - f) / 2 + (j * f) / q.length, RH - m - 17, f / q.length + 0.2, 12)); });
  return p.cv;
}
