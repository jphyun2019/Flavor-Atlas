// Builds rules inputs from today's data files. Each dish's `count` becomes that many imported
// cooks (no real dates). In Phase 2 the cook log comes from Supabase instead, and only this file changes.
import CD from '../../../data/cuisine_data.json';
import REACH from '../generated/reach.json';
import { derive, type GameState } from './rules';
import type { Cook, Dish, RulesData, Size } from './types';

interface CuisineData {
  cuisines: { id: string; size: number }[];
  dishes: { id: string; cuisine: string; count: number; flavors: string[] }[];
}

export function inputsFromData(cd: CuisineData, reach: Record<string, number>): { dishes: Dish[]; cooks: Cook[]; data: RulesData } {
  const size: Record<string, Size> = {};
  for (const c of cd.cuisines) {
    if (c.size !== 1 && c.size !== 2 && c.size !== 3) throw new Error(`cuisine ${c.id} has size ${c.size}, expected 1 to 3`);
    size[c.id] = c.size;
  }
  const dishes: Dish[] = cd.dishes.map(d => ({ id: d.id, cuisines: [d.cuisine], flavors: d.flavors }));
  const cooks: Cook[] = cd.dishes.flatMap(d =>
    Array.from({ length: d.count }, (): Cook => ({ dishId: d.id, at: null, loggedAt: null, imported: true })));
  return { dishes, cooks, data: { size, reach } };
}

let cached: GameState | null = null;

/** The game state from the data files, computed once. */
export function currentState(): GameState {
  if (!cached) {
    const { dishes, cooks, data } = inputsFromData(CD, REACH);
    cached = derive(dishes, cooks, data);
  }
  return cached;
}
