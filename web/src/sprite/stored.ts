import { DA } from './hand.js';
import type { SpriteData } from './types.js';

/** A dish's sprite as the catalog has it. A dish drawn by hand in code (hand.ts) always has one, even
 *  when its row was never marked, so nobody is asked to draw it again. */
export function storedSprite(id: string, raw: unknown): SpriteData | null {
  if (raw) return raw as SpriteData;
  return Object.hasOwn(DA, id) ? { v: 0, handmade: true } : null;
}
