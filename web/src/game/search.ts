// Dish search for the "Cooked it" box: names, aliases, native and romanized names, with typo
// tolerance that grows with the query's length (after Krillion's autocorrect). Suggestions are only
// offered; the player always taps one, nothing is auto-selected.

/** A dex row: [id, name, native, roman, rarity, category, aliases?]. */
export type DexRow = [string, string, string, string, string, string, string[]?];
export interface Dex { cuisines: Record<string, { dishes: DexRow[] }> }
export interface PlayerDish { id: string; name: string; native: string | null; roman: string | null; aliases: string[] }

export interface Hit { id: string; score: number; via: 'exact' | 'prefix' | 'words' | 'typo' | 'native' }

interface Entry { id: string; keys: string[]; words: string[][]; natives: string[]; len: number }
export interface SearchIndex { entries: Entry[] }

const NON_ASCII = /[^\x00-\x7f]/;

/** Lower case, accents and punctuation removed, a leading "the" and a plural ending dropped. */
export function norm(s: string): string {
  let n = s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/^the\s+/, '');
  n = n.replace(/[^\p{L}\p{N}]/gu, '');
  // plurals: "dishes" -> "dish", "crepes" -> "crepe", "noodles" -> "noodle"
  if (n.length > 4 && /(s|x|z|ch|sh)es$/.test(n)) n = n.slice(0, -2);
  else if (n.length > 3 && n.endsWith('s') && !n.endsWith('ss')) n = n.slice(0, -1);
  return n;
}
const wordsOf = (s: string) => s.split(/[\s\-_/]+/).map(norm).filter(Boolean);
const tight = (s: string) => s.normalize('NFC').replace(/\s+/g, '');

export function buildIndex(dex: Dex, extra: PlayerDish[] = []): SearchIndex {
  const seen = new Map<string, Entry>();
  const add = (id: string, name: string, native: string | null, roman: string | null, aliases: string[]) => {
    if (seen.has(id)) return;
    const texts = [name, roman ?? '', ...aliases].filter(Boolean);
    seen.set(id, {
      id, keys: [...new Set(texts.map(norm).filter(Boolean))], words: texts.map(wordsOf),
      natives: native && NON_ASCII.test(native) ? [tight(native)] : [], len: norm(name).length,
    });
  };
  for (const c of Object.values(dex.cuisines)) for (const [id, name, native, roman, , , aliases] of c.dishes) add(id, name, native, roman, aliases ?? []);
  for (const d of extra) add(d.id, d.name, d.native, d.roman, d.aliases);
  return { entries: [...seen.values()] };
}

/** Damerau-Levenshtein (optimal string alignment) distance, or max + 1 once it exceeds max. */
function dist(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2: number[] = [], prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
      best = Math.min(best, v);
    }
    if (best > max) return max + 1;
    prev2 = prev; prev = cur;
  }
  return prev[b.length];
}
/** Typos allowed for a normalized query of this length: none up to 4 letters, 1 up to 7, then 2. */
export const typoAllowance = (n: number) => (n <= 4 ? 0 : n <= 7 ? 1 : 2);

export function search(index: SearchIndex, q: string, limit = 6): Hit[] {
  const best = new Map<string, Hit>();
  const offer = (h: Hit) => { const o = best.get(h.id); if (!o || h.score > o.score) best.set(h.id, h); };
  if (NON_ASCII.test(q) && !/[a-z]/i.test(q)) {
    const t = tight(q);
    if (!t) return [];
    for (const e of index.entries) for (const n of e.natives) {
      if (n === t) offer({ id: e.id, score: 100, via: 'native' });
      else if (n.startsWith(t)) offer({ id: e.id, score: 90 - (n.length - t.length) * 0.1, via: 'native' });
    }
  } else {
    const nq = norm(q), qw = wordsOf(q);
    if (!nq) return [];
    const allow = typoAllowance(nq.length);
    for (const e of index.entries) {
      for (const k of e.keys) {
        if (k === nq) offer({ id: e.id, score: 100, via: 'exact' });
        else if (k.startsWith(nq)) offer({ id: e.id, score: 80 - (k.length - nq.length) * 0.1, via: 'prefix' });
        else if (allow) {
          const d = dist(nq, k, allow);
          if (d <= allow) offer({ id: e.id, score: 50 - d * 10 - Math.abs(k.length - nq.length) * 0.1, via: 'typo' });
        }
      }
      if (qw.length > 1 && e.words.some(ws => qw.every(w => w.length >= 2 && ws.some(x => x.startsWith(w))))) {
        offer({ id: e.id, score: 60 - e.len * 0.01, via: 'words' });
      }
    }
  }
  return [...best.values()].sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)).slice(0, limit);
}
