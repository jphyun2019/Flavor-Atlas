// Builds rules inputs from today's data files. Each dish's `count` becomes that many imported
// cooks (no real dates). The site now reads the player's save (player.ts); this stays for the tests and as
// the reference for Jonny's import.
import CD from '../../../data/cuisine_data.json';
import { derive, type GameState } from './rules.js';
import type { Cook, Dish, RulesData, Size } from './types.js';

interface CuisineData {
  cuisines: { id: string; size: number }[];
  dishes: { id: string; cuisine: string; count: number; flavors: string[] }[];
}

export function inputsFromData(cd: CuisineData): { dishes: Dish[]; cooks: Cook[]; data: RulesData } {
  const size: Record<string, Size> = {};
  for (const c of cd.cuisines) {
    if (c.size !== 1 && c.size !== 2 && c.size !== 3) throw new Error(`cuisine ${c.id} has size ${c.size}, expected 1 to 3`);
    size[c.id] = c.size;
  }
  const dishes: Dish[] = cd.dishes.map(d => ({ id: d.id, cuisines: [d.cuisine], flavors: d.flavors }));
  const cooks: Cook[] = cd.dishes.flatMap(d =>
    Array.from({ length: d.count }, (): Cook => ({ dishId: d.id, at: null, loggedAt: null, imported: true })));
  return { dishes, cooks, data: { size } };
}


/** Jonny's standing from the data files alone (what his imported cooks must reproduce). */
export function dataFileState(): GameState {
  const { dishes, cooks, data } = inputsFromData(CD);
  return derive(dishes, cooks, data);
}
