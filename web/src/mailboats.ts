// Boats that bring postcards: up to three followed chefs with a card the player has not seen sail in from the land it
// was cooked in, anchor near home and wait to be pressed. The server picks them (boatsOf in api/_lib/feed.ts).
import { RM } from './core';
import { boatPic, seaBy } from './fleet';
import { boats as boats_, depthAtW, WSPR } from './land';
import { textLabel, type Label } from './landmark';
import { canvas, put, sprite, type Ctx } from './pix';
import { currentState, player } from './player';
import { BOATS } from './shopart';
import { placesFor } from './game/shop';
import type { MailBoat } from './game/publicPost';
import { st } from './state';
import { BOAT_CX, BOAT_CY, BOAT_H, BOAT_W, flagBoat } from './unlocks';
import { FS as FS_, HB as HB_, WH as WH_, WW as WW_ } from './world';

const HULL = WSPR as Record<string, HTMLCanvasElement>, FS = FS_ as number, WW = WW_ as number, WH = WH_ as number, HB = HB_ as Record<string, { x: number; y: number }>;
interface Sail { of: MailBoat; /** From the anchor outward. */ way: [number, number][]; /** When it set off, in map time; null once at anchor. */ from: number | null; out: boolean; x: number; y: number; left: boolean; /** Where its letter is on the screen, for presses. */ box: [number, number, number, number] | null }
let sails: Sail[] = [], waiting: MailBoat[] = [], clock = 0, due = false;

/* ---------- on this device: the switch, and cards already read ---------- */
const kept = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* only for this visit */ } };
let on = kept('fa.mail') !== 'off';
const read = new Set((kept('fa.read') ?? '').split(',').filter(Boolean));
export const mailOn = (): boolean => on;
export function turnMail(to: boolean): void { on = to; keep('fa.mail', to ? 'on' : 'off'); setMail(waiting); }

/* ---------- the way in ---------- */
const CELL = 26, W = Math.ceil(WW / CELL), H = Math.ceil(WH / CELL), FAR = 34;
/** Over open water from an anchor toward a land, as far as a boat is seen coming. */
function wayTo(at: { x: number; y: number }, land: { x: number; y: number }): [number, number][] {
  const start = Math.floor(at.y / CELL) * W + Math.floor(at.x / CELL), from = new Map<number, number>([[start, -1]]), mid = (k: number): [number, number] => [(k % W + 0.5) * CELL, (Math.floor(k / W) + 0.5) * CELL];
  let edge = [start], best = start, near = Infinity;
  for (let d = 0; d < FAR && edge.length; d++) {
    const next: number[] = [];
    for (const k of edge) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = k % W + i, y = Math.floor(k / W) + j, q = y * W + x;
      if (x < 2 || y < 2 || x > W - 3 || y > H - 3 || from.has(q) || (depthAtW as (x: number, y: number) => number)(...mid(q)) < 14) continue;
      from.set(q, k);
      next.push(q);
      const [mx, my] = mid(q), far = Math.hypot(mx - land.x, my - land.y);
      if (d > 8 && far < near) { near = far; best = q; }
    }
    edge = next;
  }
  const way: [number, number][] = [];
  for (let k = best; k >= 0; k = from.get(k)!) way.unshift(mid(k));
  way[0] = [at.x, at.y];
  // corners rounded off
  return way.map((_, i) => { const near = way.slice(Math.max(0, i - 2), i + 3); return i ? [near.reduce((s, q) => s + q[0], 0) / near.length, near.reduce((s, q) => s + q[1], 0) / near.length] : way[0]; });
}
function homeSpot(): { x: number; y: number } {
  const p = player().profile;
  return (st.home as { x: number; y: number } | null) ?? (p?.homeX != null && p.homeY != null ? { x: p.homeX, y: p.homeY } : HB[p?.favoriteCuisine ?? ''] ?? HB[placesFor('cat', currentState().cuisines)[0]] ?? HB.italian);
}
/** The boats that should be there now; the others leave. */
export function setMail(all: MailBoat[]): void {
  waiting = all;
  // an answer can come before the map
  due = !st.mapLoaded;
  if (due) return;
  const now = on ? all.filter(b => !read.has(b.post)) : [];
  for (const s of sails) if (!s.out && !now.some(b => b.post === s.of.post)) leave(s);
  const home = homeSpot();
  for (const of of now) {
    if (sails.some(s => s.of.post === of.post)) continue;
    const taken = [...sails.map(s => ({ x: s.way[0][0], y: s.way[0][1] })), ...(boats_ as { x: number; y: number }[])];
    const at = seaBy(home.x, home.y, 20, 80, taken, 120);
    if (!at) continue;
    const way = wayTo(at, HB[of.land] ?? home), end = way[way.length - 1];
    sails.push({ of, way, from: RM ? null : clock + sails.length * 0.7, out: false, x: RM ? at.x : end[0], y: RM ? at.y : end[1], left: at.x < end[0], box: null });
  }
}
function leave(s: Sail): void {
  if (RM) { sails = sails.filter(q => q !== s); return; }
  Object.assign(s, { out: true, from: clock, box: null });
}
/** Its card was opened. */
export function readMail(post: string): void {
  read.add(post);
  keep('fa.read', [...read].slice(-40).join(','));
  const s = sails.find(q => q.of.post === post);
  if (s) leave(s);
}
export const mailAt = (x: number, y: number): MailBoat | null => sails.find(s => s.box && x >= s.box[0] && x <= s.box[2] && y >= s.box[1] && y <= s.box[3])?.of ?? null;
/** Where boats lie now, for their lanterns. */
export const mailBoats = (): { x: number; y: number }[] => sails;

/* ---------- drawing ---------- */
const TRIP = 7;
function sailOn(t: number): void {
  clock = t;
  for (const s of sails) {
    if (s.from === null) continue;
    const u = Math.min(1, Math.max(0, (t - s.from) / TRIP)), far = (s.out ? u * u : (1 - u) ** 2) * (s.way.length - 1), i = Math.min(s.way.length - 2, Math.floor(far)), f = far - i;
    if (s.way.length < 2) { s.from = null; continue; }
    const [a, b] = [s.way[i], s.way[i + 1]], x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
    if (Math.abs(x - s.x) > 0.3) s.left = x < s.x;
    s.x = x; s.y = y;
    if (u >= 1 && !s.out) s.from = null;
  }
  sails = sails.filter(s => !(s.out && t - s.from! >= TRIP));
}
const snap = (v: number) => Math.round(v / FS) * FS;
/** On the water, in map units. */
export function drawMail(c: Ctx, t: number, seen: (x: number, y: number, m?: number) => boolean): void {
  if (due && st.mapLoaded) setMail(waiting);
  sailOn(t);
  for (const s of sails) {
    if (!seen(s.x, s.y, 90)) continue;
    const bob = RM ? 0 : Math.round(Math.sin(t * 1.4 + s.way[0][0]) * 1.5) * FS, X = snap(s.x), Y = snap(s.y), frame = RM ? 0 : Math.floor(t * 4), dir = s.left ? -1 : 1;
    // a boat that is far off, or nearly gone, comes out of the haze in steps
    const age = s.from === null ? 1 : s.out ? 1 - (t - s.from) / TRIP : (t - s.from) / TRIP;
    c.globalAlpha = Math.min(1, Math.max(0, Math.ceil(age * 24) / 4));
    if (s.from !== null) for (let k = 1; k <= 6; k++) { c.fillStyle = `rgba(255,255,255,${0.62 - k * 0.08})`; const x = snap(X - dir * (8 + k * 5) * FS), w = Math.round(k * 0.6 + 1) * FS; c.fillRect(x, Y + 5 * FS - w, 2 * FS, FS); c.fillRect(x, Y + 5 * FS + w, 2 * FS, FS); }
    c.fillStyle = 'rgba(255,255,255,.5)';
    c.fillRect(X - 8 * FS, Y + 5 * FS + bob, 16 * FS, FS);
    if (s.of.boat) { const cv = boatPic(s.of.boat, s.of.land, s.left, frame); c.drawImage(cv, snap(X - (cv.width / 2) * FS), Y + (7 - BOATS[s.of.boat].sink - 14) * FS + bob, cv.width * FS, cv.height * FS); }
    else c.drawImage(flagBoat(s.of.land, s.left ? HULL.boatL : HULL.boat, s.left, frame), X - BOAT_CX * FS, Y - BOAT_CY * FS + bob, BOAT_W * FS, BOAT_H * FS);
    c.globalAlpha = 1;
  }
}
let letter: HTMLCanvasElement | null = null;
/** An envelope in a speech bubble. */
function bubble(): HTMLCanvasElement {
  if (letter) return letter;
  const { cv, c } = canvas(22, 16), full = 'kwwwwwwwwwwwwwwwwwwwwk';
  sprite(c, ['.kkkkkkkkkkkkkkkkkkkk.', full, 'kwwkkkkkkkkkkkkkkkkwwk', 'kwwkckccccccccckckkwwk', 'kwwkcckccccccckcckkwwk', 'kwwkccckccccckccckkwwk', 'kwwkcccckkkkkcccckkwwk', 'kwwkccccccccccccckkwwk', 'kwwkccccccccccccckkwwk', 'kwwkkkkkkkkkkkkkkkkwwk', full, '.kkkkkkkkwwwwkkkkkkkk.', '.........kwwk.........', '..........kk..........'], { k: '#3a2e26', w: '#fffaf0', c: '#f2d48e' }, 0, 0);
  put(c, 17, 3, '#d9a85a', 1, 6);
  return letter = cv;
}
const plates = new Map<Label, HTMLCanvasElement>();
/** A chef's name on a dark plate, so it does not read as a dish. */
function plate(name: string): HTMLCanvasElement {
  // a long name would cover the boats beside it
  const all = [...name], short = all.length <= 14 ? name : [...name.split(' ')[0]].slice(0, 14).join('');
  const t = textLabel(short, '10px Galmuri9', '#f3e9d8', '#2a211c'), had = plates.get(t);
  if (had) return had;
  const { cv, c } = canvas(t.width + 6, t.height + 4);
  put(c, 0, 0, '#0b0806', cv.width, cv.height);
  put(c, 1, 1, '#2a211c', cv.width - 2, cv.height - 2);
  c.drawImage(t, 3, 2);
  plates.set(t, cv);
  return cv;
}
/** Letters and names over everything, the same size at any zoom. `at` turns map units into screen pixels. */
export function drawLetters(c: Ctx, t: number, at: (x: number, y: number) => [number, number], scale: number, w: number, h: number): void {
  for (const s of sails) {
    s.box = null;
    if (s.out) continue;
    const [x, y] = at(s.x, s.y);
    if (x < -60 || y < -60 || x > w + 60 || y > h + 60) continue;
    const u = FS * scale, tall = (s.of.boat ? BOATS[s.of.boat].frames[0].h + 4 : 26) * u * 0.8, b = bubble(), n = plate(s.of.name), k = 2;
    const up = RM ? 0 : Math.round(Math.max(0, Math.sin(t * 2.2 + s.way[0][1])) * 3) * k, by = Math.round(y - tall - b.height * k), bx = Math.round(x - (b.width * k) / 2), nx = Math.round(x - (n.width * k) / 2), ny = Math.round(y + 9 * u);
    c.imageSmoothingEnabled = false;
    c.drawImage(b, bx, by - up, b.width * k, b.height * k);
    c.drawImage(n, nx, ny, n.width * k, n.height * k);
    s.box = [Math.min(bx, nx) - 4, by - 6, Math.max(bx + b.width * k, nx + n.width * k) + 4, ny + n.height * k + 4];
  }
}
/** For the test scripts. */
export const mailNow = () => sails.map(s => ({ name: s.of.name, here: s.from === null, box: s.box }));
