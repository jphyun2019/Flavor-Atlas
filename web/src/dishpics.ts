// The picture of any dish on a list, cooked by this player or not. Sprites are shared by every chef, but the
// save only brings the player's own dishes; the rest are drawn in code (sprite/hand.ts) or asked for here.
import { imgHtml, up } from './pix';
import { dishSprites, player } from './player';
import { plateCanvas, spriteCanvas } from './spriteCanvas';
import { storedSprite } from './sprite/stored';
import type { SpriteData } from './sprite/types';

const asked = new Map<string, SpriteData | null>();
/** A dish's sprite as far as this page knows; null when it has none or it was not asked for yet. */
export const spriteOf = (id: string): SpriteData | null => player().dishes.find(d => d.id === id)?.sprite ?? asked.get(id) ?? storedSprite(id, null);

/** The dish's picture for a list; one never drawn is a dark plate. */
export function dishPicHtml(id: string, own: SpriteData | null = null): string {
  const s = own ?? spriteOf(id);
  return imgHtml(up(s ? spriteCanvas(id, s) : plateCanvas()), s ? 'spr' : 'spr dim').replace('<img ', `<img data-pic="${id}" `);
}
/** Asks for the sprites of the dishes shown dark inside `box`, and puts them in. A failed load is asked again next time. */
export async function fillDishPics(box: HTMLElement): Promise<void> {
  const ids = [...new Set([...box.querySelectorAll<HTMLElement>('img.dim[data-pic]')].map(i => i.dataset.pic!))], fresh = ids.filter(id => !asked.has(id));
  if (fresh.length) {
    const got = await dishSprites(fresh).catch(e => { console.warn('sprites not loaded', e); return null; });
    if (got) for (const id of fresh) asked.set(id, got.get(id) ?? null);
  }
  for (const i of box.querySelectorAll<HTMLElement>('img.dim[data-pic]')) if (asked.get(i.dataset.pic!)) i.outerHTML = dishPicHtml(i.dataset.pic!);
}
