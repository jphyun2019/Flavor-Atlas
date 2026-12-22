// Keeps a dish's "Also in it" words from repeating its own pantry ingredients ("butter" next to the
// Butter jar). tools/merge_dish_facts.py applies the same rule to the hand-written lists.

/** Words that change how an ingredient is cut or kept, not what it is. */
const FORM = new Set(['fresh', 'melted', 'softened', 'salted', 'unsalted', 'grated', 'shredded', 'chopped', 'sliced', 'minced',
  'toasted', 'roasted', 'extra', 'virgin', 'juice', 'zest', 'wedge', 'slice', 'leaf']);
/** Other names for a pantry ingredient, after the form words are gone. */
const SAME: Record<string, string> = {
  'clarified butter': 'ghee', tahini: 'sesame paste', 'coriander leaf': 'cilantro', 'green chili': 'chili', 'red chili': 'chili',
  'long green chili': 'chili', 'large green chili': 'chili', 'chili pepper': 'chili', 'spring onion': 'scallion', 'green onion': 'scallion',
};

function key(s: string): string {
  const words = s.toLowerCase().replace(/\(.*?\)/g, ' ').replace(/_/g, ' ').replace(/[^\p{L}\p{N}' ]/gu, ' ').split(/\s+/).filter(Boolean)
    .map(w => (w === 'chilies' || w === 'chiles' || w === 'chile' ? 'chili' : w === 'leaves' ? 'leaf' : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
  const all = words.join(' ');
  if (SAME[all]) return SAME[all];
  const kept = words.filter(w => !FORM.has(w)).join(' ') || all;
  return SAME[kept] ?? kept;
}

/** `also` without anything the dish's pantry ingredients already say; "butter or oil" keeps "oil". */
export function withoutRepeats(also: string[], ingredients: string[]): string[] {
  const has = new Set(ingredients.map(key));
  const seen = new Set<string>(), out: string[] = [];
  for (const item of also) {
    if (has.has(key(item))) continue;
    const parts = item.split(/ (?:or|and) /), left = parts.filter(p => !has.has(key(p)));
    const kept = left.length === parts.length ? item : left.join(item.includes(' or ') ? ' or ' : ' and ');
    if (!kept || seen.has(key(kept))) continue;
    seen.add(key(kept)); out.push(kept);
  }
  return out;
}
