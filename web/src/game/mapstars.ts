// What the star total gives the whole map. The total counts every star ever earned: its `star:<cuisine>:<k>` keys in
// the saved awards, which stay when cooks are deleted, so a reward once reached is never taken back.
// Spec: docs/superpowers/specs/2026-12-23-level-unlocks-design.md
import { MAP_STARS } from './tables.js';
import type { CuisineState } from './rules.js';

export type MapReward = keyof typeof MAP_STARS;
interface Save { awards?: string[]; cuisines: Record<string, CuisineState> }

/** Stars ever earned; never less than the stars on the map now. */
export const starsEver = (s: Save): number => Math.max(
  new Set((s.awards ?? []).filter(k => k.startsWith('star:'))).size,
  Object.values(s.cuisines).reduce((t, c) => t + c.stars, 0),
);
/** Every map reward, fewest stars first. */
export const MAP_REWARDS = (Object.keys(MAP_STARS) as MapReward[]).sort((a, b) => MAP_STARS[a] - MAP_STARS[b]);
export const onMap = (r: MapReward, stars: number): boolean => stars >= MAP_STARS[r];
/** What the profile lists: everything reached and the next two. */
export const mapList = (stars: number): MapReward[] => MAP_REWARDS.slice(0, MAP_REWARDS.filter(r => onMap(r, stars)).length + 2);
/** The rewards reached on the way from one save to the next. */
export const reachedBetween = (before: Save | null, after: Save): MapReward[] => {
  const was = before ? starsEver(before) : 0, now = starsEver(after);
  return MAP_REWARDS.filter(r => !onMap(r, was) && onMap(r, now));
};
