// What a chef's level opens. The numbers are in tables.ts; the server asks here before it allows anything, and the
// pages show the rest locked. Levels never go down, so nothing closes again.
// Spec: docs/superpowers/specs/2026-12-23-level-unlocks-design.md
import { FEATURE_LEVEL, SHOP_LEVEL } from './tables.js';

export type Feature = keyof typeof FEATURE_LEVEL;
type Item = keyof typeof SHOP_LEVEL;
export const isOpen = (f: Feature, level: number): boolean => level >= FEATURE_LEVEL[f];

/** Quest swaps a month, and courses sailed at the same time. */
export const swapsAt = (level: number): number => (isOpen('swap', level) ? 2 : 1);
export const coursesAt = (level: number): number => (isOpen('courses', level) ? 2 : 1);

export interface Opening { level: number; features: Feature[]; items: Item[] }
const at = <K extends string>(all: Record<K, number>, level: number) => (Object.keys(all) as K[]).filter(k => all[k] === level);
/** Every level that opens something, lowest first. */
export const OPENINGS: Opening[] = [...new Set([...Object.values(FEATURE_LEVEL), ...Object.values(SHOP_LEVEL)])].sort((a, b) => a - b)
  .map(level => ({ level, features: at(FEATURE_LEVEL, level), items: at(SHOP_LEVEL, level) }));
/** What opened on the way from one level to another. */
export const openedBetween = (was: number, now: number): Opening[] => OPENINGS.filter(o => o.level > was && o.level <= now);
/** The next `n` levels that open something. */
export const nextOpenings = (level: number, n: number): Opening[] => OPENINGS.filter(o => o.level > level).slice(0, n);
