// The map icon of a cuisine: its flag flying from a wooden pole, with its name and a row of five
// star slots below. Pixel art at one art pixel per canvas pixel, shown at 2x like every sprite.
import { FLAGS, flagImg, onFlagLoad } from './flags';
import { canvas, put, sprite, type Pal } from './pix';
import { currentState } from './player';
import { unlocked } from './game/unlocks';

const CLOTH_W = 24, CLOTH_H = 16;
/** Size of a flag on its pole; the foot of the pole is at (FLAG_AX, FLAG_AY). */
export const FLAG_W = 30, FLAG_H = 31, FLAG_AX = 2, FLAG_AY = 30;
/** How many frames the cloth takes to ripple once. */
export const WAVES = 8;

const LINE = '#2e1a0e';
const POLE: Pal = { k: LINE, l: '#d9a866', d: '#8a5a34', y: '#ffd23a', o: '#c98a1a' };
const GILT: Pal = { k: '#4a2a08', l: '#ffe070', d: '#d08c1c', y: '#fff4b0', o: '#f2b632' };
const STONE: Pal = { k: '#2b2826', l: '#8a8580', d: '#5c5753', y: '#a8a39c', o: '#6a6560' };

/** The cuisine's flags on one cloth: one whole, two or three side by side, or four in quarters. */
function cloth(id: string, charted: boolean): HTMLCanvasElement {
  const { cv, c } = canvas(CLOTH_W, CLOTH_H), codes = FLAGS[id] ?? [], n = codes.length;
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  if (!charted) c.filter = 'grayscale(1) brightness(.8)';
  put(c, 0, 0, '#c9c0b0', CLOTH_W, CLOTH_H);
  codes.forEach((code, i) => {
    const im = flagImg(code);
    if (!im) return;
    const s = im.width;
    if (n === 1) c.drawImage(im, 0, s * 0.08, s, s * 0.84, 0, 0, CLOTH_W, CLOTH_H);
    else if (n === 4) c.drawImage(im, (i % 2) * (CLOTH_W / 2), (i >> 1) * (CLOTH_H / 2), CLOTH_W / 2, CLOTH_H / 2);
    else {
      const x0 = Math.round((i * CLOTH_W) / n), x1 = Math.round(((i + 1) * CLOTH_W) / n);
      c.drawImage(im, s / 2 - s / 2 / n, 0, s / n, s, x0, 0, x1 - x0, CLOTH_H);
    }
  });
  return cv;
}

/** The cuisine's flag as plain cloth, 24 x 16. */
export const flagCloth = (id: string): HTMLCanvasElement => cloth(id, true);

const flags = new Map<string, HTMLCanvasElement>();
onFlagLoad(() => flags.clear());

/** A cuisine's flag on its pole. Grey until its first dish; gilded from its fourth star. `frame` steps through the ripple. */
export function flagPole(id: string, charted: boolean, frame = 0, gold = charted && unlocked('flag', currentState().cuisines[id]?.stars ?? 0)): HTMLCanvasElement {
  const f = ((frame % WAVES) + WAVES) % WAVES, key = `${id}:${charted}:${gold}:${f}`, hit = flags.get(key);
  if (hit) return hit;
  const { cv, c } = canvas(FLAG_W, FLAG_H), wood = gold ? GILT : charted ? POLE : STONE, line = wood.k;
  sprite(c, ['.kk.', 'kyok', ...Array<string>(28).fill('kldk'), '.kk.'], wood, 0, 0);
  const art = cloth(id, charted);
  if (gold) {
    // a gold hem, two pixels deep at the fly
    const g = art.getContext('2d')!;
    put(g, 0, 0, '#ffe070', CLOTH_W, 1);
    put(g, 0, CLOTH_H - 1, '#e0a02c', CLOTH_W, 1);
    for (let y = 0; y < CLOTH_H; y++) put(g, CLOTH_W - 2, y, y % 2 ? '#d08c1c' : '#ffe070', 2, 1);
  }
  // each column of the cloth hangs 0 to 2 px lower as the ripple runs away from the pole
  const dip = (i: number) => i < 2 ? 0 : Math.round((1 - Math.cos(((i - 2) / 12 - f / WAVES) * Math.PI * 2)) * Math.min(1, i / 8));
  for (let i = 0; i < CLOTH_W; i++) {
    const x = 4 + i, y = 3 + dip(i);
    put(c, x, y - 1, line, 1, CLOTH_H + 2);
    c.drawImage(art, i, 0, 1, CLOTH_H, x, y, 1, CLOTH_H);
    // light on folds that face the upper left, shade on those that turn away
    if (i > 0 && dip(i) < dip(i - 1)) put(c, x, y, 'rgba(255,255,255,.28)', 1, CLOTH_H);
    else if (dip(i) === 2) put(c, x, y, 'rgba(24,12,36,.2)', 1, CLOTH_H);
  }
  put(c, 4 + CLOTH_W, 3 + dip(CLOTH_W - 1), line, 1, CLOTH_H);
  flags.set(key, cv);
  return cv;
}

/** The flag on a short pole, 30 x 24, for a row where the whole pole does not fit. */
export function flagShort(id: string): HTMLCanvasElement {
  const { cv, c } = canvas(FLAG_W, 24), full = flagPole(id, true);
  c.drawImage(full, 0, 0, FLAG_W, 23, 0, 0, FLAG_W, 23);
  c.drawImage(full, 0, FLAG_H - 1, FLAG_W, 1, 0, 23, FLAG_W, 1);
  return cv;
}

const STAR = ['...k...', '..kyk..', 'kkkykkk', 'kyyyyok', '.kyyok.', 'kyokook', 'kkk.kkk'];
const EARNED: Pal = { k: '#5a3408', y: '#ffd23a', o: '#e09a1c' };
const EMPTY: Pal = { k: '#2a1a10', y: '#6e523a', o: '#5c4430' };
export const ROW_W = 39, ROW_H = 7;
const rows = new Map<number, HTMLCanvasElement>();

/** Five star slots in a row, the earned ones gold. */
export function starRow(earned: number): HTMLCanvasElement {
  let cv = rows.get(earned);
  if (!cv) {
    const made = canvas(ROW_W, ROW_H);
    for (let i = 0; i < 5; i++) {
      sprite(made.c, STAR, i < earned ? EARNED : EMPTY, i * 8, 0);
      if (i < earned) put(made.c, i * 8 + 3, 1, '#fff0a0', 1, 2);
    }
    rows.set(earned, (cv = made.cv));
  }
  return cv;
}

/** One star slot, earned or empty. */
export function starSlot(on: boolean): HTMLCanvasElement {
  if (on) return goldStar();
  const { cv, c } = canvas(7, 7);
  sprite(c, STAR, EMPTY, 0, 0);
  return cv;
}
/** One gold star, for counts. */
export function goldStar(): HTMLCanvasElement {
  const { cv, c } = canvas(7, 7);
  sprite(c, STAR, EARNED, 0, 0);
  put(c, 3, 1, '#fff0a0', 1, 2);
  return cv;
}
