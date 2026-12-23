// What a cuisine's stars unlock on its own land. Stars come from the rules module; this only says what each one
// opens. What levels open is in levels.ts. Nothing here gives points.

/** Stars a cuisine needs for each unlock. */
export const UNLOCK = { boat: 1, bunting: 2, market: 3, flag: 4, restaurant: 5 } as const;
export type Unlock = keyof typeof UNLOCK;
export const UNLOCKS: { star: number; id: Unlock; name: string; all: string }[] = [
  { star: 1, id: 'boat', name: 'Boat with its flag', all: 'Flowers, a stall and a boat' },
  { star: 2, id: 'bunting', name: 'Bunting on your profile', all: 'Animals and profile bunting' },
  { star: 3, id: 'market', name: 'Market', all: 'A market' },
  { star: 4, id: 'flag', name: 'Gold flag', all: 'Crops and a gold flag' },
  { star: 5, id: 'restaurant', name: 'Restaurant and gold coast', all: 'A restaurant and a gold coast' },
];
export const unlocked = (id: Unlock, stars: number): boolean => stars >= UNLOCK[id];
