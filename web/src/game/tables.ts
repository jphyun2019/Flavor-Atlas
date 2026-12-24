// Every scoring constant, from docs/superpowers/specs/2026-12-15-rules-module-design.md.
// and 2026-12-22-quests-and-coins-design.md. Only change a number when Jonny asks for it.
import type { Size } from './types.js';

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
/** Ingredient levels have no top. Going from level n to n + 1 costs INGREDIENT_LEVEL_STEP x (n + 2)
 *  score, so level 1 is at 10 (one dish alone does not reach it), then 25, 45, 70, 100, 135 ...
 *  The same for every ingredient. */
export const INGREDIENT_LEVEL_STEP = 5;
/** XP for reaching ingredient level n: 10 x n, at most 50 per level. */
export const ingredientLevelXp = (n: number): number => Math.min(50, 10 * n);

export interface IngredientLevel { level: number; into: number; next: number }
export function ingredientLevel(score: number): IngredientLevel {
  let level = 0, left = score;
  while (left >= INGREDIENT_LEVEL_STEP * (level + 2)) { left -= INGREDIENT_LEVEL_STEP * (level + 2); level++; }
  return { level, into: left, next: INGREDIENT_LEVEL_STEP * (level + 2) };
}

/** Rewarded cooks per local calendar day (Jonny, 2026-12-17). */
export const DAILY_CAP = 5;
export const BACKDATE_DAYS = 7;

export const RANKS = [
  'Dishwasher', 'Prep Cook', 'Commis', 'Line Cook',
  'Chef de Partie', 'Sous Chef', 'Chef de Cuisine', 'Executive Chef',
] as const;
export const MAX_LEVEL = 40;

/** Bump when any scoring rule or number changes: saved progress with an older version is recomputed. */
export const RULES_VERSION = 8;

/** Coins for liking a postcard, the first time only, and how many likes pay in one day (UTC). */
export const LIKE_COIN = 1, LIKES_PAID = 20;

/** Levels up to this one cost 8% more each; every level after it costs 20% more, so Executive Chef takes
 *  about 5 years of 3 cooks a week with quests (Jonny, 2026-12-22). */
const STEEP_FROM = 20;
/** LEVEL_COST[n - 1] is the XP to go from level n to n + 1. */
export const LEVEL_COST: readonly number[] = Array.from({ length: MAX_LEVEL - 1 }, (_, i) => {
  const early = Math.min(i, STEEP_FROM - 1);
  return Math.round((100 * 1.08 ** early * 1.2 ** (i - early)) / 10) * 10;
});

/** Coins (Jonny, 2026-12-22), paid once per award key like XP; spent on looks, courses and bounties. */
export const NEW_DISH_COIN = 10;
export const REGION_STAR_COIN = 20;
export const ingredientLevelCoin = (n: number): number => Math.min(25, 5 * n);

/** Monthly quests, one of each size. `cooks` is the most cooks a quest of that size may need. */
export const QUEST_PAY = {
  small: { cooks: 1, coin: 30, xp: 60 },
  medium: { cooks: 2, coin: 60, xp: 100 },
  big: { cooks: 5, coin: 100, xp: 150 },
} as const;
/** Each weekly task, and the extra for finishing all three. Coins only. */
export const TASK_COIN = 10;
export const WEEK_BONUS_COIN = 10;

/** Set course (Jonny, 2026-12-22): the price, how many cooks it lasts, what each pays on top, and the last one's
 *  bonus. XP only (Jonny, 2026-12-23): coins go in, XP comes out. */
export const COURSE_PRICE = 250;
export const COURSE_COOKS = 8;
export const COURSE_XP = 30;
export const COURSE_DONE_XP = 150;
/** A course can be set for a land with at most this many stars. */
export const COURSE_MAX_STARS = 1;

/** Bounties (Jonny, 2026-12-22): the price, the days to finish one, and its reward: coins only (Jonny, 2026-12-23). */
export const BOUNTY_PRICE = 150;
export const BOUNTY_DAYS = 30;
export const BOUNTY_COIN = 300;

/** Shop prices in coins (Jonny, 2026-12-22); one of each to buy. */
export const SHOP_PRICE = {
  sampan: 150, longtail: 200, outrigger: 200, trawler: 250, gondola: 300, reedboat: 350, junk: 400, dhow: 450,
  longship: 600, dragonboat: 700, steamer: 900, turtleship: 1200,
  cat: 150, dog: 150, fox: 200, redpanda: 250, capybara: 250, turtles: 300, penguins: 300, dolphins: 400, cranes: 500, elephant: 600, whale: 800,
  balloon: 400, caravan: 600, train: 1000,
  tent: 500, cottage: 1500, farmhouse: 4000,
} as const;
/** Stars from all cuisines together that change the whole map (game/mapstars.ts). */
export const MAP_STARS = { lighthouses: 5, night: 10, weather: 20, aurora: 35, seasons: 50, serpent: 75, compass: 100 } as const;

/** The level that opens each feature and shop item (Jonny, 2026-12-23). `swap` is a month's second quest swap and
 *  `courses` a second course at the same time. */
export const FEATURE_LEVEL = {
  weekly: 2, photos: 3, shop: 4, monthly: 6, pantry: 8, course: 11, bounty: 16, swap: 25, courses: 31,
} as const;
export const SHOP_LEVEL: Record<keyof typeof SHOP_PRICE, number> = {
  sampan: 4, cat: 4, dog: 4, longtail: 5, outrigger: 5, fox: 5, trawler: 7, redpanda: 7, capybara: 7,
  gondola: 9, turtles: 9, penguins: 9, tent: 10, reedboat: 12, junk: 12, balloon: 13, dhow: 14, dolphins: 14, cranes: 15,
  longship: 17, caravan: 18, dragonboat: 19, cottage: 20, elephant: 21, whale: 21, steamer: 23, train: 26, turtleship: 28, farmhouse: 36,
};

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
