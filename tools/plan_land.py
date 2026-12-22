"""Plans what each territory grows as it earns stars: where its building stands, where animals graze
and crops are planted, and which flowers open at each star count. Run after paint_map.py.

Reads   web/public/info.png (owner of every pixel, distance from the coast), web/public/terrain.png,
        web/src/generated/art.json (trees)
Writes  web/src/generated/plots.json: per cuisine {at: [x, y], animals: [[x, y, kind, stars]], crops: [...]}
        in art pixels; web/public/bloom.png: R = the star count a flower opens at (1 to 5), G = its
        colour + 1 (an index into BLOOM in web/src/grow.ts; 7 is the centre, 8 the stem)

Nothing here depends on a player: the site shows only the pieces a cuisine's stars have earned.
"""
import base64, collections, json, numpy as np
from PIL import Image
from scipy import ndimage as ndi

info = np.array(Image.open('web/public/info.png').convert('RGB')); own, inland = info[..., 0], info[..., 2].astype(int)
ground = np.array(Image.open('web/public/terrain.png').convert('RGB')).astype(int)
art = json.load(open('web/src/generated/art.json')); H, W = own.shape
trees = collections.defaultdict(list)
for x, y, t, o in np.frombuffer(base64.b64decode(art['pb']), np.uint16).reshape(-1, 4).tolist(): trees[o + 1].append((x, y, art['types'][t]))
def hsh(x, y, s):
    h = (np.asarray(x, np.int64) * 374761393 + np.asarray(y, np.int64) * 668265263 + s * 2246822519) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffffffff) / 4294967296.0

# ---------------------------------------------------------------- buildings, animals, crops
HOUSE = 19                                           # widest building (web/src/houses.ts)
COW, CHICKEN, BUFFALO, CAMEL, GOAT = range(5)
VEG, PADDY, GRAIN = range(3)
plots, tight = {}, []
for o, cid in enumerate(art['ids'], 1):
    ys, xs = np.nonzero(own == o); y0, x0 = max(0, ys.min() - 2), max(0, xs.min() - 2)
    m = own[y0:ys.max() + 3, x0:xs.max() + 3] == o
    lab, n = ndi.label(m); sizes = ndi.sum(m, lab, range(1, n + 1)); main = lab == 1 + int(np.argmax(sizes))
    d = ndi.distance_transform_edt(np.pad(main, 1))[1:-1, 1:-1]; cy, cx = ndi.center_of_mass(main)
    yy, xx = np.mgrid[0:m.shape[0], 0:m.shape[1]]
    score = np.minimum(d, d.max() * .7) - .08 * np.hypot(yy - cy, xx - cx)
    # the plot: the building's base with some land in front; a smaller margin where land is scarce
    for w, h in ((HOUSE + 12, 13), (HOUSE + 4, 9), (HOUSE - 2, 6), (HOUSE - 2, 3)):
        ok = ndi.binary_erosion(main, np.ones((h, w)))
        if ok.any(): break
    else: ok = main; tight.append(cid)
    j, i = np.unravel_index(np.argmax(np.where(ok, score, -1e9)), m.shape); X, Y = int(i + x0), int(j + y0)
    taken = [(X, Y - 8, 20)] + [(x, y - 12, 12) for x, y, t in trees[o]]
    kinds = collections.Counter(t.rstrip('0123456789') for _, _, t in trees[o])
    tropic = kinds['jungle'] + kinds['palm'] > .4 * max(1, sum(kinds.values()))
    # candidate spots on a loose grid, in a fixed shuffled order
    G = 9; gy, gx = np.mgrid[y0 // G:(ys.max() // G) + 1, x0 // G:(xs.max() // G) + 1]; gy, gx = gy.ravel(), gx.ravel()
    px = (gx * G + hsh(gx, gy, 21) * G).astype(int); py = (gy * G + hsh(gx, gy, 22) * G).astype(int)
    keep = (px < W) & (py < H); px, py, gx, gy = px[keep], py[keep], gx[keep], gy[keep]
    keep = own[py, px] == o; order = np.argsort(hsh(gx, gy, 23)[keep]); spots = list(zip(px[keep][order].tolist(), py[keep][order].tolist()))
    def place(count, r, edge):
        out = []
        for x, y in spots:
            if len(out) >= count: break
            if inland[y, x] < edge or any((a - x) ** 2 + (b - y) ** 2 < (q + r) ** 2 for a, b, q in taken): continue
            taken.append((x, y, r)); out.append((x, y))
        return out
    sandy = lambda x, y: ground[y, x, 0] > ground[y, x, 1] + 4
    area = len(ys); animals = []
    for k, (x, y) in enumerate(place(int(np.clip(area / 3500, 2, 26)), 9, 7)):
        kind = (GOAT if k % 3 == 1 else CAMEL) if sandy(x, y) else CHICKEN if k % 3 == 1 else BUFFALO if tropic else COW
        animals.append([x, y, kind, 2 if k % 2 == 0 else 4])
    crops = [[x, y, GRAIN if sandy(x, y) else PADDY if tropic else VEG, 4] for x, y in place(int(np.clip(area / 7000, 1, 14)), 12, 11)]
    plots[cid] = {'at': [X, Y], 'animals': animals, 'crops': crops}
json.dump(plots, open('web/src/generated/plots.json', 'w'), separators=(',', ':'))
print('plots.json:', len(plots), 'plots; too small for a building:', tight or 'none', '; no room for animals:', [c for c, p in plots.items() if not p['animals']])

# ---------------------------------------------------------------- flowers
# They spread out from a few patches. Each territory is ranked on its own, so a small island goes
# from bare to full bloom just like a big country.
SHARE = (.14, .30, .50, .70, .88)      # share of a territory's tiles in flower, from 1 to 5 stars
TG = 7                                 # at most one motif per tile
FLOW = [[".p.", "pcp", ".p.", ".s."], ["p.....", ".....p", "...p..", "..s..."], [".p..p.", "pcp.s.", ".p...."], ["..p.", ".pcp", "..s."], [".p.", "pcp", ".ps"]]
gy, gx = np.mgrid[0:H // TG, 0:W // TG]
owner = own[gy * TG + 3, gx * TG + 3]
def field(cell, seed):
    n = ndi.zoom(np.random.default_rng(seed).random((H // TG // cell + 3, W // TG // cell + 3)), cell, order=3)
    return n[:H // TG, :W // TG]
start = field(5, 41) + .35 * hsh(gx, gy, 3); hue = field(6, 47) + .12 * hsh(gx, gy, 5)
need = np.full(owner.shape, 9, np.uint8)
for o in range(1, own.max() + 1):
    m = owner == o
    if m.any(): need[m] = 1 + np.searchsorted(SHARE, 1 - (np.argsort(np.argsort(start[m])) + .5) / m.sum(), side='right')
bloom = np.zeros((H, W, 3), np.uint8)
kind = (hsh(gx, gy, 13) * len(FLOW)).astype(int)
pair = np.array([[1, 3], [2, 1], [4, 1], [5, 2], [6, 2]])                # colour pairs, by patch
colour = pair[np.clip((hue - .2) / .65 * 5, 0, 4).astype(int), (hsh(gx, gy, 10) < .35).astype(int)]
for mi, mot in enumerate(FLOW):
    s = (need <= 5) & (kind == mi); mw, mh = max(map(len, mot)), len(mot)
    ox = (hsh(gx[s], gy[s], 11) * (TG - mw + 1)).astype(int); oy = (hsh(gx[s], gy[s], 12) * (TG - mh + 1)).astype(int)
    for r, row in enumerate(mot):
        for c, ch in enumerate(row):
            if ch == '.': continue
            ty, tx = gy[s] * TG + oy + r, gx[s] * TG + ox + c
            ok = (own[ty, tx] == owner[s]) & (inland[ty, tx] > 3)
            bloom[ty[ok], tx[ok], 0] = need[s][ok]; bloom[ty[ok], tx[ok], 1] = 7 if ch == 'c' else 8 if ch == 's' else colour[s][ok]
Image.fromarray(bloom).quantize(64, dither=0).save('web/public/bloom.png', optimize=True)
back = np.array(Image.open('web/public/bloom.png').convert('RGB')); assert (back == bloom).all(), 'bloom.png lost values'
print('bloom.png: flowering tiles per star', [int((need == k).sum()) for k in range(1, 6)])
