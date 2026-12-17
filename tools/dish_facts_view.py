"""Prints one cuisine's dishes and pantry compactly, for writing data/research/dish_facts/<cuisine>.txt.
  python3 tools/dish_facts_view.py korean"""
import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sg = json.loads((ROOT / 'data/signatures.json').read_text())
cd = json.loads((ROOT / 'data/cuisine_data.json').read_text())
mine = {d['id']: d.get('flavors', []) for d in cd['dishes']}
done = set()
for f in (ROOT / 'data/research/dish_facts').glob('*.txt'):
    if f.stem != sys.argv[1]:
        done |= {l.split('|')[0] for l in f.read_text().splitlines() if '|' in l}
c = sg['cuisines'][sys.argv[1]]
print('pantry:', ' '.join(p['id'] for p in c['pantry']))
for d in c['dishes']:
    if d['id'] in done:
        continue  # shared dish, written under another cuisine
    extra = f" [has: {' '.join(mine[d['id']])}]" if d['id'] in mine else ''
    print(f"{d['id']}|{d['name']}|{d.get('native') or ''} {d.get('roman') or ''}|{d.get('category')}{extra}")
