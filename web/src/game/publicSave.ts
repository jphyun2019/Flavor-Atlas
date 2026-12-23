// What anyone with the link may see of a chef: the one place that decides it. Everything not copied here by name
// stays on the server: coins, quests, bounties, courses, pantry, home pin, notes, photos and dates.
// Spec: docs/superpowers/specs/2026-12-23-sharing-design.md
import { starsEver } from './mapstars.js';
import type { CuisineState, DishState, GameState, IngredientState } from './rules.js';
import { itemOf, type Owned } from './shop.js';
import { MAX_LEVEL, levelFor } from './tables.js';

export interface PublicChef {
  chefName: string;
  username: string;
  avatarDish: string | null;
  favoriteCuisine: string | null;
  /** The land their home stands in, only when they chose to show it. */
  homeLand: string | null;
  level: number;
  rank: string;
  /** Stars ever earned, which decide the lighthouses, weather and so on. */
  stars: number;
  cuisines: Record<string, CuisineState>;
  /** Approved dishes they cooked. */
  dishes: Record<string, { cooks: number; staple: boolean }>;
  /** Bought things that are out on the map. */
  shop: Owned[];
}
export interface PublicProfile { chefName: string; username: string; avatarDish: string | null; favoriteCuisine: string | null; showHome: boolean }
interface Save { xp: number; cuisines: Record<string, CuisineState>; dishes: Record<string, DishState>; shop: Owned[]; awards: string[] }

/** `live`: the approved dishes among those cooked. `homeLand`: where the home stands, used only if the chef shows it. */
export function publicSave(p: PublicProfile, s: Save | null, live: string[], homeLand: string | null): PublicChef {
  const lv = levelFor(s?.xp ?? 0), ok = new Set(live);
  return {
    chefName: p.chefName, username: p.username, avatarDish: p.avatarDish && ok.has(p.avatarDish) ? p.avatarDish : null, favoriteCuisine: p.favoriteCuisine,
    homeLand: p.showHome ? homeLand : null,
    level: lv.level, rank: lv.rank, stars: s ? starsEver(s) : 0,
    cuisines: Object.fromEntries(Object.entries(s?.cuisines ?? {}).map(([id, c]) => [id, { points: c.points, staples: c.staples, dishes: c.dishes, stars: c.stars }])),
    dishes: Object.fromEntries(Object.entries(s?.dishes ?? {}).filter(([id, d]) => ok.has(id) && d.cooks > 0).map(([id, d]) => [id, { cooks: d.cooks, staple: d.staple }])),
    shop: (s?.shop ?? []).filter(o => o.out && (p.showHome || itemOf(o.item)?.kind !== 'home')).map(o => ({ item: o.item, place: o.place, out: true })),
  };
}

/** The visited chef's save in the shape the map modules read. How far they are into the level is not known, so its ring is full. */
export function stateOf(c: PublicChef): GameState {
  return {
    xp: 0, level: { level: c.level, rank: c.rank, into: 1, next: c.level === MAX_LEVEL ? null : 1 },
    cuisines: c.cuisines, ingredients: {} as Record<string, IngredientState>,
    dishes: Object.fromEntries(Object.entries(c.dishes).map(([id, d]) => [id, { cooks: d.cooks, rewarded: d.cooks, staple: d.staple, first: null }])),
    events: [], awards: Array.from({ length: c.stars }, (_, i) => `star:any:${i + 1}`), quests: [], courses: [],
  };
}
