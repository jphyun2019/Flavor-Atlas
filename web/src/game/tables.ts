// Every scoring constant, from docs/superpowers/specs/2026-12-15-rules-module-design.md.
// These numbers are final by design; do not retune them.
import type { Reach, Size } from './types';

/** Region points for a dish's 1st, 2nd and 3rd rewarded cook. Nothing after it is a staple. */
export const REGION_POINTS = [2, 1, 2] as const;
export const STAPLE_COOKS = 3;

/** Region points needed for stars 1 to 5, by cuisine size. */
export const STAR_POINTS: Record<Size, readonly number[]> = {
  1: [5, 10, 15, 25, 40],
  2: [5, 10, 25, 40, 60],
  3: [5, 15, 30, 50, 80],
};

/** Staples needed in the cuisine for stars 1 to 5, by cuisine size. */
export const STAR_STAPLES: Record<Size, readonly number[]> = {
  1: [0, 0, 1, 3, 5],
  2: [0, 0, 2, 4, 7],
  3: [0, 0, 3, 5, 9],
};

/** XP for a dish's 1st, 2nd and 3rd rewarded cook. */
export const COOK_XP = [30, 25, 25] as const;
export const STAPLE_BONUS_XP = 40;
export const REPEAT_XP = 5;
export const NEW_CUISINE_XP = 50;
export const REGION_STAR_XP = 25;
export const INGREDIENT_STAR_XP = 20;

/** Ingredient score needed for stars 1 to 5, by reach tier. */
export const INGREDIENT_STARS: Record<Reach, readonly number[]> = {
  local: [10, 25, 50, 80, 120],
  regional: [15, 40, 75, 120, 180],
  global: [20, 50, 100, 170, 260],
};

export const DAILY_CAP = 3;
export const DUPLICATE_HOURS = 12;
export const BACKDATE_DAYS = 7;

export const RANKS = [
  'Dishwasher', 'Prep Cook', 'Commis', 'Line Cook',
  'Chef de Partie', 'Sous Chef', 'Chef de Cuisine', 'Executive Chef',
] as const;
export const MAX_LEVEL = 40;

/** LEVEL_COST[n - 1] is the XP to go from level n to n + 1. */
export const LEVEL_COST: readonly number[] = Array.from(
  { length: MAX_LEVEL - 1 },
  (_, i) => Math.round((100 * 1.08 ** i) / 10) * 10,
);

export function reachTier(lists: number): Reach {
  return lists >= 7 ? 'global' : lists >= 3 ? 'regional' : 'local';
}

export interface Level {
  level: number;
  rank: string;
  /** XP earned inside the current level. */
  into: number;
  /** XP the current level costs in total, or null at the top level. */
  next: number | null;
}

export function levelFor(xp: number): Level {
  let level = 1;
  let left = Math.max(0, xp);
  while (level < MAX_LEVEL && left >= LEVEL_COST[level - 1]) {
    left -= LEVEL_COST[level - 1];
    level++;
  }
  const rank = RANKS[Math.floor((level - 1) / 5)];
  return level === MAX_LEVEL ? { level, rank, into: left, next: null } : { level, rank, into: left, next: LEVEL_COST[level - 1] };
}
