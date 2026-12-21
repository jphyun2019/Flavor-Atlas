// Input checks for writes. Rewards (daily cap) are applied by the rules module,
// not here: a cook past the cap is saved and earns nothing.
import { BACKDATE_DAYS } from '../../src/game/tables.js';
import type { CatalogDish } from './store.js';

const FUTURE_SLACK_MINUTES = 10;
/** Local time with an explicit offset, e.g. 2026-12-16T20:00:00-05:00 (Z is not accepted). */
const LOCAL_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?[+-]\d{2}:\d{2}$/;

export function parseOffset(at: string): number | null {
  if (!LOCAL_TIME.test(at) || Number.isNaN(Date.parse(at))) return null;
  const m = at.slice(-6);
  const mins = Number(m.slice(1, 3)) * 60 + Number(m.slice(4, 6));
  if (mins > 14 * 60) return null;
  return m[0] === '-' ? -mins : mins;
}

/** An error message, or null when the cook can be saved. */
/** `at` null: an imported cook, which has no date to check. */
export function checkCook(input: { dish: string; at: string | null }, dish: CatalogDish | undefined, now: string): string | null {
  if (!dish || (dish.status !== 'live' && dish.status !== 'pending')) return 'unknown dish';
  if (input.at === null) return null;
  if (typeof input.at !== 'string' || parseOffset(input.at) === null) return 'at must be a local time with its UTC offset';
  const t = Date.parse(input.at), n = Date.parse(now);
  if (t - n > FUTURE_SLACK_MINUTES * 60_000) return 'that time is in the future';
  if (n - t > BACKDATE_DAYS * 24 * 3600_000) return `cooks can be logged at most ${BACKDATE_DAYS} days back`;
  return null;
}

export function normName(s: string): string {
  return s.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** A new id from a name: ascii snake case, suffixed _2, _3... while taken. */
export async function slugId(name: string, taken: (id: string) => Promise<boolean>): Promise<string> {
  const base = name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48) || 'dish';
  let id = base;
  for (let n = 2; await taken(id); n++) id = `${base}_${n}`;
  return id;
}
