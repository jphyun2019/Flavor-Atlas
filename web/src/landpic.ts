// A picture of a stretch of the painted map for the share cards: full colour whatever is charted, in the season it
// is, with the flowers, animals and building a land has at a given star count and, if asked, the dishes on it.
import { canvas, type Ctx } from './pix';
import { BLM as BLM_, DEP as DEP_, OWNI as OWNI_, idmap as idmap_ } from './land';
import { AR as AR_, FH as FH_, FS as FS_, FW as FW_, HB as HB_, hubs as hubs_ } from './world';
import { drawLife, growPixel, plotBox, type Land } from './grow';
import { stageOf } from './houses';
import { FLAG_AY, flagPole } from './flagpole';
import { seasonPainter, treeArt, treeNow, winterBloom } from './seasons';
import { st } from './state';

interface Hub extends Land { tb?: number[]; dishes: { x: number; y: number; w: number; n: number; d: { id: string; name: string; native: string | null }; spr: HTMLCanvasElement }[] }
const HB = HB_ as Record<string, Hub>, hubs = hubs_ as unknown as Hub[], FS = FS_ as number, FW = FW_ as number, FH = FH_ as number;
const AR = AR_ as unknown as { props: [number, number, string, number][]; meta: Record<string, number[]> };
const BLM = BLM_ as Uint8Array, DEP = DEP_ as Uint8Array, OWNI = OWNI_ as Uint8Array, idmap = idmap_ as number[];

export const hubOf = (land: string): Hub => HB[land];
export interface LandPic { land: string; /** Size in card pixels, and card pixels for each map pixel. */ w: number; h: number; k: number; stars: number; /** Card pixels at the top that lettering covers; the land is centred below them. */ head?: number;
  /** Stand its dishes, building and flag on it; `add` is one that is not on the map yet. */ full?: { add?: HTMLCanvasElement } }

/** The zoom (3, 2 or 1) at which a whole land fits a picture; the largest lands are cut at the edges. */
export function zoomFor(land: string, w: number, h: number): number {
  const b = HB[land].tb;
  if (!b) return 2;
  const bw = (b[2] - b[0]) / FS + 24, bh = (b[3] - b[1]) / FS + 40;
  return [3, 2].find(k => bw * k <= w && bh * k <= h) ?? 1;
}

export function landPic(o: LandPic): HTMLCanvasElement {
  const H = HB[o.land], w = Math.ceil(o.w / o.k), h = Math.ceil(o.h / o.k), b = H.tb;
  // a small land is shown whole, around its middle; a larger one around its dishes, or by its heart if they lie too far apart
  const deep = h - (o.head ?? 0) / o.k, whole = b && (b[2] - b[0]) / FS <= w && (b[3] - b[1]) / FS <= deep;
  const on = o.full ? [...H.dishes.map(q => [q.x / FS, q.y / FS]), ...(H.bx !== undefined ? [[H.bx / FS, H.by! / FS - 12]] : [])] : [];
  const mid = (i: 0 | 1, room: number) => { const v = on.map(q => q[i]), lo = Math.min(...v), hi = Math.max(...v); return v.length && hi - lo <= room ? (lo + hi) / 2 : (i ? H.y : H.x) / FS; };
  const mx = whole ? (b[0] + b[2]) / 2 / FS : mid(0, w - 20), my = whole ? (b[1] + b[3]) / 2 / FS : mid(1, deep - 16);
  const x0 = Math.min(FW - w, Math.max(0, Math.round(mx - w / 2))), y0 = Math.min(FH - h, Math.max(0, Math.round(my - (h + (o.head ?? 0) / o.k) / 2)));
  const { cv, c } = canvas(w, h), im = c.createImageData(w, h), d = im.data, base = (st.BASE as ImageData).data, paint = seasonPainter(FW);
  const me = idmap.indexOf((hubs as Hub[]).indexOf(H)) + 1, px: [number, number, number] = [0, 0, 0];
  const starsAt = (own: number) => { const q = hubs[idmap[own - 1]]; return own === me ? o.stars : q?.disc ? q.cs.stars : 0; };
  const edge = (k: number) => [1, -1, FW, -FW].some(s => OWNI[k + s] !== me) ? 1 : [2, -2, 2 * FW, -2 * FW].some(s => OWNI[k + s] !== me) ? 2 : 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const X = x0 + i, Y = y0 + j, k = Y * FW + X, p = (j * w + i) * 4, own = OWNI[k];
    px[0] = base[k * 4]; px[1] = base[k * 4 + 1]; px[2] = base[k * 4 + 2];
    const snow = paint && (own || DEP[k] < 13 || DEP[k] === 255) ? paint(px, X, Y, own > 0, DEP[k]) : false;
    d[p] = px[0]; d[p + 1] = px[1]; d[p + 2] = px[2]; d[p + 3] = 255;
    const n = own ? starsAt(own) : 0;
    if (n) { const col = BLM[k] & 15; growPixel(d, p, BLM[k] >> 4, snow && col < 8 ? winterBloom(col) : col, n, n >= 5 && own === me ? edge(k) : 0); }
  }
  // trees, back to front, leaving room for what stands on the land
  const full = o.full, box = plotBox({ ...H, stage: stageOf(o.stars) });
  const near = (x: number, y: number, tw: number, th: number) => !!full && (H.dishes.some(q => Math.abs(q.x / FS - x) < tw / 2 + 14 && y - q.y / FS > -12 && y - q.y / FS < th + 10)
    || (H.bx !== undefined && Math.abs(H.bx / FS - x) < tw * 0.45 + 12 && y - H.by! / FS > -24 && y - H.by! / FS < th + 4));
  for (const [x, y, t] of AR.props) {
    const m = AR.meta[t];
    if (!m || x < x0 - 60 || x > x0 + w + 60 || y < y0 - 60 || y > y0 + h + 80) continue;
    const [, , tw, th, foot] = m;
    if (near(x, y, tw, th)) continue;
    stamp(d, w, h, treeArt(treeNow(t, x, y)).d, Math.round(x - tw / 2) - x0, Math.round(y - foot) - y0, tw, th, Math.round(x) - x0, Math.round(y) + 1 - y0);
  }
  c.putImageData(im, 0, 0);
  const out = canvas(o.w, o.h), q = out.c;
  q.drawImage(cv, 0, 0, w * o.k, h * o.k);
  if (full) {
    q.save();
    q.scale(o.k, o.k);
    q.translate(-x0, -y0);
    stand(q, H, o.stars, box.up, full.add);
    q.restore();
  }
  return out.cv;
}

/** One tree on the ground, blended the way composeSteps in land.ts does it. */
function stamp(d: Uint8ClampedArray, w: number, h: number, a: Uint8ClampedArray, x0: number, y0: number, tw: number, th: number, gx: number, gy: number): void {
  const at = (Math.min(h - 1, Math.max(0, gy)) * w + Math.min(w - 1, Math.max(0, gx))) * 4, G = [d[at], d[at + 1], d[at + 2]];
  for (let v = 0; v < th; v++) for (let u = 0; u < tw; u++) {
    const X = x0 + u, Y = y0 + v, q = (v * tw + u) * 4, al = a[q + 3];
    if (!al || X < 0 || Y < 0 || X >= w || Y >= h) continue;
    const p = (Y * w + X) * 4;
    for (let k = 0; k < 3; k++) {
      d[p + k] = al === 128 ? d[p + k] * (k < 2 ? 0.72 : 0.76) : al === 100 ? d[p + k] * (k < 2 ? 0.86 : 0.88) : al === 40 ? G[k] * (k === 1 ? 0.74 : 0.72)
        : al === 50 ? Math.min(255, G[k] * (k < 2 ? 1.12 : 1.06) + (k < 2 ? 10 : 6)) : a[q + k] + (G[k] - a[q + k]) * 0.08;
    }
  }
}

/** The animals, building, flag and dishes of a land, in map pixels. */
function stand(c: Ctx, H: Hub, stars: number, up: number, add?: HTMLCanvasElement): void {
  c.save();
  c.scale(1 / FS, 1 / FS);
  drawLife(c, [{ ...H, disc: true, cs: { stars }, stage: stageOf(stars) }], FS, 0, () => true, () => 1);
  c.restore();
  if (H.bx !== undefined) c.drawImage(flagPole(H.id, true, 0, stars >= 4), Math.round(H.bx / FS) - 1, Math.round(H.by! / FS) - (up ? up - 2 : 0) - FLAG_AY);
  const all = H.dishes.map(o => ({ x: o.x / FS, y: o.y / FS, spr: o.spr }));
  if (add) all.push({ x: H.x / FS, y: H.y / FS, spr: add });
  for (const o of all.sort((a, b) => a.y - b.y)) {
    const x = Math.round(o.x) - 12, y = Math.round(o.y) - 12;
    c.fillStyle = 'rgba(40,25,10,.25)';
    c.fillRect(x + 4, y + 21, 16, 2);
    c.drawImage(o.spr, x, y);
  }
}
