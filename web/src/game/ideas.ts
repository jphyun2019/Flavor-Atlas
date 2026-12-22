// Which dishes to suggest for exploring. Suggestions only: they never give or change points.

/** Well-known dishes per cuisine, each with the tracked ingredients it needs (generated/ideas.json). */
export type Ideas = Record<string, [dish: string, ingredients: string[]][]>;
export interface Idea { cuisine: string; dish: string; have: string[]; need: string[] }

/** More familiar ingredients first, then fewer to buy; a dish with nothing in common comes last. */
const score = (i: Idea) => (i.have.length ? i.have.length * 2 - i.need.length : -100 - i.need.length);

/** A cuisine's dishes the player has not cooked, easiest to start with first. */
export function ideasFor(all: Ideas, cuisine: string, used: ReadonlySet<string>, cooked: ReadonlySet<string>): Idea[] {
  return (all[cuisine] ?? []).filter(([d]) => !cooked.has(d))
    .map(([dish, ings]) => ({ cuisine, dish, have: ings.filter(i => used.has(i)), need: ings.filter(i => !used.has(i)) }))
    .sort((a, b) => score(b) - score(a));
}

/** Every place's best dish, easiest first, with neighbours in one part of the world spread out:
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
