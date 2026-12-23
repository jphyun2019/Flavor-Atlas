// The shop: what coins buy, how many of each, and where a bought thing lives. Everything here is
// looks only. The server runs these rules and saves the result in the player's progress; coins left
// are always the coins the awards paid minus the prices of what is owned.
import { SHOP_MAX, SHOP_PRICE } from './tables.js';

export type ItemId = keyof typeof SHOP_PRICE;
/** A boat or balloon can fly the flag of a land with a star; an animal can live in or off any charted
 *  land. Both can roam instead. The caravan and the train always roam. The rest belong to the chef. */
export type ItemKind = 'boat' | 'animal' | 'travel' | 'home' | 'hat' | 'apron' | 'frame';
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
  { id: 'fox', name: 'Fox', kind: 'animal' },
  { id: 'redpanda', name: 'Red panda', kind: 'animal' },
  { id: 'capybara', name: 'Capybara', kind: 'animal' },
  { id: 'turtles', name: 'Sea turtles', kind: 'animal' },
  { id: 'penguins', name: 'Penguin family', kind: 'animal' },
  { id: 'dolphins', name: 'Dolphins', kind: 'animal' },
  { id: 'cranes', name: 'Flock of cranes', kind: 'animal' },
  { id: 'elephant', name: 'Elephant', kind: 'animal' },
  { id: 'whale', name: 'Whale', kind: 'animal' },
  { id: 'balloon', name: 'Hot air balloon', kind: 'travel' },
  { id: 'caravan', name: 'Camel caravan', kind: 'travel' },
  { id: 'train', name: 'Steam train', kind: 'travel' },
  { id: 'tent', name: 'Tent', kind: 'home' },
  { id: 'cottage', name: 'Cottage', kind: 'home' },
  { id: 'farmhouse', name: 'Farmhouse', kind: 'home' },
  { id: 'bandana', name: 'Bandana', kind: 'hat' },
  { id: 'strawhat', name: 'Straw hat', kind: 'hat' },
  { id: 'beret', name: 'Beret', kind: 'hat' },
  { id: 'toque', name: 'Chef\'s hat', kind: 'hat' },
  { id: 'goldtoque', name: 'Golden hat', kind: 'hat' },
  { id: 'whiteapron', name: 'White apron', kind: 'apron' },
  { id: 'stripeapron', name: 'Striped apron', kind: 'apron' },
  { id: 'denimapron', name: 'Denim apron', kind: 'apron' },
  { id: 'checkapron', name: 'Checked apron', kind: 'apron' },
  { id: 'rope', name: 'Rope frame', kind: 'frame' },
  { id: 'bamboo', name: 'Bamboo frame', kind: 'frame' },
  { id: 'porcelain', name: 'Porcelain frame', kind: 'frame' },
  { id: 'laurel', name: 'Laurel frame', kind: 'frame' },
  { id: 'tomato', name: 'Tomato vine frame', kind: 'frame' },
];
export const itemOf = (id: unknown): (typeof SHOP)[number] | undefined => SHOP.find(i => i.id === id);
export const kindOf = (id: ItemId): ItemKind => itemOf(id)!.kind;
/** Things to wear and homes: one of each to buy, and only one of a kind in use at a time. */
export const single = (kind: ItemKind): boolean => kind === 'home' || kind === 'hat' || kind === 'apron' || kind === 'frame';
export const maxOf = (id: ItemId): number => (single(kindOf(id)) ? 1 : SHOP_MAX);
export const hasFlag = (id: ItemId): boolean => kindOf(id) === 'boat' || id === 'balloon';
/** Homes grow in this order; each one needs the one before it. */
const HOMES: ItemId[] = ['tent', 'cottage', 'farmhouse'];
export const needs = (owned: Owned[], id: ItemId): ItemId | null => { const before = HOMES[HOMES.indexOf(id) - 1]; return before && !countOf(owned, before) ? before : null; };
/** The one of a kind that is in use. */
export const using = (owned: Owned[], kind: ItemKind): ItemId | null => owned.find(o => o.out && kindOf(o.item) === kind)?.item ?? null;

/** One bought thing. Things are never sold, so its place in the list is its number. */
export interface Owned {
  item: ItemId;
  /** The land whose flag it flies or where it lives; null: neither. */
  place: string | null;
  /** False while it is put away or not worn. */
  out: boolean;
}
type Lands = Record<string, { stars: number; points: number }>;

export const spentOn = (owned: Owned[]): number => owned.reduce((t, o) => t + (SHOP_PRICE[o.item] ?? 0), 0);
export const countOf = (owned: Owned[], item: ItemId): number => owned.filter(o => o.item === item).length;

/** Lands an item can go to, best first. */
export function placesFor(item: ItemId, lands: Lands): string[] {
  if (!hasFlag(item) && kindOf(item) !== 'animal') return [];
  const least = hasFlag(item) ? 1 : 0;
  return Object.keys(lands).filter(id => lands[id].stars >= least && lands[id].points > 0)
    .sort((a, b) => lands[b].stars - lands[a].stars || lands[b].points - lands[a].points || (a < b ? -1 : 1));
}

/** `list` with the nth thing in use and any other of its kind put away, for kinds used one at a time. */
const only = (list: Owned[], n: number): Owned[] => (single(kindOf(list[n].item)) && list[n].out ? list.map((o, i) => (i !== n && kindOf(o.item) === kindOf(list[n].item) ? { ...o, out: false } : o)) : list);

/** Buy one more: an animal starts in the best land, the rest without a place, and a home or something to wear is used at once. */
export function buy(owned: Owned[], item: ItemId, coins: number, lands: Lands): { owned: Owned[] } | { no: 'coins' | 'full' | 'needs' } {
  if (countOf(owned, item) >= maxOf(item)) return { no: 'full' };
  if (needs(owned, item)) return { no: 'needs' };
  if (coins < SHOP_PRICE[item]) return { no: 'coins' };
  return { owned: only([...owned, { item, place: kindOf(item) === 'animal' ? placesFor(item, lands)[0] ?? null : null, out: true }], owned.length) };
}

/** Move the nth thing, put it away or bring it out; null when that is not allowed. */
export function arrange(owned: Owned[], n: number, to: { place?: string | null; out?: boolean }, lands: Lands): Owned[] | null {
  const o = owned[n];
  if (!o) return null;
  if (to.place !== undefined && to.place !== null && !placesFor(o.item, lands).includes(to.place)) return null;
  return only(owned.map((x, i) => (i === n ? { ...x, ...(to.place !== undefined ? { place: to.place } : {}), ...(to.out !== undefined ? { out: to.out } : {}) } : x)), n);
}
