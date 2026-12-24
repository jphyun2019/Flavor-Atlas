// Coins for likes: one for each postcard the first time you like it, up to LIKES_PAID a day.
import { LIKES_PAID } from './tables.js';

/** The award key of a like that pays now, or null when today's coins are all earned. */
export function likeKey(awards: string[], now: string): string | null {
  const day = `like:${now.slice(0, 10)}:`, n = awards.filter(k => k.startsWith(day)).length + 1;
  return n <= LIKES_PAID ? day + n : null;
}
