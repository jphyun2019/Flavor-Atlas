// The signature lists behind the dish book and the pantry, and how any ingredient is named and shown.
import { ING } from './core';
import { container, silhouette } from './art';
import { ISPR as ISPR_ } from './sprites';

const ISPR = ISPR_ as Record<string, HTMLCanvasElement>;
const known = ING as Record<string, { name: string; native?: string }>;

export interface Dex {
  cuisines: Record<string, { dishes: [string, string, string, string, string, string, string[]?][]; matches: Record<string, string>; pantry: string[] }>;
  ingredients: Record<string, [name: string, native: string, type: string]>;
}
let dex: Dex | null = null;
let dexP: Promise<Dex> | null = null;
/** The signature lists, loaded on first use (about 250 KB). */
export function loadDex(): Promise<Dex> {
  if (!dexP) dexP = import('./generated/dex.json').then(m => (dex = m.default as unknown as Dex));
  return dexP;
}

const pretty = (id: string) => { const s = id.replace(/_/g, ' '); return s[0].toUpperCase() + s.slice(1); };
export const ingName = (id: string): string => known[id]?.name ?? dex?.ingredients[id]?.[0] ?? pretty(id);
export const ingNative = (id: string): string => { const n = known[id]?.native ?? dex?.ingredients[id]?.[1] ?? ''; return n === ingName(id) ? '' : n; };
export const ingType = (id: string): string => dex?.ingredients[id]?.[2]?.replace(' ', '_') ?? 'other';

/** An ingredient the player has used: its own drawing, or a plain coloured container until it has one. */
export const ingPic = (id: string): HTMLCanvasElement => ISPR[id] ?? container(ingType(id), id);
/** An ingredient the player has not used yet: a dark shape. */
export const ingShadow = (id: string): HTMLCanvasElement => silhouette(ingType(id), id);
