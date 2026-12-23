"""Seeds the shared Supabase catalog (cuisines, ingredients, dishes) from the repo's data files, and
optionally a player's imported cooks, through the REST API with the service role key.

    python3 tools/seed.py [--player <auth user uuid>] [--dry-run]

Reads SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY from the environment or
web/.env.local. Safe to run again: catalog rows are upserted, imported cooks are replaced. Spec: docs/superpowers/specs/2026-12-16-accounts-and-saves-design.md
"""
import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.request
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BATCH = 500


def norm(name: str) -> str:
    return re.sub(r'\s+', ' ', name.strip()).lower()


def build(player: str | None) -> dict[str, list[str]]:
    cd = json.loads((ROOT / 'data' / 'cuisine_data.json').read_text())
    sg = json.loads((ROOT / 'data' / 'signatures.json').read_text())

    cuisines = [{'id': c['id'], 'name': c['name'], 'native': c.get('native'), 'region': c['region'], 'size': c['size']}
                for c in cd['cuisines']]
    known = {c['id'] for c in cuisines}

    ings: dict[str, dict] = {}
    for i in sg['ingredients']:
        ings[i['id']] = {'id': i['id'], 'name': i['name'], 'native': i.get('native'), 'native_by': i.get('nativeBy'),
                         'type': i.get('type'), 'cuisines': i.get('cuisines', [])}
    for i in cd['ingredients']:
        ings.setdefault(i['id'], {'id': i['id'], 'name': i['name'], 'native': i.get('native'), 'native_by': None,
                                  'type': i.get('type'), 'cuisines': []})
    for i in json.loads((ROOT / 'data' / 'extra_ingredients.json').read_text()):
        ings.setdefault(i['id'], {'id': i['id'], 'name': i['name'], 'native': i.get('native') or None,
                                  'native_by': i.get('nativeBy') or None, 'type': i.get('type'),
                                  'cuisines': i.get('cuisines', [])})
    # hand-written ingredient lists (tools/merge_dish_facts.py); Jonny's own dishes keep their flavors below
    dish_ings = json.loads((ROOT / 'data' / 'dish_ingredients.json').read_text())

    dish_also = json.loads((ROOT / 'data' / 'dish_also.json').read_text())

    dishes: dict[str, dict] = {}
    for cid, c in sg['cuisines'].items():
        if cid not in known:
            sys.exit(f'signatures.json cuisine {cid} is not in cuisine_data.json')
        for d in c['dishes']:
            if d['id'] in dishes:
                dishes[d['id']]['cuisines'].append(cid)
                continue
            dishes[d['id']] = {'id': d['id'], 'name': d['name'], 'native': d.get('native'), 'roman': d.get('roman'),
                               'cuisines': [cid], 'category': d.get('category'), 'tier': d.get('tier'),
                               'rarity': d.get('rarity'), 'abroad': bool(d.get('abroad')), 'links': d.get('links'),
                               'ingredients': dish_ings.get(d['id'], []), 'also': dish_also.get(d['id'], [])}
    for r in dishes.values():
        bad = [i for i in r['ingredients'] if i not in ings]
        if bad:
            sys.exit(f"dish {r['id']} uses unknown ingredients {bad}")
    for d in cd['dishes']:
        row = dishes.get(d['id'])
        if row is None:
            if d['id'] not in sg['offList']:
                sys.exit(f"dish {d['id']} is neither a signature dish nor off-list")
            row = dishes[d['id']] = {'id': d['id'], 'name': d['name'], 'native': d.get('native'), 'roman': d.get('roman'),
                                     'cuisines': [d['cuisine']], 'abroad': False}
        elif row['cuisines'][0] != d['cuisine']:
            row['cuisines'].remove(d['cuisine']) if d['cuisine'] in row['cuisines'] else None
            row['cuisines'].insert(0, d['cuisine'])
        bad = [f for f in d.get('flavors', []) if f not in ings]
        if bad:
            sys.exit(f"dish {d['id']} uses unknown ingredients {bad}")
        row.update({'english': d.get('english'), 'note': d.get('note'), 'ingredients': d.get('flavors', []),
                    'lineage': d.get('lineage', []), 'lineage_type': d.get('lineageType'),
                    'lineage_note': d.get('lineageNote'), 'also': d.get('also', [])})
        if d.get('category'):  # dishes outside the researched lists carry their own
            row['category'] = d['category']

    for kind, rows, key in (('ingredient', ings.values(), lambda r: norm(r['name'])),
                            ('dish', dishes.values(), lambda r: (norm(r['name']), r['cuisines'][0]))):
        seen: dict = {}
        for r in rows:
            k = key(r)
            if k in seen:
                sys.exit(f'duplicate {kind} name {k}: {seen[k]} and {r["id"]}')
            seen[k] = r['id']

    # Dishes drawn by hand in web/src/sprite/hand.ts keep that sprite; the AI never redraws them for players.
    src = (ROOT / 'web' / 'src' / 'sprite' / 'hand.ts').read_text()
    block = src[src.index('const DA={'):]
    block = block[:block.index('\n};')]
    handmade = set(re.findall(r'^ ([a-z0-9_]+)\(g,R\)', block, re.M))
    missing = handmade - dishes.keys()
    if missing:
        sys.exit(f'hand sprites for unknown dishes {sorted(missing)}')
    alias_file = ROOT / 'data' / 'aliases.json'
    aliases = json.loads(alias_file.read_text()) if alias_file.exists() else {}
    # Every row in one upsert must carry the same keys, so aliases go on all rows or none; sprites are
    # patched separately so a reseed never clears a sprite a player picked.
    if alias_file.exists():
        for r in dishes.values():
            r['aliases'] = aliases.get(r['id'], [])

    files = {
        'cuisines': cuisines,
        'ingredients': list(ings.values()),
        'dishes': [{'ingredients': [], 'lineage': [], 'also': [], 'english': None, 'note': None, 'lineage_type': None,
                    'lineage_note': None, 'category': None, 'tier': None, 'rarity': None, 'links': None, **r}
                   for r in dishes.values()],
    }
    files['handmade'] = sorted(handmade)
    if player:
        uuid.UUID(player)
        files['cooks'] = [{'player': player, 'dish': d['id'], 'imported': True}
                          for d in cd['dishes'] for _ in range(d['count'])]
    print(f'cuisines {len(cuisines)}, ingredients {len(ings)}, dishes {len(dishes)}'
          + (f", imported cooks {sum(d['count'] for d in cd['dishes'])}" if player else ''))
    return files


def request(method: str, path: str, body=None, prefer: str = ''):
    url, key = os.environ.get('SUPABASE_URL'), os.environ.get('SUPABASE_SERVICE_ROLE_KEY')
    if not url or not key:
        sys.exit('set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (for example in web/.env.local)')
    data = None if body is None else json.dumps(body, ensure_ascii=False).encode()
    req = urllib.request.Request(f"{url.rstrip('/')}/rest/v1/{path}", data=data, method=method, headers={
        'apikey': key, 'Authorization': f'Bearer {key}', 'Content-Type': 'application/json',
        **({'Prefer': prefer} if prefer else {})})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status
    except urllib.error.HTTPError as e:
        sys.exit(f'{method} {path}: {e.code} {e.read().decode()[:500]}')


def load_env():
    env = ROOT / 'web' / '.env.local'
    if env.exists():
        for line in env.read_text().splitlines():
            m = re.match(r'\s*([A-Z_]+)\s*=\s*(.*)\s*$', line)
            if m:
                os.environ.setdefault(m[1], m[2].strip('"\''))
    os.environ.setdefault('SUPABASE_URL', os.environ.get('VITE_SUPABASE_URL', ''))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--player', help="auth user id whose imported cooks to (re)write from cuisine_data.json counts")
    ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args()
    data = build(a.player)
    if a.dry_run:
        return
    load_env()
    for table in ('cuisines', 'ingredients', 'dishes'):
        rows = data[table]
        for i in range(0, len(rows), BATCH):
            request('POST', f'{table}?on_conflict=id', rows[i:i + BATCH], 'resolution=merge-duplicates,return=minimal')
        print(f'upserted {len(rows)} {table}')
    ids = ','.join(data['handmade'])
    request('PATCH', f'dishes?id=in.({ids})', {'sprite': {'v': 0, 'handmade': True}}, 'return=minimal')
    print(f"marked {len(data['handmade'])} hand-drawn sprites")
    if a.player:
        request('DELETE', f'cooks?player=eq.{a.player}&imported=is.true', prefer='return=minimal')
        request('POST', 'cooks', data['cooks'], 'return=minimal')
        print(f"wrote {len(data['cooks'])} imported cooks; now call POST /api/admin/recompute")


if __name__ == '__main__':
    main()
