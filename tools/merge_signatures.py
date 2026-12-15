"""Merge data/research/parts/<cuisine>.json into data/signatures.json and check the result.

usage: python3 tools/merge_signatures.py [--report REGION] [--no-write]

No fixed list lengths: counts are reported, never enforced.
Checks: every cuisine present, ids unique across
the game, every src index resolves to >= 2 different publishers, every match points into the same
cuisine, all of Jonny's dishes accounted for, every pantry id in the merged ingredient list, one
type per ingredient id. Prints proportions (core share, rarity split, categories) per cuisine.
"""
import json, glob, os, sys, re
from collections import Counter, defaultdict
from urllib.parse import urlparse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CATEGORIES = set('soup stew noodle rice dumpling bread grill fried braise salad street snack side dessert drink other'.split())
TYPES = set('spice sauce paste fat stock herb aromatic citrus pickle sweetener nut cheese dairy cured_meat garnish other'.split())
# basics that are not pantry (flavor) ingredients: near-universal aromatics, main proteins, starches, plain produce
EXCLUDED = set('''garlic scallion onion red_onion pork pork_belly beef chicken lamb goat mutton fish shrimp prawn prawns squid
octopus tofu egg eggs rice short_grain_rice long_grain_rice medium_grain_rice jasmine_rice basmati_rice glutinous_rice
wheat_flour flour cornmeal maize corn oats rolled_oats bread pastry puff_pastry wheat_noodles rice_noodles noodles potato
sweet_potato cassava taro yam breadfruit plantain banana tomato cabbage napa_cabbage carrot eggplant zucchini cucumber
spinach avocado beetroot milk cream water salt sugar neutral_oil vegetable_oil kangaroo barramundi sausage corned_beef
bulgur couscous chickpeas lentils kidney_bean black_beans fava_bean pasta semolina'''.split())
# ingredient id synonyms -> canonical id
SYN = {
    'spring_onion': 'scallion', 'green_onion': 'scallion', 'scallions': 'scallion',
    'coriander_leaf': 'cilantro', 'coriander_leaves': 'cilantro', 'fresh_coriander': 'cilantro',
    'coriander': 'coriander_seed', 'chili': 'fresh_chili', 'chilli': 'fresh_chili',
    'fresh_chilli': 'fresh_chili', 'green_chili': 'fresh_chili', 'dried_chilli': 'dried_chili',
    'dried_chilies': 'dried_chili', 'chilli_powder': 'chili_powder', 'light_soy_sauce': 'soy_sauce',
    'dark_soy_sauce': 'dark_soy', 'sichuan_pepper': 'huajiao', 'sichuan_peppercorn': 'huajiao',
    'shaoxing_wine': 'shaoxing', 'chinese_black_vinegar': 'black_vinegar', 'zhenjiang_vinegar': 'black_vinegar',
    'fermented_black_beans': 'douchi', 'garlic_clove': 'garlic', 'onions': 'onion', 'tomatoes': 'tomato',
    'potatoes': 'potato', 'eggs': 'egg', 'aubergine': 'eggplant', 'brinjal': 'eggplant',
    'all_purpose_flour': 'wheat_flour', 'flour': 'wheat_flour', 'plain_flour': 'wheat_flour',
    'extra_virgin_olive_oil': 'olive_oil', 'kaffir_lime_leaf': 'makrut_lime', 'makrut_lime_leaf': 'makrut_lime',
    'kaffir_lime': 'makrut_lime', 'shrimp_paste': 'terasi', 'belacan': 'terasi', 'curry_leaf': 'curry_leaves',
    'bean_sprout': 'bean_sprouts', 'sesame_seed': 'sesame_seeds', 'peanut': 'peanuts', 'chickpea': 'chickpeas',
    'lentil': 'lentils', 'rice_wine_vinegar': 'rice_vinegar', 'parmesan': 'parmigiano',
    'parmigiano_reggiano': 'parmigiano', 'pecorino_romano': 'pecorino', 'thai_chili': 'birds_eye_chili',
    'bird_eye_chili': 'birds_eye_chili', 'birdseye_chili': 'birds_eye_chili', 'thai_chili_pepper': 'birds_eye_chili',
    'coconut_cream': 'coconut_milk', 'red_pepper_flakes': 'chili_flakes', 'crushed_red_pepper': 'chili_flakes',
    'chilli_flakes': 'chili_flakes', 'aleppo_pepper': 'pul_biber', 'pepper_flakes': 'chili_flakes',
    'soy': 'soy_sauce', 'shoyu': 'soy_sauce', 'toasted_sesame_oil': 'sesame_oil', 'sesame_seeds_toasted': 'sesame_seeds',
    'tahini': 'sesame_paste', 'kaffir_lime_leaves': 'makrut_lime', 'makrut_lime_leaves': 'makrut_lime',
    'lemon_juice': 'lemon', 'lime_juice': 'lime', 'fresh_ginger': 'ginger', 'ground_cumin': 'cumin', 'cumin_seed': 'cumin',
    'black_peppercorn': 'black_pepper', 'peppercorn': 'black_pepper', 'bay_leaves': 'bay_leaf', 'cloves': 'clove',
    'cinnamon_stick': 'cinnamon', 'cardamom_pod': 'cardamom', 'green_cardamom': 'cardamom', 'mint_leaves': 'mint',
    'dried_mint': 'mint', 'fresh_dill': 'dill', 'flat_leaf_parsley': 'parsley', 'italian_parsley': 'parsley',
    'sweet_paprika': 'paprika', 'smoked_paprika': 'pimenton', 'clarified_butter': 'ghee', 'natural_yogurt': 'yogurt',
    'plain_yogurt': 'yogurt', 'yoghurt': 'yogurt', 'fermented_shrimp_paste': 'terasi', 'kapi': 'terasi', 'bagoong': 'terasi',
    'dried_shrimps': 'dried_shrimp', 'bonito_flakes': 'katsuobushi', 'kombu_dashi': 'dashi', 'mustard_seeds': 'mustard_seed',
    'fenugreek_seeds': 'fenugreek', 'fenugreek_seed': 'fenugreek', 'curry_leaves': 'curry_leaf', 'asafetida': 'asafoetida',
    'hing': 'asafoetida', 'jaggery_gur': 'jaggery', 'gur': 'jaggery', 'tamarind_paste': 'tamarind', 'tamarind_pulp': 'tamarind',
    'pomegranate_syrup': 'pomegranate_molasses', 'zaatar': 'za_atar', 'zatar': 'za_atar', 'preserved_lemons': 'preserved_lemon',
    'ras_el_hanout_blend': 'ras_el_hanout', 'scotch_bonnet_pepper': 'scotch_bonnet', 'habanero_pepper': 'habanero',
    'cilantro_leaves': 'cilantro', 'culantro_leaf': 'culantro', 'chinese_five_spice': 'five_spice', 'five_spice_powder': 'five_spice',
    'oyster_sauce_chinese': 'oyster_sauce', 'mirin_sweet_rice_wine': 'mirin', 'shaoxing_rice_wine': 'shaoxing',
    'rice_wine': 'shaoxing', 'worcestershire': 'worcestershire_sauce', 'dijon': 'dijon_mustard', 'mustard': 'mustard',
    'olive_oil_extra_virgin': 'olive_oil', 'fried_shallots': 'fried_shallot', 'lard_pork': 'lard', 'pork_lard': 'lard',
}


# sites owned by one publisher (Static Media) count as one
STATIC_MEDIA = ('tastingtable.', 'mashed.', 'thetakeout.', 'chowhound.', 'thedailymeal.', 'foodrepublic.')


def publisher(url):
    h = urlparse(url).netloc.lower().split(':')[0]
    h = re.sub(r'^(www|m|en|amp)\.', '', h)
    if 'wikipedia.org' in h or 'wikiwand' in h or 'wikivoyage.org' in h:
        return 'wikipedia'
    if any(x in h for x in STATIC_MEDIA):
        return 'staticmedia'
    parts = h.split('.')
    if len(parts) > 2 and parts[-2] in ('co', 'com', 'org', 'gov', 'go', 'or', 'ac', 'gc', 'net', 'edu'):
        return '.'.join(parts[-3:])
    return '.'.join(parts[-2:])


def main():
    args = sys.argv[1:]
    report = args[args.index('--report') + 1] if '--report' in args else None
    write = '--no-write' not in args
    D = json.load(open(os.path.join(ROOT, 'data/cuisine_data.json')))
    cuisines = {c['id']: c for c in D['cuisines']}
    existing_ing = {i['id']: i for i in D['ingredients']}
    errors, warns = [], []
    merged_c, ing_seen = {}, defaultdict(list)  # ing id -> [(cuisine, entry)]
    dish_owner, shared_flag, shared_in = {}, {}, defaultdict(list)
    parts = {}
    for path in sorted(glob.glob(os.path.join(ROOT, 'data/research/parts/*.json'))):
        R = json.load(open(path))  # raises on invalid JSON
        # a part file is either one cuisine entry with "cuisine" and "region" keys,
        # or {"region": ..., "cuisines": {id: entry}}
        entries = R['cuisines'] if 'cuisines' in R else {R['cuisine']: R}
        for k, v in entries.items():
            if k in parts:
                errors.append(f'{k}: in more than one part file')
            parts[k] = v
    for k in parts:
        if k not in cuisines:
            errors.append(f'{k}: part file for unknown cuisine')
    for cid, c in cuisines.items():
        if cid not in parts:
            errors.append(f'{cid}: missing part file')
            continue
        e = parts[cid]
        srcs = e.get('sources', [])
        dishes, pantry = e.get('dishes', []), e.get('pantry', [])

        def chk_src(kind, x):
            s = x.get('src', [])
            bad = [i for i in s if not isinstance(i, int) or i < 0 or i >= len(srcs)]
            if bad:
                errors.append(f'{cid}: {kind} {x.get("id")} has src index out of range {bad}')
                return
            pubs = {publisher(srcs[i]) for i in s}
            if len(pubs) < 2:
                errors.append(f'{cid}: {kind} {x.get("id")} has {len(pubs)} publisher(s) {sorted(pubs)}')
        for d in dishes:
            if d['id'] in dish_owner and not (d.get('shared') and shared_flag.get(d['id'])):
                errors.append(f'dish id {d["id"]} in both {dish_owner[d["id"]]} and {cid}')
            if d['id'] in dish_owner and d.get('shared') != shared_flag.get(d['id']):
                errors.append(f'shared dish {d["id"]} must be marked shared in every cuisine')
            dish_owner.setdefault(d['id'], cid)
            shared_flag[d['id']] = bool(d.get('shared'))
            shared_in[d['id']].append(cid)
            if d.get('category') not in CATEGORIES:
                errors.append(f'{cid}: dish {d["id"]} bad category {d.get("category")}')
            if d.get('tier') not in ('core', 'extended'):
                errors.append(f'{cid}: dish {d["id"]} bad tier {d.get("tier")}')
            if d.get('rarity') not in ('common', 'rare', 'legendary'):
                errors.append(f'{cid}: dish {d["id"]} bad rarity {d.get("rarity")}')
            if not re.fullmatch(r'[a-z0-9_]+', d['id']):
                errors.append(f'{cid}: dish id not snake_case: {d["id"]}')
            chk_src('dish', d)
            for l in d.get('links', []):
                if l.get('type') not in ('fusion', 'descends', 'version'):
                    errors.append(f'{cid}: dish {d["id"]} link has bad type {l.get("type")}')
                if l.get('cuisine') is None:
                    if not l.get('origin'):
                        errors.append(f'{cid}: dish {d["id"]} link has neither cuisine nor origin')
                elif l['cuisine'] not in cuisines or l['cuisine'] == cid:
                    errors.append(f'{cid}: dish {d["id"]} link to bad cuisine {l["cuisine"]}')
                bad = [i for i in l.get('src', []) if not isinstance(i, int) or i >= len(srcs)]
                if bad:
                    errors.append(f'{cid}: dish {d["id"]} link src out of range {bad}')
                if l.get('type') != 'version' and not l.get('src'):
                    warns.append(f'{cid}: {l["type"]} link on {d["id"]} has no source')
            if d.get('category') == 'drink':
                warns.append(f'{cid}: drink {d["id"]} (allowed only if thick and food-like)')
            for k in ('home', 'weak', 'infeasible'):
                if k in d:
                    warns.append(f'{cid}: dish {d["id"]} has a {k} field (stripped)')
                    d.pop(k)
        pids = []
        for p in pantry:
            p = dict(p)
            p['id'] = SYN.get(p['id'], p['id'])
            if p['id'] in EXCLUDED:
                warns.append(f'{cid}: pantry has excluded basic {p["id"]}')
            if p.get('type') not in TYPES:
                errors.append(f'{cid}: ingredient {p["id"]} bad type {p.get("type")}')
            chk_src('ingredient', p)
            if p['id'] in pids:
                warns.append(f'{cid}: ingredient {p["id"]} listed twice (after synonyms)')
                continue
            pids.append(p['id'])
            ing_seen[p['id']].append((cid, p))
        ids_here = {d['id'] for d in dishes}
        jd = [x for x in D['dishes'] if x['cuisine'] == cid]
        m = e.get('matches', {})
        for x in jd:
            if x['id'] not in m:
                errors.append(f'{cid}: Jonny dish {x["id"]} missing from matches')
            elif m[x['id']] is not None and m[x['id']] not in ids_here:
                errors.append(f'{cid}: match {x["id"]} -> {m[x["id"]]} not in this cuisine')
        merged_c[cid] = {
            'dishes': dishes,
            'pantry': [{'id': SYN.get(p['id'], p['id']), 'native': p.get('native'), 'src': p.get('src', [])} for p in pantry
                       if True],
            'sources': srcs, 'matches': m, 'notes': e.get('notes', []),
        }
        # drop pantry duplicates after synonyms
        seen = set(); merged_c[cid]['pantry'] = [p for p in merged_c[cid]['pantry'] if not (p['id'] in seen or seen.add(p['id']))]

    ingredients = []
    for iid, uses in sorted(ing_seen.items()):
        types = Counter(p['type'] for _, p in uses)
        names = Counter(p['name'] for _, p in uses)
        if len(types) > 1:
            warns.append(f'ingredient {iid}: types differ {dict(types)}')
        base = existing_ing.get(iid)
        natives = []
        for _, p in uses:
            for n in (p.get('native') or '').split(' / '):
                if n and n not in natives:
                    natives.append(n)
        ingredients.append({
            'id': iid, 'name': base['name'] if base else names.most_common(1)[0][0],
            'type': base['type'] if base else types.most_common(1)[0][0],
            'native': ' / '.join(natives[:4]) or None,
            'nativeBy': {c: p.get('native') for c, p in uses if p.get('native')},
            'cuisines': [c for c, _ in uses],
        })
    # links that name a dish must name one in that cuisine; shared dishes list every cuisine
    for cid, e in merged_c.items():
        for d in e['dishes']:
            for l in d.get('links', []):
                if l.get('dish') and cid and l.get('cuisine') and l['cuisine'] in merged_c and \
                        l['dish'] not in {x['id'] for x in merged_c[l['cuisine']]['dishes']}:
                    errors.append(f'{cid}: dish {d["id"]} links to {l["dish"]}, not in {l["cuisine"]}')
            if d.get('shared'):
                d['cuisines'] = shared_in[d['id']]
                if len(d['cuisines']) < 2:
                    errors.append(f'{cid}: dish {d["id"]} marked shared but listed in one cuisine')
    ing_ids = {i['id'] for i in ingredients}
    for cid, e in merged_c.items():
        for p in e['pantry']:
            if p['id'] not in ing_ids:
                errors.append(f'{cid}: pantry id {p["id"]} not in merged ingredients')
    # near-duplicate ingredient ids (plural or substring)
    for a in ing_ids:
        if a + 's' in ing_ids or a + 'es' in ing_ids:
            warns.append(f'ingredient ids {a} and {a}s look like duplicates')

    accounted = {}
    for cid, e in merged_c.items():
        for k, v in e['matches'].items():
            accounted[k] = v
    off_list = [x['id'] for x in D['dishes'] if accounted.get(x['id']) is None]
    for x in D['dishes']:
        if x['id'] not in accounted:
            errors.append(f'Jonny dish {x["id"]} not accounted for')

    # proportions
    stats = {}
    for cid, e in merged_c.items():
        ds = e['dishes']; n = len(ds) or 1
        stats[cid] = {
            'n': len(ds), 'core': sum(d['tier'] == 'core' for d in ds),
            'rarity': Counter(d['rarity'] for d in ds), 'cats': len({d['category'] for d in ds}),
            'pantry': len(e['pantry']), 'sources': len(e['sources']),
        }
    print(f'part files: {len(parts)} cuisines')
    print(f'cuisines merged: {len(merged_c)}/67, dishes: {sum(len(e["dishes"]) for e in merged_c.values())}, '
          f'ingredients: {len(ingredients)}, off-list Jonny dishes: {len(off_list)}')
    for cid, s in stats.items():
        if report and cuisines[cid].get('region') != report:
            continue
        r = s['rarity']
        print(f'  {cid:24s} dishes {s["n"]:2d} core {s["core"]:2d} ({100*s["core"]//max(s["n"],1)}%) '
              f'c/r/l {r["common"]}/{r["rare"]}/{r["legendary"]} cats {s["cats"]} pantry {s["pantry"]} '
              f'sources {s["sources"]}')
    print(f'\n{len(errors)} errors'); [print('  E', x) for x in errors]
    print(f'{len(warns)} warnings'); [print('  W', x) for x in warns]
    if write and not errors:
        out = {'version': 1, 'note': 'Names only. Built by tools/merge_signatures.py from data/research/parts/*.json.',
               'cuisines': merged_c, 'ingredients': ingredients, 'offList': off_list}
        json.dump(out, open(os.path.join(ROOT, 'data/signatures.json'), 'w'), ensure_ascii=False, indent=1)
        print('wrote data/signatures.json')
        # The site only needs how many pantry lists name each ingredient (its reach tier), not the
        # 1.4 MB list file, so write that small table for the rules module.
        reach = {i['id']: len(i['cuisines']) for i in sorted(ingredients, key=lambda i: i['id'])}
        json.dump(reach, open(os.path.join(ROOT, 'web/src/generated/reach.json'), 'w'), indent=0)
        print('wrote web/src/generated/reach.json')
    elif write:
        print('not written (errors)')
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main())
