// What the endpoints need from the database. supabaseStore.ts implements it against Supabase;
// memStore.ts implements it in memory for tests.
import type { CuisineState, DishState, IngredientState } from '../../src/game/rules.js';
import type { Size } from '../../src/game/types.js';

export interface CatalogDish {
  id: string;
  name: string;
  cuisines: string[];
  ingredients: string[];
  status: 'live' | 'hidden';
  source: 'research' | 'player';
  addedBy: string | null;
}

export interface NewDish {
  name: string;
  native?: string;
  roman?: string;
  english?: string;
  cuisines: string[];
  ingredients: string[];
  category: string;
}

export interface NewIngredient {
  name: string;
  native?: string;
  type: string;
  cuisines: string[];
}

export interface CookRow {
  id: string;
  player: string;
  dish: string;
  /** ISO instant (UTC) or null for imported cooks. */
  cookedAt: string | null;
  /** Minutes east of UTC where the cook happened, e.g. -300 for New York in winter. */
  utcOffset: number | null;
  loggedAt: string | null;
  imported: boolean;
  note: string | null;
}

export interface ProgressRow {
  player: string;
  xp: number;
  level: number;
  gold: number;
  cuisines: Record<string, CuisineState>;
  ingredients: Record<string, IngredientState>;
  dishes: Record<string, DishState>;
  quests: unknown[];
  rulesVersion: number;
  updatedAt: string;
}

export interface Profile {
  id: string;
  /** Display name; may repeat between players. */
  chefName: string | null;
  /** Unique handle: 3 to 20 of a-z, 0-9 and _. */
  username: string | null;
  avatarDish: string | null;
  /** Home spot in map units (0 to 10200 across, 0 to 4541 down), or null. */
  homeX: number | null;
  homeY: number | null;
  favoriteCuisine: string | null;
  /** When the player finished sign-up; null until then. */
  onboardedAt: string | null;
  createdAt: string;
}

export interface Store {
  cuisineSizes(): Promise<Record<string, Size>>;
  /** Catalog rows for these ids, live or hidden. */
  dishes(ids: string[]): Promise<CatalogDish[]>;
  findDishByName(name: string, cuisine: string): Promise<CatalogDish | null>;
  dishIdTaken(id: string): Promise<boolean>;
  insertDish(id: string, d: NewDish, addedBy: string): Promise<CatalogDish>;
  findIngredientByName(name: string): Promise<{ id: string } | null>;
  ingredientIdTaken(id: string): Promise<boolean>;
  /** The subset of these ids that exist and are live. */
  ingredientIds(ids: string[]): Promise<string[]>;
  insertIngredient(id: string, i: NewIngredient, addedBy: string): Promise<{ id: string }>;
  cooks(player: string): Promise<CookRow[]>;
  /** Cooks this player logged at or after `since`, deleted ones included (for rate limits). */
  /** Live (not deleted) cooks of this player. */
  cooksLoggedSince(player: string, since: string): Promise<number>;
  insertCook(c: Omit<CookRow, 'id'>): Promise<CookRow>;
  /** Soft delete (kept for rate limits). False when the cook does not exist, is gone or belongs to someone else. */
  deleteCook(player: string, id: string): Promise<boolean>;
  progress(player: string): Promise<ProgressRow | null>;
  saveProgress(p: ProgressRow): Promise<void>;
  players(): Promise<string[]>;
  profile(player: string): Promise<Profile | null>;
  profileByUsername(username: string): Promise<Profile | null>;
  /** Throws TakenError when the username belongs to another player. */
  upsertProfile(p: Partial<Profile> & { id: string }): Promise<Profile>;
}

/** A unique value (such as a username) another player already has. */
export class TakenError extends Error {}
