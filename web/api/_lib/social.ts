// Public pages: what a visitor may see of a chef, the preview tags for link crawlers, and the picture they show.
import { publicSave, type PublicChef } from '../../src/game/publicSave.js';
import type { PostView } from '../../src/game/publicPost.js';
import { chefCard, countsOf, landAt, possessive, postCard, type CardDish } from './card.js';
import { gridOf } from './spriteGen.js';
import type { CatalogDish, Profile, Store } from './store.js';

const USERNAME = /^[a-z0-9_]{3,20}$/;

export interface Found { id: string; chef: PublicChef; dishes: CatalogDish[] }
/** The chef behind a public map with their approved dishes, or null: unknown, private and not asked yet look the same. */
export async function findChef(s: Store, name: string): Promise<Found | null> {
  const username = name.toLowerCase();
  if (!USERNAME.test(username)) return null;
  const p = await s.profileByUsername(username);
  if (!p || p.visibility !== 'public' || p.hiddenAt || !p.chefName || !p.username) return null;
  return pageOf(s, { ...p, chefName: p.chefName, username: p.username });
}
/** What a visitor gets of a chef. It does not ask who is looking: the caller has (here, or getLook in feed.ts). */
export async function pageOf(s: Store, p: Profile & { chefName: string; username: string }): Promise<Found> {
  const save = await s.progress(p.id);
  const dishes = (await s.dishes(Object.keys(save?.dishes ?? {}))).filter(d => d.status === 'live');
  const home = p.showHome && p.homeX !== null && p.homeY !== null ? landAt(p.homeX, p.homeY) : null;
  return { id: p.id, chef: publicSave(p, save, dishes.map(d => d.id), home), dishes };
}

/** The chef's preview picture. */
export function cardOf({ chef, dishes }: { chef: PublicChef; dishes: CatalogDish[] }): Uint8Array {
  const drawn = dishes.flatMap((d): CardDish[] => { const grid = gridOf(d); return grid ? [{ id: d.id, land: d.cuisines[0], grid }] : []; });
  return chefCard(chef, drawn.sort((a, b) => chef.dishes[b.id].cooks - chef.dishes[a.id].cooks || a.id.localeCompare(b.id)));
}

/** The preview picture of one postcard: the drawn dish on its land, never the photo or the note. */
export function cardOfPost(p: PostView): Uint8Array {
  return postCard({ land: p.dish.land, dish: p.dish.name, chef: p.chef.name, username: p.chef.username, stars: p.stars, grid: gridOf({ id: p.dish.id, sprite: p.dish.sprite } as CatalogDish) });
}

const esc = (t: string) => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
/** The page a link crawler reads. People never get it: they are sent the game itself (vercel.json). */
export function linkPage(c: PublicChef, origin: string, post?: PostView): string {
  const n = countsOf(c), title = esc(post ? `${post.dish.name}, cooked by ${c.chefName}` : possessive(c.chefName)), at = `${c.username}${post ? `/${post.id}` : ''}`, url = `${origin}/@${at}`, about = esc(`${c.rank}, level ${c.level}. ${n.dishes} from ${n.lands}, ${n.stars}.`);
  const tag = (k: string, v: string) => `<meta property="${k}" content="${v}">`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>${title}</title><meta name="description" content="${about}">`
    + tag('og:type', 'website') + tag('og:site_name', 'Flavor Atlas') + tag('og:title', title) + tag('og:description', about) + tag('og:url', url)
    + tag('og:image', `${origin}/api/social/card/${at}.png`) + tag('og:image:width', '1200') + tag('og:image:height', '630') + tag('og:image:alt', title)
    + `<meta name="twitter:card" content="summary_large_image"></head><body><a href="${url}">${title}</a></body></html>`;
}
