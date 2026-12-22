// Which dishes to suggest for exploring. Suggestions only: they never give or change points.

/** Well-known dishes per cuisine, each with the tracked ingredients it needs (generated/ideas.json).
 *  The hand-picked first dishes (data/research/first_dishes.txt) lead each list in order, marked 1. */
export type Ideas = Record<string, [dish: string, ingredients: string[], first?: number][]>;
export interface Idea { cuisine: string; dish: string; have: string[]; need: string[]; first: boolean }

/** More familiar ingredients first, then fewer to buy. */
const score = (i: Idea) => i.have.length * 2 - i.need.length;

/** A cuisine's dishes the player has not cooked: the good introductions in their own order, then
 *  the other well-known dishes, most familiar ingredients first. */
export function ideasFor(all: Ideas, cuisine: string, used: ReadonlySet<string>, cooked: ReadonlySet<string>): Idea[] {
  return (all[cuisine] ?? []).filter(([d]) => !cooked.has(d))
    .map(([dish, ings, first]) => ({ cuisine, dish, have: ings.filter(i => used.has(i)), need: ings.filter(i => !used.has(i)), first: first === 1 }))
    .sort((a, b) => Number(b.first) - Number(a.first) || (a.first ? 0 : score(b) - score(a)));
}

/** Every place's best introduction, the places with the most familiar ingredients first, with neighbours in one part of the world spread out:
 *  each group of three comes from three different regions while there are enough. */
export function voyages(all: Ideas, places: { id: string; region: string }[], used: ReadonlySet<string>, cooked: ReadonlySet<string>): Idea[] {
  const region = new Map(places.map(p => [p.id, p.region]));
  const left = places.map(p => ideasFor(all, p.id, used, cooked)[0]).filter((i): i is Idea => Boolean(i)).sort((a, b) => score(b) - score(a));
  const out: Idea[] = [];
  while (left.length) {
    const group = out.slice(out.length - (out.length % 3)).map(i => region.get(i.cuisine));
    const k = left.findIndex(i => !group.includes(region.get(i.cuisine)));
    out.push(...left.splice(Math.max(0, k), 1));
  }
  return out;
}
