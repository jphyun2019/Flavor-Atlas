"""Check that ~190 reference places land in the cuisine they should (geo/probes.txt) and that no
cuisine has a patch fully enclosed by another one. Reads dist/info.png (R = owner index + 1)."""
import json, numpy as np
from PIL import Image
from scipy import ndimage
ids = json.load(open('build/fine.json'))['ids']; FS = json.load(open('build/fine.json'))['FS']
own = np.array(Image.open('dist/info.png'))[..., 0].astype(int) - 1
bad = 0
for n, x, y, e in json.load(open('build/probes.json')):
    i, j = int(x // FS), int(y // FS); sub = own[max(0, j-4):j+5, max(0, i-4):i+5]; v = sub[sub >= 0]
    got = ids[np.bincount(v).argmax()] if len(v) else 'sea'
    if got != e: print(f'{n:16} expected {e:22} got {got}'); bad += 1
enc = []
for k in range(len(ids)):
    lab, nc = ndimage.label(own == k)
    for c in range(1, nc + 1):
        m = lab == c; nb = own[ndimage.binary_dilation(m) & ~m]
        if not (nb < 0).any() and len(set(nb.tolist())) == 1: enc.append(ids[k])
print('place mismatches:', bad, '| enclosed patches:', enc or 'none')
