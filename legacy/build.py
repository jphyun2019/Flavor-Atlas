"""Assemble dist/flavor-atlas.html (+ dist/terrain.png, dist/info.png) from src, data and build outputs."""
import json, base64, shutil, numpy as np
d = json.load(open('data/cuisine_data.json')); s = open('legacy/atlas.src.html').read()
art = json.load(open('build/art.json')); meta = json.load(open('build/props.json')); proj = json.load(open('build/projection.json'))
types = list(meta); tix = {t: i for i, t in enumerate(types)}
pb = np.array([[x, y, tix[t], o] for x, y, t, o in art['props'] if t in tix], np.uint16).ravel()
AR = {'W': art['W'], 'H': art['H'], 'FS': art['FS'], 'ids': art['ids'], 'types': types, 'meta': meta,
      'floats': art.get('floats', []), 'bugs': art.get('bugs', []), 'pb': base64.b64encode(pb.tobytes()).decode(),
      'atlas': 'data:image/png;base64,' + base64.b64encode(open('build/props.png', 'rb').read()).decode()}
GEO = {'WW': proj['WW'], 'WH': proj['WH'], 'seeds': proj['seeds']}
j = lambda o: json.dumps(o, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
out = s.replace('__DATA__', j(d)).replace('__ART__', j(AR)).replace('__GEO__', j(GEO))
open('build/test.html', 'w').write(out)          # keeps the window.__fa debug hook for test scripts
for f in ('terrain.png', 'info.png'): shutil.copy('dist/' + f, 'build/' + f)
hook = out[out.index('window.__fa='):]; hook = hook[:hook.index('\n') + 1]
open('dist/flavor-atlas.html', 'w').write(out.replace(hook, ''))
print('dist/flavor-atlas.html', len(out) // 1024, 'KB; props', len(pb) // 4)
