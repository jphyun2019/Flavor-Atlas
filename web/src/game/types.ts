// Inputs shared by the game modules. Scores are never stored: they are derived from these.

export type Size = 1 | 2 | 3;
export type Reach = 'local' | 'regional' | 'global';

/** A dish Jonny has made real. `cuisines` is its home, or several for a truly shared dish. */
export interface Dish {
  id: string;
  cuisines: string[];
  flavors: string[];
}

/**
 * One cook. `at` and `loggedAt` are ISO 8601; both are null only for imported cooks.
 * `at` must keep the cook's local UTC offset (e.g. 2026-01-01T20:00:00-05:00), never be normalized
 * to Z: the daily cap counts by the calendar date written in it.
 */
export interface Cook {
  dishId: string;
  at: string | null;
  loggedAt: string | null;
  imported: boolean;
}

/** Static data the rules read. `reach` = how many cuisines' pantry lists name the ingredient. */
export interface RulesData {
  size: Record<string, Size>;
  reach: Record<string, number>;
}
