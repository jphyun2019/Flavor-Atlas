// The shop: what coins buy, how many of each, and where a bought thing lives. Everything here is
// looks only. The server runs these rules and saves the result in the player's progress; coins left
// are always the coins the awards paid minus the prices of what is owned.
import { SHOP_MAX, SHOP_PRICE } from './tables.js';

export type ItemId = keyof typeof SHOP_PRICE;
/** A boat can fly the flag of a land with a star; an animal can live in or off any charted land. Both can roam. */
export type ItemKind = 'boat' | 'animal';
export const SHOP: { id: ItemId; name: string; kind: ItemKind }[] = [
  { id: 'sampan', name: 'Sampan', kind: 'boat' },
  { id: 'longtail', name: 'Market longtail', kind: 'boat' },
  { id: 'outrigger', name: 'Outrigger canoe', kind: 'boat' },
  { id: 'trawler', name: 'Fishing trawler', kind: 'boat' },
  { id: 'gondola', name: 'Gondola', kind: 'boat' },
  { id: 'reedboat', name: 'Reed boat', kind: 'boat' },
  { id: 'junk', name: 'Junk with red sails', kind: 'boat' },
  { id: 'dhow', name: 'Dhow', kind: 'boat' },
  { id: 'longship', name: 'Viking longship', kind: 'boat' },
  { id: 'dragonboat', name: 'Dragon boat', kind: 'boat' },
  { id: 'steamer', name: 'Paddle steamer', kind: 'boat' },
  { id: 'turtleship', name: 'Turtle ship', kind: 'boat' },
  { id: 'cat', name: 'Wandering cat', kind: 'animal' },
  { id: 'dog', name: 'Wandering dog', kind: 'animal' },
  { id: 'turtles', name: 'Sea turtles', kind: 'animal' },
  { id: 'cranes', name: 'Flock of cranes', kind: 'animal' },
  { id: 'whale', name: 'Whale', kind: 'animal' },
];
export const itemOf = (id: unknown): (typeof SHOP)[number] | undefined => SHOP.find(i => i.id === id);
export const kindOf = (id: ItemId): ItemKind => itemOf(id)!.kind;

/** One bought thing. Things are never sold, so its place in the list is its number. */
export interface Owned {
  item: ItemId;
  /** The land whose flag a boat flies or where an animal lives; null: no flag, or no home, and it roams. */
  place: string | null;
  /** False while it is put away. */
  out: boolean;
}
type Lands = Record<string, { stars: number; points: number }>;

export const spentOn = (owned: Owned[]): number => owned.reduce((t, o) => t + (SHOP_PRICE[o.item] ?? 0), 0);
export const countOf = (owned: Owned[], item: ItemId): number => owned.filter(o => o.item === item).length;

/** Lands an item can go to, best first. */
export function placesFor(item: ItemId, lands: Lands): string[] {
  const least = kindOf(item) === 'boat' ? 1 : 0;
  return Object.keys(lands).filter(id => lands[id].stars >= least && lands[id].points > 0)
    .sort((a, b) => lands[b].stars - lands[a].stars || lands[b].points - lands[a].points || (a < b ? -1 : 1));
}

/** Buy one more: a boat starts without a flag, an animal in the best land. */
export function buy(owned: Owned[], item: ItemId, coins: number, lands: Lands): { owned: Owned[] } | { no: 'coins' | 'full' } {
  if (countOf(owned, item) >= SHOP_MAX) return { no: 'full' };
  if (coins < SHOP_PRICE[item]) return { no: 'coins' };
  return { owned: [...owned, { item, place: kindOf(item) === 'boat' ? null : placesFor(item, lands)[0] ?? null, out: true }] };
}

/** Move the nth thing or put it away; null when that is not allowed. */
export function arrange(owned: Owned[], n: number, to: { place?: string | null; out?: boolean }, lands: Lands): Owned[] | null {
  const o = owned[n];
  if (!o) return null;
  if (to.place !== undefined && to.place !== null && !placesFor(o.item, lands).includes(to.place)) return null;
  return owned.map((x, i) => (i === n ? { ...x, ...(to.place !== undefined ? { place: to.place } : {}), ...(to.out !== undefined ? { out: to.out } : {}) } : x));
}
