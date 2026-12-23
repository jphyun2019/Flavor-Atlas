// Things bought in the shop, on the map: where each boat sails or animal lives, and drawing them.
// What is owned comes from the server's save (game/shop.ts); this only shows it.
import { RM, hash } from './core';
import { onFlagLoad } from './flags';
import { boats, depthAtW, ownerAtW } from './land';
import { canvas, put, type Ctx } from './pix';
import { currentState, player } from './player';
import { BOATS, CAT, CRANE, DOG, HATCHLING, TURTLE, WHALE, type Grid } from './shopart';
import { plotBox } from './grow';
import { wavingFlag } from './unlocks';
import { FS, HB, WH, WW, dishes, hubs } from './world';
import { placesFor, type ItemId, type Owned } from './game/shop';

/* ---------- pictures ---------- */
const cache = new Map<Grid, [HTMLCanvasElement, HTMLCanvasElement]>();
/** A grid as a canvas; drawn facing right, `left` mirrors it. */
export function gridPic(g: Grid, left = false): HTMLCanvasElement {
  let two = cache.get(g);
  if (!two) {
    two = [false, true].map(flip => {
      const { cv, c } = canvas(g.w, g.h);
      g.px.forEach((col, i) => { if (col) put(c, flip ? g.w - 1 - (i % g.w) : i % g.w, Math.floor(i / g.w), col); });
      return cv;
    }) as [HTMLCanvasElement, HTMLCanvasElement];
    cache.set(g, two);
  }
  return two[left ? 1 : 0];
}
/** Room around the hull for a flag. */
const SIDE = 6, TOP = 14;
const flown = new Map<string, HTMLCanvasElement>();
onFlagLoad(() => flown.clear());
/** A bought boat, with the flag of `land` on its pole; the flag streams out behind. */
export function boatPic(item: ItemId, land: string | null, left: boolean, t: number): HTMLCanvasElement {
  const f = ((t % 4) + 4) % 4, b = BOATS[item], g = b.frames[b.frames.length === 2 ? f >> 1 : f % b.frames.length];
  const key = `${item}:${land}:${left}:${f}`, hit = flown.get(key);
  if (hit) return hit;
  const { cv, c } = canvas(g.w + 2 * SIDE, g.h + TOP);
  c.drawImage(gridPic(g, left), SIDE, TOP);
  if (land) {
    const mast = (left ? g.w - 1 - b.mast[0] : b.mast[0]) + SIDE, foot = b.mast[1] + TOP, top = foot - 12, low = foot + b.pole;
    put(c, mast - 1, top - 1, '#2e1a0e', 3, low - top + 1);
    put(c, mast, top, '#a8743c', 1, low - top);
    wavingFlag(c, land, mast, top, !left, f);
  }
  flown.set(key, cv);
  return cv;
}
const PETS: Partial<Record<ItemId, Grid[]>> = { cat: CAT, dog: DOG };
const FLAP = [0, 1, 2, 3, 2, 1], BLOW = [0, 1, 1, 2, 3, 2, 3, 2, 3, 0];
/** One moment of an item, for the shop. */
export function itemPic(item: ItemId, land: string | null, t: number): HTMLCanvasElement {
  if (item in BOATS) return boatPic(item, land, false, t);
  const pet = PETS[item];
  if (pet) return gridPic(pet[t % 12 < 6 ? t % 2 : 2 + (t >> 1) % 2]);
  return gridPic(item === 'turtles' ? TURTLE[t % 4] : item === 'cranes' ? CRANE[FLAP[t % 6]] : WHALE[BLOW[(t >> 1) % BLOW.length]]);
}

/* ---------- places ---------- */
interface Hub { id: string; x: number; y: number; bx?: number; by?: number }
/** A spot on the map, in map units, for the nth owned thing. */
interface Thing { n: number; item: ItemId; x: number; y: number; seed: number }
let things: Thing[] = [];
type Boat = { x: number; y: number; ox?: number; oy?: number; of?: Hub; p: number; h: number; v: number; w: number; bought?: ItemId; flag?: string | null; n?: number };
const fleet = boats as Boat[];
const land = (id: string) => (HB as Record<string, Hub>)[id];

/** The open water nearest a point whose depth lies between two bounds, clear of the spots taken. */
function seaBy(x: number, y: number, d0: number, d1: number, taken: { x: number; y: number }[], apart: number): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null, bd = Infinity;
  for (let Y = 60; Y < WH - 60; Y += 26) for (let X = 60; X < WW - 60; X += 26) {
    const d = Math.hypot(X - x, Y - y);
    if (d >= bd) continue;
    const deep = depthAtW(X, Y);
    if (deep < d0 || deep > d1 || taken.some(q => Math.hypot(q.x - X, q.y - Y) < apart)) continue;
    bd = d;
    best = { x: X, y: Y };
  }
  return best;
}
/** Dry land of its own around `H` for a pet to stroll on, away from dishes, buildings and other pets. */
function groundBy(H: Hub, taken: Thing[]): { x: number; y: number } {
  const own = (hubs as Hub[]).indexOf(H), cx = H.bx ?? H.x, cy = H.by ?? H.y, box = plotBox(H as Parameters<typeof plotBox>[0]);
  let best = { x: cx, y: cy + 14 * FS }, most = -1;
  for (let r = 14; r < 150; r += 6) for (let k = 0; k < 24; k++) {
    const x = cx + Math.cos(k * 0.2618 + r) * r * FS, y = cy + Math.sin(k * 0.2618 + r) * r * FS;
    if (![[-13, 0], [13, 0], [-13, 7], [13, 7], [0, -6], [0, 10]].every(([i, j]) => ownerAtW(x + i * FS, y + j * FS) === own)) continue;
    if (Math.abs(x - cx) < (box.hw + 13) * FS && y - cy > -(box.up + 8) * FS && y - cy < (box.down + 22) * FS) continue;
    // the flag flies up and to the right of the building
    if (x > cx - 20 * FS && x < cx + 52 * FS && y < cy && y - cy > -(box.up + 44) * FS) continue;
    const free = Math.min(60, ...(dishes as { x: number; y: number }[]).map(o => Math.hypot(o.x - x, o.y - y) / FS), ...taken.map(o => Math.hypot(o.x - x, o.y - y) / FS));
    if (free > 34) return { x, y };
    if (free > most) { most = free; best = { x, y }; }
  }
  return best;
}
/** Put everything that is out on the map. Called once the map is laid out and after every change. */
export function settleShop(): void {
  const owned = player().shop, best = placesFor('cat', currentState().cuisines)[0];
  // boats already sailing stay where they are
  const was = new Map(fleet.filter(b => b.bought).map(b => [b.n!, b]));
  for (let i = fleet.length - 1; i >= 0; i--) if (fleet[i].bought) fleet.splice(i, 1);
  things = [];
  owned.forEach((o: Owned, n) => {
    if (!o.out) return;
    const H = land(o.place ?? best), seed = hash(n, 947);
    if (!H) return;
    if (o.item in BOATS) {
      const old = was.get(n);
      if (old && old.flag === o.place) { fleet.push(old); return; }
      const at = seaBy(H.x, H.y, 24, 60, fleet.filter(b => b.of || b.bought), 130);
      if (at) fleet.push({ ...at, ...(o.place ? { ox: at.x, oy: at.y, of: H } : {}), p: seed * 6.28, h: hash(n, 953) * 6.28, v: 7 + seed * 3, w: seed * 100, bought: o.item, flag: o.place, n });
      return;
    }
    const kin = things.filter(q => q.item === o.item);
    const at = PETS[o.item] ? groundBy(H, things)
      : o.item === 'turtles' ? seaBy(H.x, H.y, 14, 34, [...things, ...fleet.filter(b => b.of || b.bought)], 130)
      : o.item === 'whale' ? seaBy(H.x, H.y, 60, 160, things, 260) ?? seaBy(H.x, H.y, 26, 160, things, 180)
      : { x: H.x, y: H.y + kin.length * 40 * FS };
    if (at) things.push({ n, item: o.item, ...at, seed });
  });
}
/** Where the nth owned thing is now. */
export const whereIs = (n: number): { x: number; y: number } | undefined => fleet.find(b => b.bought && b.n === n) ?? things.find(q => q.n === n);

/* ---------- on the map ---------- */
type Seen = (x: number, y: number, m?: number) => boolean;
const snap = (v: number) => Math.round(v / FS) * FS;
const stamp = (c: Ctx, cv: HTMLCanvasElement, x: number, y: number) => c.drawImage(cv, snap(x), snap(y), cv.width * FS, cv.height * FS);
/** `x`, `y` is the middle of the boat; its waterline sits where a plain boat's does. */
export function drawBought(c: Ctx, o: Boat, x: number, y: number, left: boolean, t: number): void {
  const cv = boatPic(o.bought!, o.flag ?? null, left, RM ? 0 : Math.floor(t * 4 + o.p));
  stamp(c, cv, x - (cv.width / 2) * FS, y + (7 - BOATS[o.bought!].sink - TOP) * FS);
}
/** Turtles and whales, under the boats. */
export function drawSwimming(c: Ctx, t: number, seen: Seen): void {
  for (const q of things) {
    if (q.item === 'turtles' && seen(q.x, q.y, 90)) {
      // one leads, two small ones follow on the same slow loop
      for (const [k, lag] of [[0, 0], [1, 0.62], [2, 0.95]]) {
        const a = (RM ? 0 : t * 0.16) + q.seed * 6.28 - lag, x = q.x + Math.cos(a) * 26 * FS, y = q.y + Math.sin(a) * 13 * FS + (k === 2 ? 5 * FS : 0);
        const set = k ? HATCHLING : TURTLE, cv = gridPic(set[RM ? 0 : Math.floor(t * 3 + k * 1.7) % set.length], Math.sin(a) > 0);
        c.fillStyle = 'rgba(6,34,78,.2)';
        c.fillRect(snap(x - (cv.width / 2 - 3) * FS), snap(y + (cv.height / 2) * FS), (cv.width - 6) * FS, 2 * FS);
        stamp(c, cv, x - (cv.width / 2) * FS, y - (cv.height / 2) * FS);
      }
    }
    if (q.item === 'whale' && seen(q.x, q.y, 140)) {
      // up for air, a few breaths, then the tail goes under and it comes up a little further on
      const round = 16, u = RM ? 4 : (t + q.seed * round) % round, lap = RM ? 0 : Math.floor((t + q.seed * round) / round), left = lap % 2 === 1;
      const x = q.x + (lap % 2 ? 1 : -1) * 14 * FS, f = u < 0.7 ? 0 : u < 7 ? 1 + [0, 1, 2, 1, 2, 0][Math.floor(u * 3) % 6] : u < 7.7 ? 0 : u < 9.4 ? 4 : -1;
      if (f >= 0) stamp(c, gridPic(WHALE[f], left), x - 25 * FS, q.y - 26 * FS);
      else { c.fillStyle = 'rgba(12,40,84,.28)'; c.fillRect(snap(x - 15 * FS), snap(q.y), 30 * FS, 5 * FS); c.fillRect(snap(x - 11 * FS), snap(q.y - 2 * FS), 22 * FS, 9 * FS); }
    }
  }
}
let looked = 0;
/** A pet makes room when a dish settles on its spot. */
function makeRoom(t: number): void {
  if (Math.abs(t - looked) < 1) return;
  looked = t;
  for (const q of things) {
    if (!PETS[q.item] || !(dishes as { x: number; y: number }[]).some(o => Math.hypot(o.x - q.x, o.y - q.y) < 17 * FS)) continue;
    const H = land(player().shop[q.n]?.place ?? '');
    if (H) Object.assign(q, groundBy(H, things.filter(o => o !== q)));
  }
}
/** Cats and dogs: a stroll out, a sit, a stroll back, a nap. */
export function drawPets(c: Ctx, t: number, seen: Seen): void {
  makeRoom(t);
  for (const q of things) {
    const set = PETS[q.item];
    if (!set || !seen(q.x, q.y, 50)) continue;
    const u = RM ? 7 : (t + q.seed * 26) % 26, step = Math.floor(t * 5) % 2;
    const [dx, f, left] = u < 5 ? [-5 + u * 2, step, false] : u < 12 ? [5, 2 + (Math.floor(t * 1.5) % 4 === 0 ? 1 : 0), false] : u < 17 ? [5 - (u - 12) * 2, step, true] : [-5, 4, true];
    const cv = gridPic(set[f], left), x = q.x + dx * FS - (cv.width / 2) * FS, y = q.y + (6 - cv.height) * FS;
    c.fillStyle = 'rgba(30,20,10,.24)';
    c.fillRect(snap(x + FS), snap(y) + (cv.height - 1) * FS, (cv.width - 2) * FS, 2 * FS);
    stamp(c, cv, x, y);
  }
}
/** Cranes circle high over their land, their shadows on the ground below. */
export function drawCranes(c: Ctx, t: number, seen: Seen): void {
  for (const q of things) {
    if (q.item !== 'cranes' || !seen(q.x, q.y, 420)) continue;
    [[0, 0], [0.13, -13], [0.15, 15], [0.29, -25]].forEach(([lag, side], k) => {
      const a = (RM ? 0.8 : t * 0.11) + q.seed * 6.28 - lag, x = q.x + Math.cos(a) * 130 * FS, y = q.y + (Math.sin(a) * 58 + side) * FS;
      const cv = gridPic(CRANE[RM ? 1 : FLAP[Math.floor(t * 5 + k * 1.6) % 6]], Math.sin(a) > 0);
      c.fillStyle = 'rgba(20,40,30,.16)';
      c.fillRect(snap(x - 7 * FS), snap(y + 30 * FS), 14 * FS, 2 * FS);
      stamp(c, cv, x - (cv.width / 2) * FS, y - (cv.height / 2) * FS);
    });
  }
}
