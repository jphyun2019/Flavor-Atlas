// In-memory Store for tests.
import type { Size } from '../../src/game/types.js';
import type { CatalogDish, CookRow, Profile, ProgressRow, Store } from './store.js';
import { TakenError } from './store.js';
import { normName } from './validate.js';

export interface MemSeed {
  sizes: Record<string, Size>;
  dishes: CatalogDish[];
  ingredients: { id: string; name: string; status: 'live' | 'hidden' }[];
}

const DEFAULT: MemSeed = {
  sizes: { korean: 3, japanese: 3, peruvian: 2 },
  dishes: [
    { id: 'bulgogi', name: 'Bulgogi', cuisines: ['korean'], ingredients: ['soy_sauce'], status: 'live', source: 'research', addedBy: null },
    { id: 'japchae', name: 'Japchae', cuisines: ['korean'], ingredients: ['soy_sauce', 'sesame_oil'], status: 'live', source: 'research', addedBy: null },
    { id: 'old_dish', name: 'Old dish', cuisines: ['korean'], ingredients: [], status: 'hidden', source: 'player', addedBy: null },
  ],
  ingredients: [
    { id: 'soy_sauce', name: 'Soy sauce', status: 'live' },
    { id: 'sesame_oil', name: 'Sesame oil', status: 'live' },
  ],
};

export function memStore(seed: Partial<MemSeed> = {}): Store & { cookRows: (CookRow & { deleted?: boolean })[]; catalog: CatalogDish[] } {
  const s = { ...DEFAULT, ...seed };
  const catalog = s.dishes.map(d => ({ ...d }));
  const ings = s.ingredients.map(i => ({ ...i }));
  const cookRows: (CookRow & { deleted?: boolean })[] = [];
  const progress = new Map<string, ProgressRow>();
  const profiles = new Map<string, Profile>();
  const clone = <T>(x: T): T => structuredClone(x);
  return {
    cookRows, catalog,
    async cuisineSizes() { return { ...s.sizes }; },
    async dishes(ids) { return catalog.filter(d => ids.includes(d.id)).map(clone); },
    async findDishByName(name, cuisine) {
      return clone(catalog.find(d => normName(d.name) === normName(name) && d.cuisines[0] === cuisine) ?? null);
    },
    async dishIdTaken(id) { return catalog.some(d => d.id === id); },
    async insertDish(id, d, addedBy) {
      const row: CatalogDish = { id, name: d.name, cuisines: d.cuisines, ingredients: d.ingredients, status: 'live', source: 'player', addedBy };
      catalog.push(row);
      return clone(row);
    },
    async findIngredientByName(name) {
      const i = ings.find(x => normName(x.name) === normName(name));
      return i ? { id: i.id } : null;
    },
    async ingredientIdTaken(id) { return ings.some(i => i.id === id); },
    async ingredientIds(ids) { return ings.filter(i => i.status === 'live' && ids.includes(i.id)).map(i => i.id); },
    async insertIngredient(id, i) { ings.push({ id, name: i.name, status: 'live' }); return { id }; },
    async cooks(player) { return cookRows.filter(c => c.player === player && !c.deleted).map(({ deleted: _d, ...c }) => clone(c)); },
    async cooksLoggedSince(player, since) {
      return cookRows.filter(c => c.player === player && c.loggedAt !== null && c.loggedAt >= since).length;
    },
    async insertCook(c) { const row = { ...c, id: crypto.randomUUID() }; cookRows.push(row); return clone(row); },
    async deleteCook(player, id) {
      const c = cookRows.find(x => x.id === id && x.player === player && !x.deleted);
      if (!c) return false;
      c.deleted = true;
      return true;
    },
    async progress(player) { return clone(progress.get(player) ?? null); },
    async saveProgress(p) { progress.set(p.player, clone(p)); },
    async players() { return [...new Set([...cookRows.map(c => c.player), ...profiles.keys()])]; },
    async profile(player) { return clone(profiles.get(player) ?? null); },
    async profileByUsername(name) {
      return clone([...profiles.values()].find(p => p.username === name) ?? null);
    },
    async upsertProfile(p) {
      const old = profiles.get(p.id) ?? { id: p.id, chefName: null, username: null, avatarDish: null, homeX: null, homeY: null, favoriteCuisine: null, onboardedAt: null, createdAt: '2026-12-16T00:00:00.000Z' };
      const row = { ...old, ...p };
      if (row.username && [...profiles.values()].some(o => o.id !== p.id && o.username === row.username)) throw new TakenError('username taken');
      profiles.set(p.id, row);
      return clone(row);
    },
  };
}
