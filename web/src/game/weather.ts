// Where the weather is: fronts that drift round the world by the clock, so a reload finds them where they were.
// What falls depends on how far north or south a front is and on the month. Pure; weather.ts draws it.

export type Sky = 'rain' | 'snow' | 'fog';
export interface Front { x: number; y: number; kind: Sky; seed: number; /** The way it drifts: 1 east, -1 west. */ dir: 1 | -1 }
const FRONTS = 15;
/** Steady numbers from 0 to 1. */
const roll = (n: number, k: number): number => { const s = Math.sin(n * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

/** `v` runs from 0 at the top of the map to 1 at the bottom, `month` from 0. */
export function kindAt(v: number, month: number, luck: number): Sky {
  const north = month >= 10 || month <= 2, south = month >= 5 && month <= 7;
  if (v < 0.17 || (north && v < 0.31) || (south && v > 0.86)) return luck < 0.8 ? 'snow' : 'fog';
  return v > 0.45 && v < 0.72 ? 'rain' : luck < 0.65 ? 'rain' : 'fog';
}
/** `at` in seconds; `W` and `H` are the size of the map. */
export function frontsAt(at: number, month: number, W: number, H: number): Front[] {
  return Array.from({ length: FRONTS }, (_, n) => {
    const v = 0.08 + 0.8 * ((n + roll(n, 1) * 0.8) / FRONTS), kind = kindAt(v, month, roll(n, 2)), wide = W + 900;
    // trade winds blow west near the equator, the rest blows east
    const dir = v > 0.45 && v < 0.72 ? -1 : 1, speed = (5 + roll(n, 3) * 6) * dir;
    return { x: ((((roll(n, 4) * wide + at * speed) % wide) + wide) % wide) - 450, y: v * H, kind, seed: n, dir };
  });
}
