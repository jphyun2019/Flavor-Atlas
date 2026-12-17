// The cleaned dish an AI check produces from a player's proposal. Only this (never the player's own
// words) reaches the sprite prompt.
export interface DishDraft {
  cuisine: string;
  name: string;
  native: string | null;
  roman: string | null;
  english: string | null;
  category: string;
  ingredients: string[];
}

const str = (x: unknown, max: number) => typeof x === 'string' && x.trim().length > 0 && x.length <= max;
const optStr = (x: unknown, max: number) => x === null || x === undefined || str(x, max);

/** The draft inside a check verdict, or null if it is missing or malformed. */
export function draftOf(verdict: unknown): DishDraft | null {
  const d = (verdict as { draft?: unknown } | null)?.draft as Record<string, unknown> | undefined;
  if (!d || typeof d !== 'object') return null;
  if (!str(d.cuisine, 40) || !str(d.name, 80) || !str(d.category, 40) || !optStr(d.native, 80) || !optStr(d.roman, 80) || !optStr(d.english, 120)) return null;
  if (!Array.isArray(d.ingredients) || d.ingredients.length > 12 || !d.ingredients.every(i => str(i, 40))) return null;
  return {
    cuisine: d.cuisine as string, name: (d.name as string).trim(), native: (d.native as string) ?? null, roman: (d.roman as string) ?? null,
    english: (d.english as string) ?? null, category: d.category as string, ingredients: d.ingredients as string[],
  };
}
