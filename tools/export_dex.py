"""Compact signature lists for the site's dish book and pantry -> web/src/generated/dex.json.

Per cuisine: its signature dishes as [id, name, native, roman, rarity, category, aliases?] in list order,
the cooked-dish matches (cuisine_data id -> signature id), and its typical pantry as ingredient ids.
Ingredients (shared across cuisines) as id -> [name, native, type], merged from the research parts.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sig = json.loads((ROOT / 'data/signatures.json').read_text())['cuisines']
ings = {}
for part in sorted((ROOT / 'data/research/parts').glob('*.json')):
    doc = json.loads(part.read_text())
    # a part holds one cuisine at the top level, or several under 'cuisines'
    for c in ([doc] if 'pantry' in doc else list(doc.get('cuisines', {}).values())):
        for p in c.get('pantry', []):
            ings.setdefault(p['id'], [p.get('name', p['id']), p.get('native', ''), p.get('type', 'other')])
for i in json.loads((ROOT / 'data/cuisine_data.json').read_text())['ingredients']:
    ings[i['id']] = [i['name'], i.get('native', ''), i.get('type', 'other')]
# pantry ingredients added after the research (tools/merge_dish_facts.py), with the cuisines that use them
extra = json.loads((ROOT / 'data/extra_ingredients.json').read_text())
for i in extra:
    ings.setdefault(i['id'], [i['name'], i.get('native', ''), i.get('type', 'other')])

# other names for search (hand-written, tools/merge_dish_facts.py), as a 7th field when present
alias_file = ROOT / 'data/aliases.json'
aliases = json.loads(alias_file.read_text()) if alias_file.exists() else {}


def row(d):
    base = [d['id'], d['name'], d.get('native', ''), d.get('roman', ''), d.get('rarity', 'common'), d.get('category', 'other')]
    return base + ([aliases[d['id']]] if d['id'] in aliases else [])


out = {'cuisines': {}, 'ingredients': ings}
for cid, c in sig.items():
    out['cuisines'][cid] = {
        'dishes': [row(d) for d in c['dishes']],
        'matches': c.get('matches', {}),
        'pantry': [p['id'] for p in c['pantry']] + [i['id'] for i in extra if cid in i['cuisines']
                                                    and i['id'] not in {p['id'] for p in c['pantry']}],
    }
MERGED_TYPE = {'sesame_seeds': 'nut', 'curry_leaves': 'herb', 'pul_biber': 'spice'}
# ids merged after the research (near-duplicates) have no part entry: name them from the id
for c in sig.values():
    for p in c['pantry']:
        if p['id'] not in ings:
            ings[p['id']] = [p['id'].replace('_', ' ').capitalize(), p.get('native', ''), MERGED_TYPE.get(p['id'], 'other')]
            print('named from id:', p['id'])
dest = ROOT / 'web/src/generated/dex.json'
dest.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))

# the travel page suggests well-known dishes, showpieces left out: per cuisine [id, tracked ingredients, 1?].
# The hand-picked first dishes come first, in their own order and marked 1; the other core dishes follow.
dish_ings = json.loads((ROOT / 'data/dish_ingredients.json').read_text())
first = {}
for line in (ROOT / 'data/research/first_dishes.txt').read_text().splitlines():
    if line and not line.startswith('#'):
        cid, ids = line.split('|')
        first[cid] = ids.split()
ideas = {}
for cid, c in sig.items():
    ids = {d['id'] for d in c['dishes']}
    picks = first.get(cid, [])
    if len(picks) < 3 or len(set(picks)) < len(picks) or not ids.issuperset(picks):
        raise SystemExit(f'first_dishes.txt, {cid}: needs 3 or more different dishes from its list; unknown: {set(picks) - ids}')
    rest = [d['id'] for d in c['dishes'] if d.get('tier') == 'core' and d.get('rarity') != 'legendary' and d['id'] not in picks]
    ideas[cid] = [[d, dish_ings.get(d, []), 1] for d in picks] + [[d, dish_ings.get(d, [])] for d in rest]
(ROOT / 'web/src/generated/ideas.json').write_text(json.dumps(ideas, ensure_ascii=False, separators=(',', ':')))

# what the quest picker needs (web/src/game/quests.ts), as a module so the server can import it too
cuisine_rows = json.loads((ROOT / 'data/cuisine_data.json').read_text())['cuisines']
region = {c['id']: c['region'] for c in cuisine_rows}
QUEST_KINDS = ['soup', 'stew', 'noodle', 'rice', 'dumpling', 'grill', 'fried', 'braise']
kinds, rare, uses = {}, {}, {}
listed = {cid: len(c['dishes']) for cid, c in sig.items()}
for cid, c in sig.items():
    rare[cid] = sum(d.get('rarity') in ('rare', 'legendary') for d in c['dishes'])
    for d in c['dishes']:
        if d.get('category') in QUEST_KINDS:
            kinds.setdefault(region[cid], {}).setdefault(d['category'], set()).add(d['id'])
    for d in first[cid]:
        for i in dish_ings.get(d, []):
            uses[i] = uses.get(i, 0) + 1
# ingredients worth a "use it for the first time" quest: in 3 or more first dishes and possible to buy
HARD_TO_FIND = {'lamb_tail_fat', 'niter_kibbeh', 'gravy'}
quest_ings = sorted(i for i, n in uses.items() if n >= 3 and i not in HARD_TO_FIND)
ts = ['// Made by tools/export_dex.py (npm run dex); do not edit. What the quest picker needs to know.',
      f'export const REGION: Record<string, string> = {json.dumps(region)};',
      '/** Dish kinds with at least 8 listed dishes in a part of the world. */',
      f"export const KINDS: Record<string, string[]> = {json.dumps({r: [k for k in QUEST_KINDS if len(v.get(k, ())) >= 8] for r, v in kinds.items()})};",
      '/** How many rare and legendary dishes each cuisine lists. */',
      f'export const RARE: Record<string, number> = {json.dumps(rare)};',
      '/** How many dishes each cuisine lists. */',
      f'export const LISTED: Record<string, number> = {json.dumps(listed)};',
      '/** Ingredients that several good first dishes use. */',
      f'export const FIRST_USES: string[] = {json.dumps(quest_ings)};']
(ROOT / 'web/src/game/questbook.ts').write_text('\n'.join(ts) + '\n')
print(f"web/src/generated/ideas.json: {sum(map(len, ideas.values()))} dishes")
print(f'{dest.relative_to(ROOT)}: {len(out["cuisines"])} cuisines, '
      f'{sum(len(c["dishes"]) for c in out["cuisines"].values())} dishes, {len(ings)} ingredients, '
      f'{dest.stat().st_size // 1024} KB')
