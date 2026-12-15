"""Apply the approved link proposals (data/research/links/*.json) to the part files.

usage: python3 tools/apply_links.py

Run once: it rewrites data/research/parts/*.json and data/cuisine_data.json in place, following
data/research/_brief/LINKS.md. Approved by Jonny on 2026-12-15 (all proposals as shown in the
dish list page, plus plain-text origins for cuisines the game does not have).
"""
import json, glob, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *a: os.path.join(ROOT, *a)

# load part files, keeping their shape for write-back
files, E = {}, {}
for path in sorted(glob.glob(P('data/research/parts/*.json'))):
    R = json.load(open(path))
    files[path] = R
    for k, v in (R['cuisines'].items() if 'cuisines' in R else [(R['cuisine'], R)]):
        E[k] = v
D = json.load(open(P('data/cuisine_data.json')))
CUISINES = {c['id'] for c in D['cuisines']}


def where(did):
    return [c for c, e in E.items() if any(d['id'] == did for d in e['dishes'])]


def dish(c, did):
    return next((d for d in E[c]['dishes'] if d['id'] == did), None)


def src_idx(c, urls):
    s = E[c]['sources']
    out = []
    for u in urls or []:
        if u not in s:
            s.append(u)
        out.append(s.index(u))
    return out


def add_link(c, did, typ, to_c, to_d, note, urls, origin=None):
    d = dish(c, did)
    assert d, (c, did)
    if to_d and to_c and to_d not in [x['id'] for x in E[to_c]['dishes']]:
        to_d = None
    L = d.setdefault('links', [])
    if any(l['type'] == typ and l['cuisine'] == to_c and (to_c or l.get('origin') == origin) for l in L):
        return
    l = {'type': typ, 'cuisine': to_c, 'dish': to_d, 'note': note or None, 'src': src_idx(c, urls)}
    if origin:
        l['origin'] = origin
    L.append(l)


def drop(c, did, alias_to=None):
    e = E[c]
    d = dish(c, did)
    if not d:
        return
    e['dishes'] = [x for x in e['dishes'] if x['id'] != did]
    for k, v in list(e['matches'].items()):
        if v == did:
            e['matches'][k] = alias_to
    if alias_to:
        keep = dish(c, alias_to)
        al = keep.setdefault('aliases', [])
        if d['name'] not in al and d['name'] != keep['name']:
            al.append(d['name'])
    # repoint links elsewhere that named the dropped dish
    for e2 in E.values():
        for x in e2['dishes']:
            for l in x.get('links', []):
                if l.get('dish') == did and l.get('cuisine') == c:
                    l['dish'] = alias_to


def rename(c, old, new):
    d = dish(c, old)
    if not d or old == new:
        return
    d['id'] = new
    for k, v in E[c]['matches'].items():
        if v == old:
            E[c]['matches'][k] = new
    for e2 in E.values():
        for x in e2['dishes']:
            for l in x.get('links', []):
                if l.get('dish') == old:
                    l['dish'] = new


ORIGIN = {'perkedel': 'Dutch', 'selat_solo': 'Dutch', 'bistik_jawa': 'Dutch', 'semur_daging': 'Dutch',
          'lontong_cap_go_meh': 'Chinese Indonesian (Peranakan)'}

props = [json.load(open(f)) for f in sorted(glob.glob(P('data/research/links/*.json'))) if '_shared' not in f]
K = json.load(open(P('data/research/links/_shared_and_lineage.json')))

# 1. new dishes
for g in props:
    for a in g['add']:
        c, e = a['cuisine'], dict(a['entry'])
        if dish(c, e['id']):
            continue
        e['src'] = src_idx(c, e['src'])
        E[c]['dishes'].append(e)
        E[c]['notes'].append(f'Scope: {e["id"]} added in the 2026-12-15 links review (fusion or descended dish).')

# 2. links on dishes (existing and new)
def apply_link(c, did, l):
    tcs = l.get('to_cuisines') or []
    tcs = [t for t in tcs if t in CUISINES and t != c]
    if not tcs:
        o = ORIGIN.get(did)
        if o:
            add_link(c, did, l['type'], None, None, l.get('note'), l.get('src'), origin=o)
        return
    for t in tcs:
        add_link(c, did, l['type'], t, l.get('to_dish'), l.get('note'), l.get('src'))

for g in props:
    for l in g['links']:
        if dish(l['cuisine'], l['dish']):
            apply_link(l['cuisine'], l['dish'], l)
    for a in g['add']:
        if a.get('link'):
            apply_link(a['cuisine'], a['entry']['id'], a['link'])

# 3. merges within a cuisine
for g in props:
    for m in g['merges']:
        c = m['cuisine']
        keep = dish(c, m['keep'])
        if not keep:
            continue
        for x in m.get('drop', []):
            drop(c, x, m['keep'])
        al = keep.setdefault('aliases', [])
        for n in m.get('aliases', []):
            if n not in al and n != keep['name']:
                al.append(n)

# 4. shared dishes
groups = {}
for c, e in E.items():
    for d in e['dishes']:
        parts = sorted({c} | set(c.split('_')) | {'swahili', 'cuban', 'charleston', 'southern', 'hyderabadi', 'iraqi', 'malaysian'},
                       key=len, reverse=True)
        stem = re.sub(r'_(%s)$' % '|'.join(parts), '', d['id'])
        groups.setdefault(stem, []).append((c, d['id']))
groups = {k: v for k, v in groups.items() if len({c for c, _ in v}) > 1}
groups['flan'] = groups.get('flan', []) + [('portuguese', 'pudim_flan')]

for r in K['shared']:
    g = groups.get(r['stem'], [])
    if r['call'] == 'majority':
        for c, did in g:
            if c != r['home']:
                drop(c, did)
        if r['stem'] == 'general_tsos_chicken':
            add_link('american', 'general_tsos_chicken', 'fusion', 'hunan', None,
                     'Created by Hunanese chef Peng Chang-kuei in Taiwan; reshaped in American Chinese restaurants.', [])
    elif r['call'] == 'equal':
        for c, did in g:
            rename(c, did, r['stem'])
            dish(c, r['stem'])['shared'] = True
    elif r['call'] == 'version':
        for c, did in g:
            for c2, did2 in g:
                if c2 != c:
                    add_link(c, did, 'version', c2, did2, r['reason'], [])

for r in K['related']:
    found = [(c, i) for i in r['ids'] for c in where(i)]
    if r['call'] == 'equal':
        new = r['ids'][0]
        for c, i in found:
            rename(c, i, new)
            dish(c, new)['shared'] = True
    elif r['call'] == 'version':
        for c, i in found:
            for c2, i2 in found:
                if c2 != c:
                    add_link(c, i, 'version', c2, i2, r['reason'], [])

# 5. Jonny's dishes: lineage follows LINKS.md
JD = {x['id']: x for x in D['dishes']}
for r in K['lineage']:
    x = JD.get(r['dish'])
    if not x:
        continue
    if r['call'] == 'drop':
        x['lineage'] = []
        x.pop('lineageNote', None)
        x.pop('lineageType', None)
        continue
    x['lineage'] = [r['to']]
    x['lineageType'] = r['type']
    if r['dish'] == 'shrimp_scampi':
        old = x['cuisine']
        x['cuisine'] = 'american'
        m = E[old]['matches'].pop('shrimp_scampi', None)
        E['american']['matches']['shrimp_scampi'] = m
for x in D['dishes']:
    if x.get('lineage') and 'lineageType' not in x:
        x['lineageType'] = 'descends'

# a shared dish never links to its own id in another cuisine
for e in E.values():
    for d in e['dishes']:
        if d.get('links'):
            d['links'] = [l for l in d['links'] if l.get('dish') != d['id']]
            if not d['links']:
                d.pop('links')

for path, R in files.items():
    json.dump(R, open(path, 'w'), ensure_ascii=False, indent=1)
json.dump(D, open(P('data/cuisine_data.json'), 'w'), ensure_ascii=False, indent=1)
print('applied')
