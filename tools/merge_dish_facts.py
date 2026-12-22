"""Merges the hand-written dish facts (data/research/dish_facts/<cuisine>.txt) into
data/dish_ingredients.json, data/aliases.json and data/dish_also.json. Ingredient ids must be known: signatures.json,
cuisine_data.json, or data/extra_ingredients.json (pantry ingredients added after the research, kept
apart so a signatures rebuild cannot drop them).

Line format: <dish id>|<ingredient ids, space separated; "=" keeps the dish's existing list>|<aliases; separated>[|<what else is in it; separated>]
The optional last field names the untracked rest of the dish (meat, starch, vegetables) for its "Also in it" line.
  python3 tools/merge_dish_facts.py          check and write
  python3 tools/merge_dish_facts.py --check  check only"""
import json, re, sys, unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FACTS = ROOT / 'data/research/dish_facts'
MAX_ALIASES = 10


def norm(s: str) -> str:
    s = unicodedata.normalize('NFKD', s)
    s = ''.join(c for c in s if not unicodedata.combining(c)).lower()
    return re.sub(r'[^\w]|_', '', s)


# The same rule as web/src/game/also.ts: "also in it" never repeats one of the dish's own ingredients.
FORM = set('fresh melted softened salted unsalted grated shredded chopped sliced minced toasted roasted extra virgin '
           'juice zest wedge slice leaf'.split())
SAME = {'clarified butter': 'ghee', 'tahini': 'sesame paste', 'coriander leaf': 'cilantro', 'green chili': 'chili',
        'red chili': 'chili', 'long green chili': 'chili', 'large green chili': 'chili', 'chili pepper': 'chili',
        'spring onion': 'scallion', 'green onion': 'scallion'}


def key(s: str) -> str:
    s = re.sub(r"[^\w' ]", ' ', re.sub(r'\(.*?\)', ' ', s.lower()).replace('_', ' '))
    words = ['chili' if w in ('chilies', 'chiles', 'chile') else 'leaf' if w == 'leaves'
             else w[:-1] if len(w) > 3 and w.endswith('s') and not w.endswith('ss') else w for w in s.split()]
    full = ' '.join(words)
    if full in SAME:
        return SAME[full]
    kept = ' '.join(w for w in words if w not in FORM) or full
    return SAME.get(kept, kept)


def repeats(rest: list[str], names: list[str]) -> list[str]:
    has = {key(n) for n in names}
    return [a for a in rest if key(a) in has or any(key(p) in has for p in re.split(r' (?:or|and) ', a))]


sg = json.loads((ROOT / 'data/signatures.json').read_text())
cd = json.loads((ROOT / 'data/cuisine_data.json').read_text())
new_ings = json.loads((ROOT / 'data/extra_ingredients.json').read_text())
known_ings = {i['id'] for i in sg['ingredients']} | {i['id'] for i in cd['ingredients']} | {i['id'] for i in new_ings}

ing_names = {i['id']: i['name'] for i in [*sg['ingredients'], *cd['ingredients'], *new_ings]}

dishes = {}
for cid, c in sg['cuisines'].items():
    for d in c['dishes']:
        dishes.setdefault(d['id'], d)
mine = {d['id']: d.get('flavors', []) for d in cd['dishes']}
owner = {}
for d in dishes.values():
    for n in (d['name'], d.get('roman')):
        if n:
            owner.setdefault(norm(n), d['id'])

errors, ingredients, aliases, also, seen = [], {}, {}, {}, set()
for f in sorted(FACTS.glob('*.txt')):
    for n, line in enumerate(f.read_text().splitlines(), 1):
        if not line.strip():
            continue
        parts = line.split('|')
        if len(parts) not in (3, 4):
            errors.append(f'{f.name}:{n} needs 3 or 4 fields'); continue
        did, ings, als, rest = (p.strip() for p in [*parts, ''][:4])
        if did not in dishes:
            errors.append(f'{f.name}:{n} unknown dish {did}'); continue
        if did in seen:
            errors.append(f'{f.name}:{n} {did} written twice'); continue
        seen.add(did)
        if ings == '=':
            if did not in mine:
                errors.append(f'{f.name}:{n} {did} has no existing list to keep')
        else:
            ids = ings.split()
            bad = [i for i in ids if i not in known_ings]
            if bad:
                errors.append(f'{f.name}:{n} {did} unknown ingredients {bad}')
            ingredients[did] = list(dict.fromkeys(ids))
        if rest:
            also[did] = [a.strip() for a in rest.split(';') if a.strip()]
            own_ings = ingredients.get(did, mine.get(did, []))
            twice = repeats(also[did], [n for i in own_ings if i in known_ings for n in (i, ing_names[i])])
            if twice:
                errors.append(f'{f.name}:{n} {did} repeats its own ingredients in "also in it": {twice}')
        out, keys = [], set()
        own = {norm(dishes[did]['name']), norm(dishes[did].get('roman') or '')}
        for a in als.split(';'):
            a = a.strip().lower()
            k = norm(a)
            if not k or k in own or k in keys:
                continue
            if owner.get(k, did) != did:
                continue  # another dish's name: would mislead search
            keys.add(k); out.append(a)
        if out:
            aliases[did] = out[:MAX_ALIASES]

for d in cd['dishes']:
    twice = repeats(d.get('also', []), [n for i in d.get('flavors', []) if i in known_ings for n in (i, ing_names[i])])
    if twice:
        errors.append(f'cuisine_data.json {d["id"]} repeats its own ingredients in "also in it": {twice}')

missing = [d for d in dishes if d not in seen]
for e in errors:
    print(e)
print(f'{len(seen)} of {len(dishes)} dishes written, {len(ingredients)} ingredient lists, {len(aliases)} alias lists, '
      f'{len(missing)} missing, {len(new_ings)} extra ingredients')
if errors:
    sys.exit(1)
if '--check' in sys.argv:
    sys.exit(0)

(ROOT / 'data/dish_ingredients.json').write_text(json.dumps(dict(sorted(ingredients.items())), ensure_ascii=False, indent=0) + '\n')
(ROOT / 'data/aliases.json').write_text(json.dumps(dict(sorted(aliases.items())), ensure_ascii=False, indent=0) + '\n')
(ROOT / 'data/dish_also.json').write_text(json.dumps(dict(sorted(also.items())), ensure_ascii=False, indent=0) + '\n')
print('wrote data/dish_ingredients.json, data/aliases.json, data/dish_also.json')
