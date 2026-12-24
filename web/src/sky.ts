// What the star total gives the whole map (game/mapstars.ts): lighthouses on the coasts, and day and night by the
// player's own clock with lit windows, lanterns on the boats and fireflies. Lights are flat steps, never blurred.
import { RM, hash } from './core';
import { gridPic } from './fleet';
import { houseOf, type Land } from './grow';
import { HOMES } from './homeart';
import { DEP, OWNI, boats, ownerAtW, recompose } from './land';
import { canvas, inDisc, type Ctx } from './pix';
import { mailBoats } from './mailboats';
import { currentState } from './player';
import { Art, CLOTH, RED, ink, over, type Grid } from './shopart';
import { st } from './state';
import { FH, FS, FW, dishes, hubs } from './world';
import { lightAt, type Light } from './game/daylight';
import { onMap, starsEver, type MapReward } from './game/mapstars';

/* ---------- what is on ---------- */
/** The rewards with an off switch on the profile, kept on this device. */
export type Switch = Extract<MapReward, 'night' | 'weather' | 'seasons'>;
export const SWITCHES: readonly MapReward[] = ['night', 'weather', 'seasons'] satisfies Switch[];
const off = new Set<MapReward>();
try { for (const r of SWITCHES) if (localStorage.getItem(`fa.${r}`) === 'off') off.add(r); } catch { /* no storage: all on */ }
export const isOn = (r: MapReward): boolean => !off.has(r);
export function turn(r: MapReward, on: boolean): void {
  if (on) off.delete(r); else off.add(r);
  try { if (on) localStorage.removeItem(`fa.${r}`); else localStorage.setItem(`fa.${r}`, 'off'); } catch { /* only for this visit */ }
  read = -1;
  if (r === 'seasons') { settleSeason(); recompose(); }
}
let counted: unknown = null, total = 0;
/** Reached and switched on. */
export function shows(r: MapReward): boolean {
  const s = currentState();
  if (counted !== s.cuisines) { counted = s.cuisines; total = starsEver(s); }
  return onMap(r, total) && !off.has(r);
}

/** `?debug&month=10` holds the month, from 1 to 12. */
const query = new URLSearchParams(location.search), kept = query.has('debug') && query.has('month') ? Number(query.get('month')) - 1 : null;
/** The month on the map, from 0. */
export const monthNow = (): number => kept ?? new Date().getMonth();
/** Tells the map which month to paint, before it is put together. */
export function settleSeason(): void { st.season = shows('seasons') ? monthNow() : null; }

/* ---------- the clock ---------- */
/** `?debug&hour=22` holds the clock, for screenshots. */
const params = new URLSearchParams(location.search), held = params.has('debug') && params.has('hour') ? Number(params.get('hour')) : null;
let light: Light = { tint: [255, 255, 255], lamps: 0 }, read = -1;
/** The light now; looks at the clock every few seconds. */
export function sky(): Light {
  const now = Math.floor(performance.now() / 4000);
  if (now !== read) {
    read = now;
    const d = new Date();
    light = lightAt(shows('night') ? held ?? d.getHours() + d.getMinutes() / 60 : 12);
  }
  return light;
}

/* ---------- lighthouses ---------- */
/** A white tower with red bands, a gallery and a lamp room. */
function tower(): Grid {
  const g = new Art(15, 30), t = new Art(15, 30), glass = '#ffe8a0';
  for (let y = 11; y < 27; y++) {
    const h = y < 17 ? 2 : y < 23 ? 3 : 4, red = Math.floor((y - 11) / 4) % 2 === 1, c = red ? RED : CLOTH;
    t.p(7 - h, y, c.b, h * 2 + 1).p(7 - h, y, c.a, 2).p(7 + h - 1, y, c.c, 2);
  }
  t.p(2, 27, '#aca69c', 11, 2).p(2, 27, '#d8d4cc', 4).p(10, 27, '#80796f', 3, 2);
  t.p(4, 9, '#5a6478', 7, 2).p(4, 9, '#98a4b8', 3);
  t.p(5, 5, glass, 5, 4).p(5, 5, '#fff8e0', 2, 2).p(7, 5, '#5a6478', 1, 4);
  t.p(5, 3, RED.b, 5, 2).p(5, 3, RED.a, 2).p(6, 2, RED.b, 3).p(7, 1, RED.b);
  over(g, t.line(ink));
  g.p(6, 24, '#5f3c22', 3, 3).p(6, 24, '#8a5a34', 1, 3).p(7, 19, '#3a2418', 1, 2);
  return g;
}
const TOWER = tower(), LAMP = 22;
export const lighthousePic = (): HTMLCanvasElement => gridPic(TOWER);
interface Lamp { x: number; y: number; seed: number }
let lamps: Lamp[] = [];
/** Finds a cape for every charted land by the sea, then more round the world. Called once the dishes have settled. */
export function settleLighthouses(): void {
  lamps = [];
  st.lamps = lamps;
  if (!shows('lighthouses')) return;
  const sea = (i: number, j: number, deep: number) => i >= 0 && j >= 0 && i < FW && j < FH && !OWNI[j * FW + i] && DEP[j * FW + i] >= deep;
  const dry = (i: number, j: number) => i >= 0 && j >= 0 && i < FW && j < FH && OWNI[j * FW + i] > 0;
  const spots: { i: number; j: number; own: number; score: number }[] = [];
  for (let j = Math.floor(FH * 0.1); j < FH * 0.94; j += 4) for (let i = 20; i < FW - 20; i += 4) {
    if (!dry(i, j) || !dry(i - 6, j) || !dry(i + 6, j) || !dry(i, j - 6) || !dry(i, j + 3)) continue;
    let near = 0, far = 0;
    for (let k = 0; k < 12; k++) {
      const a = k * 0.5236, c = Math.cos(a), s = Math.sin(a);
      if (sea(Math.round(i + c * 16), Math.round(j + s * 16), 1)) near++;
      if (sea(Math.round(i + c * 44), Math.round(j + s * 44), 18)) far++;
    }
    if (near < 3 || far < 3) continue;
    spots.push({ i, j, own: ownerAtW(i * FS, j * FS), score: near + far * 1.5 + hash(i, j) * 2 });
  }
  spots.sort((a, b) => b.score - a.score);
  const free = (i: number, j: number, apart: number) => lamps.every(q => Math.hypot(q.x / FS - i, q.y / FS - j) > apart)
    && (dishes as { x: number; y: number }[]).every(o => Math.abs(o.x / FS - i) > 26 || Math.abs(o.y / FS - j + 14) > 30)
    && (hubs as Land[]).every(H => { const x = (H.bx ?? H.x) / FS, y = (H.by ?? H.y) / FS; return i < x - 30 || i > x + 54 || j < y - 60 || j > y + 56; })
    && (!st.home || Math.abs(st.home.x / FS - i) > st.home.hw + 14 || Math.abs(st.home.y / FS - j) > 40);
  const add = (own: number | null, apart: number, most: number) => {
    for (const s of spots) {
      if (most <= 0) return;
      if ((own !== null && s.own !== own) || !free(s.i, s.j, apart)) continue;
      lamps.push({ x: s.i * FS, y: s.j * FS, seed: hash(s.i, s.j) });
      most--;
    }
  };
  (hubs as Land[]).forEach((H, n) => { if (H.disc) add(n, 110, 1); });
  add(null, 300, 30);
  lamps.sort((a, b) => a.y - b.y);
}

/* ---------- drawing, in map units ---------- */
type Seen = (x: number, y: number, m?: number) => boolean;
const snap = (v: number) => Math.round(v / FS) * FS;
const stamp = (c: Ctx, cv: HTMLCanvasElement, x: number, y: number) => c.drawImage(cv, snap(x), snap(y), cv.width * FS, cv.height * FS);
export function drawLighthouses(c: Ctx, seen: Seen): void {
  const cv = lighthousePic();
  for (const q of lamps) {
    if (!seen(q.x, q.y, 90)) continue;
    c.fillStyle = 'rgba(30,20,10,.24)';
    c.fillRect(snap(q.x - 5 * FS), snap(q.y - FS), 14 * FS, 3 * FS);
    stamp(c, cv, q.x - 7 * FS, q.y - 29 * FS);
  }
}
/** Everything drawn so far takes the colour of the hour. */
export function drawDusk(c: Ctx, x0: number, y0: number, x1: number, y1: number): void {
  const { tint } = sky();
  if (tint.every(v => v === 255)) return;
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = `rgb(${tint.join()})`;
  c.fillRect(x0 - 10, y0 - 10, x1 - x0 + 20, y1 - y0 + 20);
  c.globalCompositeOperation = 'source-over';
}
const glows = new Map<number, HTMLCanvasElement>();
/** A pool of lamplight in three flat steps. */
function glow(r: number): HTMLCanvasElement {
  let cv = glows.get(r);
  if (cv) return cv;
  const h = Math.round(r * 0.8), made = canvas(r * 2, h * 2);
  for (const [k, col] of [[1, 'rgb(34,20,6)'], [0.7, 'rgb(72,44,14)'], [0.4, 'rgb(122,78,28)']] as const) {
    made.c.fillStyle = col;
    for (let y = -h; y < h; y++) for (let x = -r; x < r; x++) if (inDisc(r * k, x, Math.floor((y + 0.5) * (r / h)))) made.c.fillRect(x + r, y + h, 1, 1);
  }
  glows.set(r, cv = made.cv);
  return cv;
}
const TURNS = 48, REACH = 74, beams = new Map<number, HTMLCanvasElement>();
/** The beam of a lighthouse in one of its directions, one each way, wider and fainter further out. */
function beam(n: number): HTMLCanvasElement {
  let cv = beams.get(n);
  if (cv) return cv;
  const h = Math.round(REACH * 0.62), made = canvas(REACH * 2, h * 2), a = (n / TURNS) * Math.PI;
  for (let y = -h; y < h; y++) for (let x = -REACH; x < REACH; x++) {
    const Y = (y + 0.5) / 0.62, X = x + 0.5, d = Math.hypot(X, Y), side = Math.abs(X * Math.sin(a) - Y * Math.cos(a));
    if (d > REACH || d < 3 || side > 1.5 + d * 0.13) continue;
    made.c.fillStyle = d < 28 ? 'rgb(120,104,62)' : d < 52 ? 'rgb(76,66,40)' : 'rgb(38,33,20)';
    made.c.fillRect(x + REACH, y + h, 1, 1);
  }
  beams.set(n, cv = made.cv);
  return cv;
}
const PANES = new Set(['255,215,106', '255,246,200', '255,232,160', '255,248,224']), panes = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** Only the window panes of a building. */
function panesOf(cv: HTMLCanvasElement): HTMLCanvasElement {
  let p = panes.get(cv);
  if (p) return p;
  const made = canvas(cv.width, cv.height), d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height);
  for (let i = 0; i < d.data.length; i += 4) if (!PANES.has(`${d.data[i]},${d.data[i + 1]},${d.data[i + 2]}`)) d.data[i + 3] = 0;
  made.c.putImageData(d, 0, 0);
  panes.set(cv, p = made.cv);
  return p;
}
/** Windows, lanterns, beams and fireflies, over the darkened map. */
export function drawLights(c: Ctx, t: number, seen: Seen, scale: number, flies: { x: number; y: number; p: number }[]): void {
  const up = sky().lamps;
  if (up <= 0) return;
  const shine = (r: number, x: number, y: number) => { const g = glow(r); stamp(c, g, x - r * FS, y - (g.height / 2) * FS); };
  const houses = (hubs as Land[]).flatMap(H => { const h = houseOf(H); return h && seen(H.bx!, H.by!, 90) ? [{ H, h, x: Math.round(H.bx! / FS), y: Math.round(H.by! / FS) + 3 }] : []; });
  const hm = st.home as { x: number; y: number; item: keyof typeof HOMES } | null, home = hm && seen(hm.x, hm.y, 160) ? gridPic(HOMES[hm.item][RM ? 0 : Math.floor(t * 3) % 4]) : null;
  c.globalAlpha = up;
  c.globalCompositeOperation = 'lighter';
  for (const { h, x, y } of houses) shine(h.h > 20 ? 24 : 18, x * FS, (y - h.h * 0.35) * FS);
  if (home) shine(26, hm!.x, hm!.y - 7 * FS);
  if (scale * FS > 0.5) for (const b of [...(boats as { x: number; y: number }[]), ...mailBoats()]) if (seen(b.x, b.y, 60)) shine(9, b.x, b.y + FS);
  for (const q of lamps) {
    if (!seen(q.x, q.y, REACH * FS + 60)) continue;
    const y = q.y - LAMP * FS;
    if (!RM) { const b = beam(Math.floor((t * 0.12 + q.seed) * TURNS) % TURNS); stamp(c, b, q.x - REACH * FS, y - (b.height / 2) * FS); }
    shine(12, q.x + FS / 2, y);
  }
  c.globalCompositeOperation = 'source-over';
  for (const { h, x, y } of houses) c.drawImage(panesOf(h.cv), Math.round(x - h.w / 2) * FS, (y - h.h) * FS, h.w * FS, h.h * FS);
  if (home) stamp(c, panesOf(home), hm!.x - (home.width / 2) * FS, hm!.y - home.height * FS);
  c.fillStyle = '#fff3b8';
  for (const q of lamps) if (seen(q.x, q.y, 90)) c.drawImage(panesOf(lighthousePic()), snap(q.x - 7 * FS), snap(q.y - 29 * FS), TOWER.w * FS, TOWER.h * FS);
  if (scale * FS > 0.5) for (const b of [...(boats as { x: number; y: number }[]), ...mailBoats()]) if (seen(b.x, b.y, 60)) c.fillRect(snap(b.x) - FS, snap(b.y), 2 * FS, 2 * FS);
  for (const f of flies) {
    const on = Math.sin(t * 1.7 + f.p * 3);
    if (on < 0 && !RM) continue;
    if (on > 0.4) { c.fillStyle = 'rgba(214,240,110,.4)'; c.fillRect(f.x - FS, f.y, 3 * FS, FS); c.fillRect(f.x, f.y - FS, FS, 3 * FS); }
    c.fillStyle = '#f4ffa0';
    c.fillRect(f.x, f.y, FS, FS);
  }
  c.globalAlpha = 1;
}
