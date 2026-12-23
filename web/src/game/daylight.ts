// The light on the map through a day: what colour everything is multiplied by, and how far the lamps are up.
// Pure, so it can be tested; sky.ts draws it.

export interface Light { tint: [number, number, number]; /** 0 by day, 1 at night. */ lamps: number }
/** Hour, red, green, blue, lamps. The night is blue but light enough to read the map. */
const DAY: readonly (readonly [number, number, number, number, number])[] = [
  [0, 92, 108, 178, 1], [5, 92, 108, 178, 1], [6, 186, 150, 186, 0.7], [7, 255, 222, 196, 0], [8.5, 255, 255, 255, 0],
  [18.5, 255, 255, 255, 0], [20, 255, 210, 162, 0.2], [20.75, 216, 146, 160, 0.8], [22, 92, 108, 178, 1], [24, 92, 108, 178, 1],
];
/** `hour` runs from 0 to 24, with minutes as a fraction. */
export function lightAt(hour: number): Light {
  const h = ((hour % 24) + 24) % 24, i = DAY.findIndex((k, n) => n > 0 && h <= k[0]), a = DAY[i - 1], b = DAY[i], u = (h - a[0]) / (b[0] - a[0]);
  const mix = (k: 1 | 2 | 3 | 4) => a[k] + (b[k] - a[k]) * u;
  return { tint: [Math.round(mix(1)), Math.round(mix(2)), Math.round(mix(3))], lamps: mix(4) };
}
