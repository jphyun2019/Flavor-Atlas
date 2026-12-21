// What a cook changed, as a list of things to celebrate. It only compares two saved snapshots the
// server wrote; it never works out points itself. Pure, so the order and the numbers are tested.
import { levelFor } from './tables.js';
import type { GameState } from './rules.js';

/** A saved progress snapshot, as the server returns it. */
export type Snapshot = Pick<GameState, 'xp' | 'cuisines' | 'ingredients' | 'dishes'>;

/** One stretch of the XP bar, inside a single level (percent of the bar). */
export interface BarRun { level: number; from: number; to: number; xpFrom: number; xpTo: number; next: number | null }
export type Prize =
  | { kind: 'star'; cuisine: string; stars: number; was: number; fresh: boolean }
  /** The first dish of a cuisine, when it did not bring a star with it. */
  | { kind: 'cuisine'; cuisine: string }
  | { kind: 'ingredient'; id: string; level: number; was: number };
export interface Party {
  xp: number;
  runs: BarRun[];
  levelUp: { level: number; rank: string; newRank: boolean } | null;
  /** Rewarded cooks of this dish after this one, up to 3, and whether this one made it a staple. */
  cooks: number;
  firstCook: boolean;
  staple: boolean;
  /** The first dish from this cuisine: its land gets its colour. */
  newCuisine: string | null;
  prizes: Prize[];
  /** False when the cook was saved past the daily cap, or waits for approval. */
  paid: boolean;
}

export function partyOf(dish: string, before: Snapshot | null, after: Snapshot): Party {
  const x0 = before?.xp ?? 0, xp = Math.max(0, after.xp - x0), a = levelFor(x0), z = levelFor(after.xp);
  const runs: BarRun[] = [];
  if (xp > 0) {
    let at = x0;
    for (let level = a.level; level <= z.level; level++) {
      const l = levelFor(at), end = level === z.level ? after.xp : at + (l.next! - l.into), span = l.next ?? 1;
      const into = l.into + (end - at);
      runs.push({ level, from: l.next === null ? 100 : (l.into / span) * 100, to: l.next === null ? 100 : (into / span) * 100, xpFrom: l.into, xpTo: into, next: l.next });
      at = end;
    }
  }
  const d0 = before?.dishes[dish], d1 = after.dishes[dish];
  const prizes: Prize[] = [];
  let newCuisine: string | null = null;
  for (const [cuisine, c] of Object.entries(after.cuisines)) {
    const was = before?.cuisines[cuisine];
    if (c.dishes > 0 && !(was && was.dishes > 0)) newCuisine = cuisine;
    if (c.stars > (was?.stars ?? 0)) prizes.push({ kind: 'star', cuisine, stars: c.stars, was: was?.stars ?? 0, fresh: !(was && was.dishes > 0) });
  }
  if (newCuisine && !prizes.length) prizes.push({ kind: 'cuisine', cuisine: newCuisine });
  const ups: Prize[] = [];
  for (const [id, g] of Object.entries(after.ingredients)) {
    const was = before?.ingredients[id]?.level ?? 0;
    if (g.level > was) ups.push({ kind: 'ingredient', id, level: g.level, was });
  }
  ups.sort((p, q) => (q as { level: number }).level - (p as { level: number }).level);
  return {
    xp, runs, levelUp: z.level > a.level ? { level: z.level, rank: z.rank, newRank: z.rank !== a.rank } : null,
    cooks: Math.min(3, d1?.rewarded ?? 0), firstCook: (d0?.cooks ?? 0) === 0, staple: Boolean(d1?.staple && !d0?.staple),
    newCuisine, prizes: [...prizes, ...ups], paid: (d1?.rewarded ?? 0) > (d0?.rewarded ?? 0),
  };
}
