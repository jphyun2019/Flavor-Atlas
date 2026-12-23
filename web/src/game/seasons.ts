// What time of year it is on the map: which lands are under snow, in blossom or in autumn colours. Follows the real month;
// the southern half is six months ahead and the tropics stay as they are. Pure; seasons.ts paints it.

/** How the grass looks: as painted, faded, fresh or golden. */
export type Grass = 'base' | 'dull' | 'fresh' | 'gold';
export interface Moment {
  /** Snow lies everywhere above the first height and in ever fewer patches down to the second. */
  snow: [full: number, thin: number];
  grass: Grass;
  /** Shares of the leafy trees, from 0 to 1. Blossom comes first, then bare, then turned. */
  bloom: number; bare: number; turned: number;
}
/** The northern year, January first. Heights run from 0 at the top of the map; Korea is at 0.35, Hong Kong at 0.45. */
export const YEAR: readonly Moment[] = [
  { snow: [0.31, 0.4], grass: 'dull', bloom: 0, bare: 1, turned: 0 },
  { snow: [0.3, 0.385], grass: 'dull', bloom: 0, bare: 1, turned: 0 },
  { snow: [0.21, 0.28], grass: 'fresh', bloom: 0.45, bare: 0.3, turned: 0 },
  { snow: [0.15, 0.2], grass: 'fresh', bloom: 0.8, bare: 0, turned: 0 },
  { snow: [0.1, 0.14], grass: 'fresh', bloom: 0.35, bare: 0, turned: 0 },
  { snow: [0, 0], grass: 'base', bloom: 0, bare: 0, turned: 0 },
  { snow: [0, 0], grass: 'base', bloom: 0, bare: 0, turned: 0 },
  { snow: [0, 0], grass: 'base', bloom: 0, bare: 0, turned: 0 },
  { snow: [0, 0.08], grass: 'gold', bloom: 0, bare: 0, turned: 0.55 },
  { snow: [0.1, 0.15], grass: 'gold', bloom: 0, bare: 0, turned: 1 },
  { snow: [0.18, 0.25], grass: 'gold', bloom: 0, bare: 0.35, turned: 1 },
  { snow: [0.29, 0.385], grass: 'dull', bloom: 0, bare: 1, turned: 0 },
];
/** Below this height there are no seasons, down to the same distance south of the equator. */
export const TROPIC = 0.42;
const EQUATOR = 0.6;
/** The height as if every land were in the north. The south is a little milder, with sea all round it. */
export const northern = (v: number): number => (v < EQUATOR ? v : 2 * EQUATOR + 0.03 - v);
/** The time of year at a height of the map; `month` from 0. */
export const momentAt = (v: number, month: number): Moment => YEAR[v < EQUATOR ? month : (month + 6) % 12];

export type Leaves = 'green' | 'bloom' | 'bare' | 'turned';
/** What one leafy tree looks like; `luck` from 0 to 1 is the tree's own. */
export function leavesAt(v: number, month: number, luck: number): Leaves {
  if (northern(v) > TROPIC) return 'green';
  const m = momentAt(v, month);
  return luck < m.bloom ? 'bloom' : luck > 1 - m.bare ? 'bare' : luck < m.turned ? 'turned' : 'green';
}
