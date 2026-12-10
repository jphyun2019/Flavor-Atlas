"""Copy build outputs into the Vite app: generated JSON for the page, map images for public/.

Reads   build/art.json, build/props.json, build/props.png, build/projection.json, dist/terrain.png, dist/info.png
Writes  web/src/generated/art.json, web/src/generated/geo.json, web/public/{terrain,info,props}.png
"""
import json, base64, shutil, numpy as np
art = json.load(open('build/art.json')); meta = json.load(open('build/props.json')); proj = json.load(open('build/projection.json'))
types = list(meta); tix = {t: i for i, t in enumerate(types)}
pb = np.array([[x, y, tix[t], o] for x, y, t, o in art['props'] if t in tix], np.uint16).ravel()
AR = {'W': art['W'], 'H': art['H'], 'FS': art['FS'], 'ids': art['ids'], 'types': types, 'meta': meta,
      'floats': art.get('floats', []), 'bugs': art.get('bugs', []), 'pb': base64.b64encode(pb.tobytes()).decode(),
      'atlas': 'props.png', 'terrain': 'terrain.png', 'info': 'info.png'}
GEO = {'WW': proj['WW'], 'WH': proj['WH'], 'seeds': proj['seeds']}
dump = lambda o, f: json.dump(o, open(f, 'w'), ensure_ascii=False, separators=(',', ':'))
dump(AR, 'web/src/generated/art.json'); dump(GEO, 'web/src/generated/geo.json')
shutil.copy('build/props.png', 'web/public/props.png')
for f in ('terrain.png', 'info.png'): shutil.copy('dist/' + f, 'web/public/' + f)
print('web/src/generated: art.json, geo.json; web/public: terrain.png, info.png, props.png; props', len(pb) // 4)
