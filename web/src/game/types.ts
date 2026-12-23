// Inputs shared by the game modules. Scores are never stored: they are derived from these.

export type Size = 1 | 2 | 3;

/** A dish Jonny has made real. `cuisines` is its home, or several for a truly shared dish. */
export interface Dish {
  id: string;
  cuisines: string[];
  flavors: string[];
  /** Read only by quests ("cook a soup", "cook a rare dish"). */
  category?: string | null;
  rarity?: string | null;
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
  /** False for a cook of a pending, rejected or hidden dish: it takes a daily slot but earns nothing. */
  pays?: boolean;
  /** A cook the player deleted: it still holds its daily slot (taken ahead of live cooks) and counts for nothing else. */
  deleted?: boolean;
}

/** Static data the rules read. */
export interface RulesData {
  size: Record<string, Size>;
}
