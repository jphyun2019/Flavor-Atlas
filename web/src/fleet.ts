// Things bought in the shop, on the map: where each boat sails or animal lives, and drawing them.
// What is owned comes from the server's save (game/shop.ts); this only shows it.
import { RM, hash } from './core';
import { flagColors, onFlagLoad } from './flags';
import { boats, depthAtW, ownerAtW, recompose } from './land';
import { canvas, put, type Ctx } from './pix';
import { currentState, player } from './player';
import { BOATS, CAT, CRANE, DOG, HATCHLING, TURTLE, WHALE, type Grid } from './shopart';
import { CAMELS, CAPYBARA, DOLPHIN, ELEPHANT, FOX, PENGUINS, REDPANDA, TRAIN, balloon } from './lifeart';
import { HOMES } from './homeart';
import { plotBox } from './grow';
import { st } from './state';
import { wavingFlag } from './unlocks';
import { AR, FH, FS, FW, HB, WH, WW, dishes, hubs } from './world';
import { kindOf, placesFor, using, type ItemId, type Owned } from './game/shop';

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
onFlagLoad(() => { flown.clear(); inflated.clear(); });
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
const PETS: Partial<Record<ItemId, Grid[]>> = { cat: CAT, dog: DOG, fox: FOX, redpanda: REDPANDA, capybara: CAPYBARA, penguins: PENGUINS, elephant: ELEPHANT };
/** Flag colours for a balloon: black only where the flag has little else. */
function cloth(land: string): string[] {
  const all = flagColors(land, 4), light = all.filter(c => parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16) + parseInt(c.slice(5), 16) > 90);
  return (light.length > 2 ? light : all).slice(0, 3);
}
const inflated = new Map<string, Grid>();
/** A balloon in a land's flag colours, or in red, cream and gold. */
function balloonPic(land: string | null, t: number): HTMLCanvasElement {
  const f = ((t % 2) + 2) % 2, key = `${land}:${f}`;
  let g = inflated.get(key);
  if (!g) inflated.set(key, g = balloon(land ? cloth(land) : ['#d8433c', '#fbf6ea', '#ffc83a'], f));
  return gridPic(g);
}
/** Pictures side by side, standing on the same line. */
function row(...cvs: HTMLCanvasElement[]): HTMLCanvasElement {
  const h = Math.max(...cvs.map(v => v.height)), { cv, c } = canvas(cvs.reduce((a, v) => a + v.width, 0), h);
  let x = 0;
  for (const v of cvs) { c.drawImage(v, x, h - v.height); x += v.width; }
  return cv;
}
const FLAP = [0, 1, 2, 3, 2, 1], BLOW = [0, 1, 1, 2, 3, 2, 3, 2, 3, 0];
/** One moment of an item, for the shop. */
export function itemPic(item: ItemId, land: string | null, t: number): HTMLCanvasElement {
  if (item in BOATS) return boatPic(item, land, false, t);
  const pet = PETS[item];
  if (pet) return gridPic(pet[t % 12 < 6 ? t % 2 : 2 + (t >> 1) % 2]);
  if (kindOf(item) === 'home') return gridPic(HOMES[item as keyof typeof HOMES][t % 4]);
  if (item === 'balloon') return balloonPic(land, t);
  if (item === 'caravan') return row(gridPic(CAMELS[1][(t >> 1) % 2]), gridPic(CAMELS[0][((t >> 1) + 1) % 2]));
  if (item === 'train') return row(gridPic(TRAIN[1].side[t % 4]), gridPic(TRAIN[0].side[t % 4]));
  if (item === 'dolphins') return gridPic(DOLPHIN[t % 5]);
  return gridPic(item === 'turtles' ? TURTLE[t % 4] : item === 'cranes' ? CRANE[FLAP[t % 6]] : WHALE[BLOW[(t >> 1) % BLOW.length]]);
}

/* ---------- places ---------- */
interface Hub { id: string; x: number; y: number; bx?: number; by?: number }
/** A spot on the map, in map units, for the nth owned thing. */
interface Thing {
  n: number; item: ItemId; x: number; y: number; seed: number; place: string | null;
  /** Roaming things: heading, and what a pet is doing until when. */
  h: number; doing: 'walk' | 'sit' | 'nap'; until: number;
  /** The way a train or caravan goes. */
  way?: Way;
}
let things: Thing[] = [];
type Boat = { x: number; y: number; ox?: number; oy?: number; of?: Hub; p: number; h: number; v: number; w: number; bought?: ItemId; flag?: string | null; n?: number };
const fleet = boats as Boat[];
const land = (id: string) => (HB as Record<string, Hub>)[id];

/** The open water nearest a point whose depth lies between two bounds, clear of the spots taken. */
export function seaBy(x: number, y: number, d0: number, d1: number, taken: { x: number; y: number }[], apart: number): { x: number; y: number } | null {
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
  if (settleHome()) recompose();
  const owned = player().shop, best = placesFor('cat', currentState().cuisines)[0];
  // boats already sailing stay where they are
  const was = new Map(fleet.filter(b => b.bought).map(b => [b.n!, b]));
  for (let i = fleet.length - 1; i >= 0; i--) if (fleet[i].bought) fleet.splice(i, 1);
  const old = new Map(things.map(q => [q.n, q])), charted = placesFor('cat', currentState().cuisines);
  things = [];
  owned.forEach((o: Owned, n) => {
    if (!o.out || kindOf(o.item) === 'home') return;
    // an animal without a home sets out from a different land each day
    const boat = o.item in BOATS, from = o.place ?? (boat ? best : charted[Math.floor(hash(n + 1, new Date().getDate() + 7) * charted.length)]);
    const H = land(from), seed = hash(n, 947), stay = old.get(n);
    if (stay && stay.item === o.item && stay.place === o.place) { things.push(stay); return; }
    if (!H) return;
    if (boat) {
      const now = was.get(n);
      if (now && now.flag === o.place) { fleet.push(now); return; }
      const at = seaBy(H.x, H.y, 24, 60, fleet.filter(b => b.of || b.bought), 130);
      if (at) fleet.push({ ...at, ...(o.place ? { ox: at.x, oy: at.y, of: H } : {}), p: seed * 6.28, h: hash(n, 953) * 6.28, v: 7 + seed * 3, w: seed * 100, bought: o.item, flag: o.place, n });
      return;
    }
    if (o.item === 'train' || o.item === 'caravan') {
      const way = [H, ...charted.map(land), ...(hubs as Hub[])].reduce<Way | null>((w, L) => w ?? wayFrom(L, o.item === 'train' ? 30 * FS : 18 * FS, o.item === 'train'), null);
      if (way) things.push({ n, item: o.item, x: way.pts[0][0], y: way.pts[0][1], seed, place: null, h: 0, doing: 'walk', until: 0, way });
      return;
    }
    const kin = things.filter(q => q.item === o.item);
    const at = PETS[o.item] ? groundBy(H, things)
      : o.item === 'turtles' ? seaBy(H.x, H.y, 14, 34, [...things, ...fleet.filter(b => b.of || b.bought)], 130)
      : o.item === 'dolphins' ? seaBy(H.x, H.y, 26, 70, [...things, ...fleet.filter(b => b.of || b.bought)], 150)
      : o.item === 'whale' ? seaBy(H.x, H.y, 60, 160, things, 260) ?? seaBy(H.x, H.y, 26, 160, things, 180)
      : { x: H.x, y: H.y + kin.length * 40 * FS };
    if (at) things.push({ n, item: o.item, ...at, seed, place: o.place, h: seed * 6.28, doing: 'walk', until: 0 });
  });
}
/** Where the nth owned thing is now. */
export const whereIs = (n: number): { x: number; y: number } | undefined => player().shop[n] && kindOf(player().shop[n].item) === 'home' ? st.home ?? undefined : fleet.find(b => b.bought && b.n === n) ?? things.find(q => q.n === n);

/* ---------- roaming ---------- */
const isGround = (x: number, y: number) => [[0, 3], [-7, 0], [7, 0], [0, -5]].every(([i, j]) => ownerAtW(x + i * FS, y + j * FS) >= 0);
/** Ground for a pet to walk on: not behind a land's flag or its name. */
const isOpen = (x: number, y: number) => isGround(x, y) && !(hubs as { ax: number; ay: number }[]).some(H => Math.abs(x - H.ax - 6 * FS) < 24 * FS && Math.abs(y - H.ay) < 26 * FS);
const isSea = (d0: number, d1: number) => (x: number, y: number) => { const d = depthAtW(x, y); return x > 60 && y > 60 && x < WW - 60 && y < WH - 60 && d >= d0 && d <= d1; };
const isSky = (x: number, y: number) => x > 300 && y > 250 && x < WW - 300 && y < WH - 300;
/** One step along its heading, turning toward the open side when the way ahead is closed. */
function wander(q: Thing, speed: number, dt: number, open: (x: number, y: number) => boolean): void {
  const at = (h: number, d: number): [number, number] => [q.x + Math.cos(h) * d, q.y + Math.sin(h) * d * 0.6];
  const ahead = 14 * FS;
  if (!open(...at(q.h, ahead))) {
    for (let k = 1; k <= 12; k++) {
      const side = [1, -1].find(s => open(...at(q.h + s * k * 0.26, ahead)));
      if (side) { q.h += side * Math.min(k * 0.26, 2.4 * dt); break; }
    }
  }
  const [x, y] = at(q.h, speed * dt);
  if (open(x, y) || !open(q.x, q.y)) { q.x = x; q.y = y; } else q.h += 2.4 * dt;
}
/* ---------- ways: a train's and a caravan's path over land ---------- */
/** Points one art pixel apart, `[x, y, heading]`; `at` is how far the front has gone, `cut` how many old points were dropped.
 *  From the last point there is always a full circle that stays on open ground, so it never runs out of land. */
interface Way { pts: [number, number, number][]; at: number; cut: number; r: number; bend: number; /** The side of that circle. */ loop: number; rail: boolean; /** Where it is heading, and how many more stretches it tries to get there. */ goal: [number, number]; tries: number }
const AHEAD = 100, BEHIND = 190;
let wood: Uint8Array | null = null;
/** True where a tree or rock stands, in cells of 8 art pixels. */
function treeAt(x: number, y: number): boolean {
  const W = Math.ceil(FW / 8);
  if (!wood) {
    wood = new Uint8Array(W * Math.ceil(FH / 8));
    const { props, meta } = AR as unknown as { props: [number, number, string][]; meta: Record<string, number[] | undefined> };
    for (const [px, py, t] of props) {
      const m = meta[t];
      if (!m) continue;
      for (let j = Math.max(0, (py - m[3] * 0.8) >> 3); j <= (py + 5) >> 3; j++) for (let i = Math.max(0, (px - m[2] * 0.4) >> 3); i <= (px + m[2] * 0.4) >> 3; i++) wood[j * W + i] = 1;
    }
  }
  return wood[Math.floor(y / FS / 8) * W + Math.floor(x / FS / 8)] === 1;
}
const isClear = (x: number, y: number, rail: boolean): boolean => {
  const e = rail ? 11 : 9, hm = st.home as { x: number; y: number; hw: number; up: number } | null;
  return [[-e, 0], [e, 0], [0, -e], [0, e * 0.7]].every(([i, j]) => ownerAtW(x + i * FS, y + j * FS) >= 0) && isOpen(x, y) && !treeAt(x, y)
    && !(hm && Math.abs(x - hm.x) < (hm.hw + 16) * FS && y - hm.y > -(hm.up + 4) * FS && y - hm.y < 24 * FS);
};
type Point = [number, number, number];
function go([x, y, h]: Point, bend: number, r: number, n: number): Point[] {
  return Array.from({ length: n }, () => { h += (bend * FS) / r; x += Math.cos(h) * FS; y += Math.sin(h) * FS * 0.6; return [x, y, h] as Point; });
}
const clear = (way: Point[], rail: boolean): boolean => way.every(([x, y], i) => i % 4 > 0 || isClear(x, y, rail));
const circles = (p: Point, r: number, rail: boolean): number => [1, -1].find(b => clear(go(p, b, r, Math.ceil((6.4 * r) / FS)), rail)) ?? 0;
const underDish = (way: Point[]): boolean => (dishes as { x: number; y: number }[]).some(d => way.some(([x, y], i) => i % 5 === 0 && Math.abs(d.x - x) < 26 * FS && Math.abs(d.y - y + 8 * FS) < 22 * FS));
/** Up to five bends toward the goal, all on open ground, ending where a full circle fits; null when the search finds none. */
function plan(w: Way): Point[] | null {
  let left = 150;
  const next = (from: Point, bend: number, deep: number): Point[] | null => {
    const ways = [0, 0.5, -0.5, 1, -1].map(b => { const way = go(from, b, w.r, 22), [x, y, h] = way[21], to = Math.atan2((w.goal[1] - y) / 0.6, w.goal[0] - x); return { b, way, k: 1 - Math.cos(to - h) + Math.abs(b - bend) * 0.12 }; }).sort((p, q) => p.k - q.k);
    for (const { b, way } of ways) {
      if (--left < 0) return null;
      if (!clear(way, w.rail) || (left > 75 && underDish(way))) continue;
      const loop = circles(way[21], w.r, w.rail);
      if (loop) { w.loop = loop; w.bend = b; return way; }
      const rest = deep > 1 ? next(way[21], b, deep - 1) : null;
      if (rest) return [...way, ...rest];
    }
    return null;
  };
  return next(w.pts[w.pts.length - 1], w.bend, 5);
}
function extend(w: Way): void {
  while (w.cut + w.pts.length < w.at / FS + AHEAD) {
    const [x, y] = w.pts[w.pts.length - 1];
    // somewhere new to go, once it is there or has tried for a while
    if (--w.tries < 0 || Math.hypot(w.goal[0] - x, w.goal[1] - y) < 90 * FS) {
      w.tries = 40;
      for (let k = 0; k < 60; k++) {
        const a = Math.random() * 6.28, d = (200 + Math.random() * 500) * FS;
        w.goal = [x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6];
        if (isClear(w.goal[0], w.goal[1], w.rail)) break;
      }
    }
    const way = plan(w);
    if (!way) w.bend = w.loop;
    w.pts.push(...(way ?? go(w.pts[w.pts.length - 1], w.loop, w.r, 22)));
  }
  const old = Math.floor(w.at / FS) - BEHIND - w.cut;
  if (old > 60) { w.pts.splice(0, old); w.cut += old; }
}
/** A way that starts in a land, with some of it already behind; null where there is no room to turn. */
function wayFrom(H: Hub, r: number, rail: boolean): Way | null {
  const own = (hubs as Hub[]).indexOf(H);
  let poor = 0;
  for (let k = 0; k < 500; k++) {
    const a = Math.random() * 6.28, d = Math.random() * 420 * FS, p: Point = [H.x + Math.cos(a) * d, H.y + Math.sin(a) * d * 0.7, Math.random() * 6.28];
    if (ownerAtW(p[0], p[1]) !== own || !isClear(p[0], p[1], rail)) continue;
    const loop = circles(p, r, rail);
    if (!loop) continue;
    const w: Way = { pts: [p], at: BEHIND * FS, cut: 0, r, bend: 0, loop, rail, goal: [p[0], p[1]], tries: 0 };
    // a trial run: a valley it only goes round and round in will not do
    const trial = { ...w, pts: [...w.pts], at: w.at + 700 * FS };
    extend(trial);
    if (trial.pts.every(([x, y]) => Math.hypot(x - p[0], y - p[1]) < 170 * FS)) { if (++poor > 3) return null; continue; }
    extend(w);
    return w;
  }
  return null;
}

let last = 0;
/** Move everything that has no home. */
function roam(t: number): void {
  const dt = Math.min(0.1, t - last);
  last = t;
  if (RM || dt <= 0) return;
  for (const q of things) {
    if (q.way) {
      q.way.at += (q.item === 'train' ? 34 : 9) * dt;
      extend(q.way);
      [q.x, q.y] = q.way.pts[Math.floor(q.way.at / FS) - q.way.cut];
      continue;
    }
    if (q.place) continue;
    if (!PETS[q.item]) {
      q.h += Math.sin(t * 0.13 + q.seed * 9) * 0.1 * dt;
      wander(q, q.item === 'cranes' ? 14 : q.item === 'balloon' ? 9 : 5, dt, q.item === 'cranes' || q.item === 'balloon' ? isSky : q.item === 'whale' ? isSea(26, 255) : isSea(10, 80));
      continue;
    }
    if (t > q.until) {
      // a walk, then a sit or a nap, but never under a dish
      const free = isOpen(q.x, q.y) && !(dishes as { x: number; y: number }[]).some(o => Math.hypot(o.x - q.x, o.y - q.y) < 19 * FS), luck = Math.random();
      if (q.doing === 'walk' && free) { q.doing = luck < 0.3 ? 'nap' : 'sit'; q.until = t + 4 + luck * 6; }
      else { q.doing = 'walk'; q.h += (luck - 0.5) * 2.4; q.until = t + 6 + luck * 12; }
    }
    if (q.doing === 'walk') wander(q, 9, dt, isOpen(q.x, q.y) ? isOpen : isGround);
  }
}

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
  roam(t);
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
    if (q.item === 'dolphins' && seen(q.x, q.y, 140)) {
      // three leap one after another, then swim back under water the other way
      const round = 7, clock = RM ? 1.1 : t + q.seed * round, lap = Math.floor(clock / round), left = lap % 2 === 1, dir = left ? -1 : 1;
      for (let k = 0; k < 3; k++) {
        const u = clock - lap * round - k * 0.55 - 0.4, y0 = q.y + (k - 1) * 9 * FS, from = q.x + dir * (-30 - k * 7) * FS;
        for (const j of [0, 1]) {
          // two leaps each way
          const v = (u - j * 2.4) / 1.15;
          if (v > -0.12 && v < 1.2) {
            const x = from + dir * (j * 46 + Math.max(0, Math.min(1, v)) * 36) * FS;
            if (v >= 0 && v < 1) stamp(c, gridPic(DOLPHIN[Math.min(4, Math.floor(v * 5))], left), x - 14 * FS, y0 - 14 * FS - Math.sin(v * Math.PI) * 15 * FS);
            // rings and drops where it leaves and meets the water
            if (v < 0.3 || v > 0.85) { const w = v < 0.3 ? 5 + v * 20 : 5 + (v - 0.85) * 30; c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(snap(x - w * FS), snap(y0 + 2 * FS), 2 * w * FS, FS); c.fillRect(snap(x - (w - 3) * FS), snap(y0 - 2 * FS), 2 * FS, 2 * FS); c.fillRect(snap(x + (w - 4) * FS), snap(y0 - 3 * FS), 2 * FS, 2 * FS); }
          }
        }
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
    if (!q.place || !PETS[q.item] || !(dishes as { x: number; y: number }[]).some(o => Math.hypot(o.x - q.x, o.y - q.y) < 17 * FS)) continue;
    const H = land(q.place);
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
    const sit = 2 + (Math.floor(t * 1.5) % 4 === 0 ? 1 : 0), away = !q.place && !RM;
    const [dx, f, left] = away ? [0, q.doing === 'walk' ? step : q.doing === 'sit' ? sit : 4, Math.cos(q.h) < 0] : u < 5 ? [-5 + u * 2, step, false] : u < 12 ? [5, sit, false] : u < 17 ? [5 - (u - 12) * 2, step, true] : [-5, 4, true];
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

/** Hot air balloons drift round their land or wander off, their shadows far below. */
export function drawBalloons(c: Ctx, t: number, seen: Seen): void {
  for (const q of things) {
    if (q.item !== 'balloon' || !seen(q.x, q.y, 260)) continue;
    const a = (RM ? 0 : t * 0.05) + q.seed * 6.28, x = q.x + (q.place ? Math.cos(a) * 70 * FS : 0), y = q.y + (q.place ? Math.sin(a) * 34 * FS : 0) + (RM ? 0 : Math.round(Math.sin(t * 0.7 + q.seed * 9) * 2) * FS);
    const cv = balloonPic(q.place, RM ? 0 : Math.floor(t * 5));
    c.fillStyle = 'rgba(20,40,30,.18)';
    for (const [w, j] of [[10, -2], [14, -1], [14, 0], [10, 1]]) c.fillRect(snap(x - (w / 2) * FS), snap(y) + (38 + j) * FS, w * FS, FS);
    stamp(c, cv, x - (cv.width / 2) * FS, y - (cv.height / 2) * FS);
  }
}
/** How far each part of the train and each camel is behind the front, in art pixels. */
const CARS = [0, 30, 56], LINE = [0, 26, 52];
export function drawTravel(c: Ctx, t: number, seen: Seen): void {
  for (const q of things) {
    if (!q.way || !seen(q.x, q.y, 240)) continue;
    const w = q.way, front = Math.floor(w.at / FS) - w.cut, spot = (back: number) => w.pts[Math.max(0, Math.min(w.pts.length - 1, front - back))];
    if (w.rail) drawTrack(c, w, front);
    // the ones further up the screen are drawn first
    const line = (w.rail ? CARS : LINE).map((back, k) => ({ p: spot(back), k })).sort((a, b) => a.p[1] - b.p[1]);
    for (const { p: [x, y, h], k } of line) {
      const left = Math.cos(h) < 0, side = Math.abs(Math.cos(h)) > 0.55;
      const cv = w.rail ? gridPic(side ? TRAIN[k].side[RM ? 0 : Math.floor(w.at / FS / 3) % 4] : Math.sin(h) > 0 ? TRAIN[k].down : TRAIN[k].up, side && left) : gridPic(CAMELS[k][RM ? 0 : Math.floor(t * 4 + k) % 2], left);
      c.fillStyle = 'rgba(30,20,10,.24)';
      c.fillRect(snap(x - (cv.width / 2 - 2) * FS), snap(y + 2 * FS), (cv.width - 4) * FS, 3 * FS);
      stamp(c, cv, x - (cv.width / 2) * FS, y + (4 - cv.height) * FS);
    }
    if (!w.rail || RM) continue;
    // puffs stay where the funnel left them, rise and shrink
    for (let n = 0; n < 5; n++) {
      const gone = Math.floor(w.at / FS) % 14 + n * 14, [x, y, h] = spot(gone), size = [5, 5, 4, 3, 2][n], side = Math.abs(Math.cos(h)) > 0.55;
      const X = x + (side ? Math.sign(Math.cos(h)) * 9 : 0) * FS - (size / 2) * FS, Y = y - (24 + gone * 0.3) * FS;
      c.fillStyle = '#ffffff';
      c.fillRect(snap(X), snap(Y), size * FS, (size - 1) * FS);
      c.fillStyle = '#d4dce8';
      c.fillRect(snap(X) + FS, snap(Y) + (size - 1) * FS, (size - 1) * FS, FS);
    }
  }
}
/** Rails and sleepers under the train: they come in ahead of it and go out behind. */
function drawTrack(c: Ctx, w: Way, front: number): void {
  const a = Math.max(0, front - 130), b = Math.min(w.pts.length, front + 78), soft = 46;
  const each = (step: number, draw: (x: number, y: number, h: number) => void) => {
    for (let i = a; i < b; i++) {
      if ((i + w.cut) % step) continue;
      // fades in steps, so the pixels stay flat
      c.globalAlpha = Math.min(1, Math.ceil((Math.min(i - (front - 130), front + 78 - i) / soft) * 6) / 6);
      draw(...w.pts[i]);
    }
  };
  const off = (x: number, y: number, h: number, k: number) => [snap(x - Math.sin(h) * k * FS), snap(y + Math.cos(h) * k * 0.7 * FS)];
  each(5, (x, y, h) => { for (const [col, dy] of [['#4a2c1a', 1], ['#8a5a34', 0]] as const) { c.fillStyle = col; for (let k = -6; k <= 6; k++) { const [X, Y] = off(x, y, h, k); c.fillRect(X, Y + dy * FS, 2 * FS, FS); } } });
  each(1, (x, y, h) => { for (const k of [-4, 4]) { const [X, Y] = off(x, y, h, k); c.fillStyle = '#5a6478'; c.fillRect(X, Y, FS, FS); c.fillStyle = '#c8d0dc'; c.fillRect(X, Y - FS, FS, FS); } });
  c.globalAlpha = 1;
}

/* ---------- the player's home ---------- */
/** Finds the spot for the home that is in use: at the home pin, or in the best land, on dry ground clear of any flag. True when it changed. */
export function settleHome(): boolean {
  const was = JSON.stringify(st.home ?? null), item = using(player().shop, 'home') as keyof typeof HOMES | null, best = placesFor('cat', currentState().cuisines)[0];
  st.home = null;
  const prof = player().profile, shown = player().visiting?.chef?.homeLand, pin = shown ? land(shown) : prof?.homeX != null && prof.homeY != null ? { x: prof.homeX, y: prof.homeY } : land(best);
  if (item && pin) {
    const g = HOMES[item][0], hw = g.w / 2, up = g.h, on = (x: number, y: number) => ownerAtW(x, y) as number;
    // the land under the pin, or the nearest one for a pin just off the coast
    let own = -1;
    for (let r = 0; r < 60 && own < 0; r += 3) for (let k = 0; k < (r ? 24 : 1) && own < 0; k++) own = on(pin.x + Math.cos(k * 0.2618) * r * FS, pin.y + Math.sin(k * 0.2618) * r * FS);
    const all = (spots: number[][]) => (x: number, y: number) => spots.every(([i, j]) => { const o = on(x + i * FS, y + j * FS); return own < 0 ? o >= 0 : o === own; });
    // on a small island only the ground floor needs land: the roof may stand against the sea
    const roomy = all([[-hw, 0], [hw, 0], [0, 6], [-hw, -up / 2], [hw, -up / 2]]), base = all([[1 - hw, -1], [hw - 1, -1], [0, 1], [0, -8]]), narrow = all([[-hw * 0.7, -2], [hw * 0.7, -2], [0, 0]]), door = all([[-3, -2], [3, -2]]);
    const clear = (x: number, y: number, side: number) => !(hubs as Hub[]).some(H => { const bx = H.bx ?? H.x, by = H.by ?? H.y; return Math.abs(x - bx) < (hw + side) * FS && y - by > -34 * FS && y - by < (up + 26) * FS; });
    const around = (go: (x: number, y: number, r: number) => boolean) => {
      for (let r = 0; r < 260; r += 5) for (let k = 0; k < (r ? 24 : 1); k++) if (go(pin.x + Math.cos(k * 0.2618) * r * FS, pin.y + Math.sin(k * 0.2618) * r * FS, r)) return;
    };
    const settle = (x: number, y: number) => { st.home = { x: snap(x), y: snap(y), hw: Math.ceil(hw), up, item }; };
    for (const ok of [roomy, base]) if (!st.home) around((x, y) => { if (!ok(x, y) || !clear(x, y, 34)) return false; settle(x, y); return true; });
    if (!st.home) { // no room beside the flag: the spot that hides least of the home, hanging over the shore as little as it can
      let least = Infinity;
      around((x, y, r) => {
        const over = base(x, y) ? 0 : narrow(x, y) ? 0.1 : door(x, y) ? 0.25 : 1;
        if (over === 1) return false;
        let hid = 0;
        for (const H of hubs as Hub[]) {
          const w = Math.min(x / FS + hw, (H.bx ?? H.x) / FS + 18) - Math.max(x / FS - hw, (H.bx ?? H.x) / FS - 18), h = Math.min(y, (H.by ?? H.y) + 26 * FS) / FS - Math.max(y / FS - up, (H.by ?? H.y) / FS - 34);
          if (w > 0 && h > 0) hid += w * h / (g.w * up);
        }
        const score = hid + over + r / 2000;
        if (score < least) { least = score; settle(x, y); }
        return false;
      });
    }
  }
  return JSON.stringify(st.home) !== was;
}
/** The home, with smoke from its fire. */
export function drawHome(c: Ctx, t: number, seen: Seen): void {
  const hm = st.home as { x: number; y: number; hw: number; up: number; item: keyof typeof HOMES } | null;
  if (!hm || !seen(hm.x, hm.y, 160)) return;
  const cv = gridPic(HOMES[hm.item][RM ? 0 : Math.floor(t * 3) % 4]);
  c.fillStyle = 'rgba(30,20,10,.22)';
  c.fillRect(hm.x - (hm.hw - 2) * FS, hm.y - 3 * FS, (cv.width - 3) * FS, 4 * FS);
  stamp(c, cv, hm.x - (cv.width / 2) * FS, hm.y - cv.height * FS);
}
