// What a cuisine's stars unlock. Stars come from the rules module; this only says what each one
// opens and which dish wears the gold. Nothing here gives points.

/** Stars a cuisine needs for each unlock. */
export const UNLOCK = { boat: 1, bunting: 2, jar: 3, flag: 4, dish: 5 } as const;
export type Unlock = keyof typeof UNLOCK;
export const UNLOCKS: { star: number; id: Unlock; name: string; all: string }[] = [
  { star: 1, id: 'boat', name: 'Boat with its flag', all: 'Flowers, a stall and a boat' },
  { star: 2, id: 'bunting', name: 'Bunting on your profile', all: 'Animals and profile bunting' },
  { star: 3, id: 'jar', name: 'Pantry jar', all: 'A market and a pantry jar' },
  { star: 4, id: 'flag', name: 'Gold flag', all: 'Crops and a gold flag' },
  { star: 5, id: 'dish', name: 'Gold dish and coast', all: 'A restaurant, gold coast and gold dish' },
];
export const unlocked = (id: Unlock, stars: number): boolean => stars >= UNLOCK[id];

/** `last`: when its latest cook was logged, or null when every cook is undated. */
export interface CookedDish { id: string; count: number; last: string | null }
/** The most cooked dish. On a tie, the one that got to that count first keeps the gold: with equal
 *  counts, that is the one whose latest cook is older. */
export function topDish(dishes: CookedDish[]): string | null {
  const at = (d: CookedDish) => d.last ? Date.parse(d.last) : -Infinity;
  let best: CookedDish | null = null;
  for (const d of dishes) {
    if (d.count < 1) continue;
    if (!best || d.count > best.count || (d.count === best.count && (at(d) < at(best) || (at(d) === at(best) && d.id < best.id)))) best = d;
  }
  return best?.id ?? null;
}
