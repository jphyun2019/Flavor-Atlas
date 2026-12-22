// Coming back to the map after a cook was saved: the iris opens over the dish's land, the dish
// drops in (or hops, if it was there already), and what it changed shows on the map: colour
// spreading over a new cuisine, a landmark gaining its star.
import type { Party } from './game/party';
import { stageOf } from './houses';
import { openCover } from './cover';
import { DB as DB_, FS as FS_, HB as HB_ } from './world';
import { LF, cloudsFor, regionGlow } from './land';
import { P2, V, clampS, clampTo } from './view';
import { dropIn, holdBack, hopDish, hopHub, lift, mapDust, mapSparks, veil, type Hub, type MapDishObj } from './mapfx';
import { RM } from './rm';

const DB = DB_ as Record<string, MapDishObj>, HB = HB_ as Record<string, Hub>, FS = FS_ as number;
/** What to play on the map after the reload. */
export interface Arrival { dish: string; fresh: boolean; newCuisine: string | null; stars: string[] }
const KEY = 'fa.arrive';
/** What the map shows for a cook or an approval. */
export const arrivalOf = (dish: string, p: Party): Arrival =>
  ({ dish, fresh: p.firstCook, newCuisine: p.newCuisine, stars: p.gains.flatMap(g => g.kind === 'cuisine' && g.stars > g.was ? [g.id] : []) });
export function sendArrival(a: Arrival): void { sessionStorage.setItem(KEY, JSON.stringify(a)); }
function takeArrival(): Arrival | null {
  try {
    const s = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return s ? (JSON.parse(s) as Arrival) : null;
  } catch { return null; }
}

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, RM ? 0 : ms));

/** Before the map shows: a building that is about to gain a star still stands at its old size. */
export function growBack(): void {
  try {
    const a = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Arrival | null;
    for (const id of a?.stars ?? []) if (HB[id]) HB[id].stage = stageOf(HB[id].cs.stars - 1);
  } catch { /* no arrival to play */ }
}

/** Called once, when the map is painted. */
export async function arrive(): Promise<void> {
  const a = takeArrival(), o = a ? DB[a.dish] : undefined;
  if (!a || !o) { for (const id of a?.stars ?? []) if (HB[id]) HB[id].stage = stageOf(HB[id].cs.stars); await openCover(); return; }
  // look at the dish, close enough to watch it land
  Object.assign(V, clampTo({ cx: o.x, cy: o.y - 10, S: clampS(Math.max(V.S, 2)) }));
  const H = o.H, isNew = a.newCuisine === H.id;
  if (a.fresh) holdBack(o);
  if (isNew) {
    const g = regionGlow(H);
    if (g) veil(g, LF.cv, FS, o.x, o.y, cloudsFor(H));
  }
  const [x, y] = P2(o.x, o.y) as [number, number];
  const opened = openCover(x, y);
  await sleep(480);
  if (a.fresh) {
    await dropIn(o);
    const foot = o.y + o.w * 0.4;
    mapDust(o.x, foot, FS, 10);
    mapSparks(o.x, o.y, FS, 12);
  } else {
    hopDish(o);
    mapSparks(o.x, o.y, FS, 8);
  }
  if (isNew) lift();
  await sleep(isNew ? 900 : 350);
  for (const id of a.stars) {
    const h = HB[id];
    if (!h) continue;
    h.stage = stageOf(h.cs.stars);
    hopHub(h);
    const bx = h.bx ?? h.x, by = (h.by ?? h.y) - 26 / V.S;
    mapSparks(bx, by, FS, 8, true);
    mapSparks(bx, by, FS, 10);
  }
  await opened;
}
