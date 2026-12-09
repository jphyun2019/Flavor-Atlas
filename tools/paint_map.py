"""Paint the Flavor Atlas terrain at art-pixel resolution.

Every pixel comes from a rule, never from per-pixel randomness:
  - shapes (coast, biome edges, meadow patches) are cleaned so there are no lone pixels or 1px spurs
  - every surface change gets a deliberate 1px edge (grass lip, sand edge, cliff base, foam line)
  - texture comes from small hand-designed motifs placed on a tile grid (a hash only picks the variant)

Inputs  build/fine_{L,O,Z}.bin, build/fine.json, build/biomes.json, data/cuisine_data.json
Outputs dist/terrain.png  (indexed colour terrain, no trees)
        dist/info.png     (R = owner index + 1, 0 = water; G = water depth px; B = inland distance px)
        build/art.json    (tree/rock placements and the prop sprite atlas, embedded by build.py)
"""
import json, numpy as np
from scipy import ndimage as ndi
from PIL import Image

F = json.load(open('build/fine.json')); W, H = F['W'], F['H']
B = json.load(open('build/biomes.json'))
D = json.load(open('data/cuisine_data.json'))
rd = lambda k: np.fromfile(f'build/fine_{k}.bin', np.uint8).reshape(H, W)
L = rd('L').astype(bool); O = rd('O').astype(np.int32); Z = rd('Z')
yy, xx = np.mgrid[0:H, 0:W]

def hx(c): c = c.lstrip('#'); return np.array([int(c[i:i+2], 16) for i in (0, 2, 4)], np.uint8)
def hsh(a, b, s=0):
    h = (a.astype(np.int64) * 374761393 + b.astype(np.int64) * 668265263 + s * 2246822519) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffffffff) / 4294967296.0
def smooth_noise(scale, seed):
    """Low-frequency value noise, bilinear on a coarse lattice: smooth, never speckled."""
    gw, gh = W // scale + 3, H // scale + 3
    g = hsh(*np.mgrid[0:gh, 0:gw][::-1], seed)
    return ndi.map_coordinates(g, [yy / scale, xx / scale], order=3, mode='nearest')
def disk(r): y, x = np.ogrid[-r:r+1, -r:r+1]; return x*x + y*y <= r*r + r
def drop_small(mask, n):
    lab, k = ndi.label(mask); sz = ndi.sum(mask, lab, range(1, k+1))
    keep = np.zeros(k+1, bool); keep[1:] = sz >= n; return keep[lab]

# ---------------------------------------------------------------- land shape
lat = np.array([v if v is not None else 0 for v in B['lat']], float)
wave = (smooth_noise(60, 3)[0] - .5) * 18 + 70          # wavy Arctic edge instead of a hard cut
L &= ~(yy < wave[None, :].astype(int))
L = ndi.binary_opening(L, disk(1)); L = ndi.binary_closing(L, disk(1))
L_raw = L.copy()
L = drop_small(L, 90)                                   # islets too small to read
lakes = ~L; lab, k = ndi.label(lakes); sz = ndi.sum(lakes, lab, range(1, k+1))
edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
small = np.zeros(k+1, bool); small[1:] = sz < 600; small[edge] = False
L |= small[lab]                                         # fill small lakes, keep the Caspian etc.
L = ndi.binary_opening(L, disk(1))
# but never drop an island a cuisine lives on (Hawaii, Trinidad, ...)
P = json.load(open('build/projection.json')); seed = np.zeros_like(L)
for pts in P['seeds'].values():
    for x, y in pts:
        i_, j_ = int(x // F['FS']), int(y // F['FS'])
        if 0 <= i_ < W and 0 <= j_ < H: seed[max(0, j_-3):j_+4, max(0, i_-3):i_+4] = True
lab, k = ndi.label(L_raw); keep = np.unique(lab[seed & L_raw]); keep = keep[keep > 0]
L |= np.isin(lab, keep) & ~L & ndi.binary_dilation(np.isin(lab, keep), disk(1))

# ---------------------------------------------------------------- owners
ids = F['ids']; NC = len(ids); idx = {c: i for i, c in enumerate(ids)}
valid = (O >= 1) & (O <= NC)
_, (iy, ix) = ndi.distance_transform_edt(~valid, return_indices=True)
own = np.where(valid, O, O[iy, ix]) - 1                 # every land pixel gets its nearest real owner
own[~L] = -1
for k in range(NC):                                     # absorb patches fully enclosed by one other cuisine
    lab, n = ndi.label(own == k)
    for c in range(1, n + 1):
        m = lab == c
        if m.sum() > 9000: continue
        ring = ndi.binary_dilation(m, iterations=1) & ~m
        nb = own[ring]
        if (nb < 0).any(): continue
        u = np.unique(nb)
        if len(u) == 1: own[m] = u[0]

# ---------------------------------------------------------------- distances
dw = ndi.distance_transform_edt(~L)                     # water: distance to land
dl = ndi.distance_transform_edt(L)                      # land: distance to water

# ---------------------------------------------------------------- biomes
# 0 temperate 1 savanna 2 tropical 3 desert 4 highland 5 taiga 6 tundra 7 ice
wx = (smooth_noise(90, 11) - .5) * 70 + (smooth_noise(30, 13) - .5) * 18; wy = (smooth_noise(90, 12) - .5) * 70 + (smooth_noise(30, 14) - .5) * 18
Zw = ndi.map_coordinates(Z, [np.clip(yy + wy, 0, H-1), np.clip(xx + wx, 0, W-1)], order=0)
zmap = np.array([0, 1, 2, 3, 4, 7], np.uint8)
bio = zmap[Zw]
latp = lat[yy] + (smooth_noise(50, 21) - .5) * 4
cold = (bio != 3) & (bio != 7)
bio[cold & (latp > 55)] = 5
bio[cold & (latp > 66)] = 6
bio[(latp > 74)] = 7
for _ in range(2):                                      # mode filter: clean biome edges
    best = np.zeros_like(bio); cnt = np.zeros(bio.shape, np.int16)
    for b in range(8):
        c = ndi.uniform_filter((bio == b).astype(np.float32), 5)
        upd = c > cnt / 1000.0
        best[upd] = b; cnt[upd] = (c[upd] * 1000).astype(np.int16)
    bio = best

PAL = {  # base, light, dark, outline, tuft
 0: ['#6cb243', '#8ccb55', '#53983a', '#3b7531', '#428a35'],
 1: ['#b9b04c', '#d2c766', '#9d943f', '#7b7431', '#8b8637'],
 2: ['#41a048', '#62bd51', '#30813d', '#235f31', '#2b783a'],
 3: ['#e6c27c', '#f2d79c', '#d1a660', '#b28647', '#c89a59'],
 4: ['#aaa277', '#c2ba8d', '#8e8762', '#6f694d', '#807b59'],
 5: ['#4f8f56', '#69a967', '#3d7647', '#2f5c3c', '#356b41'],
 6: ['#a1b291', '#bdcbaa', '#86987b', '#67796b', '#7b8d73'],
 7: ['#e9f3f6', '#ffffff', '#cadee7', '#a5c0ce', '#bed4dd'],
}
SAND, SAND2, WETSAND = hx('#f1d696'), hx('#e2c27f'), hx('#d9b574')
CLIFF = {'earth': ['#cd9a63', '#a87441', '#81552e', '#58371d'],
         'sand': ['#e2aa6a', '#c6884c', '#9e6535', '#704423'],
         'stone': ['#bdbbb2', '#9e9b93', '#7b7972', '#575550']}
WATER = ['#2b6db6', '#3384c7', '#3d9dd8', '#58bbe5', '#8bdaec', '#e8fbff']

img = np.zeros((H, W, 3), np.uint8)
def paint(mask, col): img[mask] = hx(col) if isinstance(col, str) else col

# ---------------------------------------------------------------- water bands
dn = ndi.gaussian_filter(np.minimum(dw, 80).astype(np.float32), 3) + (smooth_noise(24, 31) - .5) * 6
paint(~L, WATER[4])
for col, lo in ((WATER[3], 5), (WATER[2], 11), (WATER[1], 22), (WATER[0], 40)):
    paint((~L) & (dn > lo), col)
paint((~L) & (dw <= 1.5), WATER[5])                       # 1px foam line hugging every shore

# ---------------------------------------------------------------- cliffs (south-facing coasts)
below_land = np.zeros_like(L); below_land[1:] = L[:-1]
sm = ndi.gaussian_filter(L.astype(np.float32), 4)
gyy = ndi.sobel(sm, 0); gxx = ndi.sobel(sm, 1); mag = np.hypot(gxx, gyy) + 1e-6
south = (-gyy / mag) > .62                                # coast faces down the screen
top = (~L) & below_land & south
top = ndi.binary_opening(top, np.ones((1, 4), bool))
up = np.full((H, W), 99, np.int16)
cur = np.full(W, 99, np.int16)
for j in range(H):
    cur = np.where(L[j], 0, np.minimum(cur + 1, 99)); up[j] = cur
CH = 7
cliff = np.zeros((H, W), np.int8) - 1
for r in range(CH):
    sel = np.roll(top, r, axis=0) & (up == r + 1) & (~L)
    cliff[sel] = r
# columns where land comes back within the cliff height are narrow channels: no cliff there
back = np.zeros_like(L)
for r in range(1, CH + 2): back |= np.roll(top, r, axis=0) & L
bad = ndi.binary_dilation(back, np.ones((CH * 2 + 3, 1), bool))
cliff[bad & (cliff >= 0)] = -1
clifftype = np.full((H, W), 'earth', object)
land_above_bio = np.zeros((H, W), np.uint8)
for r in range(1, CH + 1):
    sel = cliff == r - 1
    src = np.roll(bio, r, axis=0)
    land_above_bio[sel] = src[sel]
TPL = ["0000000000",
       "1112111121",
       "1122111221",
       "1221112211",
       "2211122112",
       "2222222222",
       "3333333333"]
TPL = np.array([[int(c) for c in row] for row in TPL])
for kind, bset in (('earth', None), ('sand', [3, 1]), ('stone', [4, 6, 7])):
    pal = np.array([hx(c) for c in CLIFF[kind]])
    for r in range(CH):
        sel = cliff == r
        if bset is None: sel = sel & ~np.isin(land_above_bio, [3, 1, 4, 6, 7])
        else: sel = sel & np.isin(land_above_bio, bset)
        img[sel] = pal[TPL[r][xx[sel] % 10]]
cliffany = cliff >= 0
under = np.zeros_like(L)                                   # water shadow + foam at cliff base
for r in (1, 2):
    under |= np.roll(cliff == CH - 1, r, axis=0)
under &= ~L & ~cliffany
paint(under & (np.roll(cliff == CH - 1, 1, axis=0)), WATER[5])
shade = under & ~np.roll(cliff == CH - 1, 1, axis=0)
img[shade] = (img[shade] * .82).astype(np.uint8)

# ---------------------------------------------------------------- land
lipmask = L & np.roll(cliffany & (cliff == 0), -1, axis=0)  # land row sitting on a cliff
beach = L & (dl <= 3.2) & ~ndi.binary_dilation(lipmask, np.ones((5, 1), bool)) & (bio != 7)
patch = smooth_noise(30, 41) + (smooth_noise(12, 43) - .5) * .35
meadow = L & (patch > .62); meadow = ndi.binary_opening(meadow, disk(2)); meadow = drop_small(meadow, 60)
dirt = L & (smooth_noise(16, 51) > .935) & (dl > 12) & np.isin(bio, [1, 4])
dirt = ndi.binary_opening(dirt, disk(2)); dirt = drop_small(dirt, 40) & ~drop_small(dirt, 700)

for b, p in PAL.items():
    base, light, dark, outl, tuft = [hx(c) for c in p]
    m = L & (bio == b)
    img[m] = base
    img[m & meadow] = light
    # ledge: bottom edge of a meadow patch
    ledge = m & meadow & ~np.roll(meadow, -1, axis=0)
    img[ledge] = dark
    img[m & np.roll(meadow & ~np.roll(meadow, -1, axis=0), 1, axis=0) & ~meadow] = outl

# desert dunes: designed ripple arcs, not noise
des = L & (bio == 3) & ~beach
ph = (xx * .5 + yy + 7 * np.sin(xx / 23.0) + 5 * np.sin(yy / 17.0 + xx / 41.0)).astype(int) % 15
img[des & (ph == 0)] = hx(PAL[3][2]); img[des & (ph == 14)] = hx(PAL[3][1])
# ice: faint crack lines
ic = L & (bio == 7)
crk = ((xx + 2 * yy + (9 * np.sin(yy / 13.0)).astype(int)) % 37 == 0) & ((xx // 9 + yy // 7) % 3 == 0)
img[ic & crk] = hx(PAL[7][2])

# dirt clearings with a dark rim and pebbles
DIRT = [hx('#b98a56'), hx('#9c7043'), hx('#d1a46d'), hx('#7c5532')]
img[dirt] = DIRT[0]
rim = dirt & ~ndi.binary_erosion(dirt, disk(1)); img[rim] = DIRT[3]
peb = dirt & ~rim & ((xx % 7 == 3) & (yy % 6 == 2)) & (hsh(xx // 7, yy // 6, 5) < .45)
img[peb] = DIRT[2]; img[np.roll(peb, 1, axis=1) & dirt & ~rim] = DIRT[1]

# biome transitions: the greener side gets a 1px outline
rank = np.array([4, 2, 5, 0, 1, 6, 3, 3])
rk = rank[bio]
for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
    nb = np.roll(np.roll(rk, -dy, 0), -dx, 1); nbl = np.roll(np.roll(L, -dy, 0), -dx, 1)
    e = L & nbl & (nb < rk) & ~beach
    for b, p in PAL.items():
        s = e & (bio == b); img[s] = hx(p[3])

# beaches: sand with a wet band at the waterline and a grass edge behind
img[beach] = SAND
img[beach & (dl <= 1.5)] = WETSAND
img[beach & (dl > 2.2) & (xx % 11 == 0) & (yy % 5 == 0)] = SAND2
behind = L & ~beach & ndi.binary_dilation(beach, disk(1))
for b, p in PAL.items():
    s = behind & (bio == b) & (b != 3); img[s] = hx(p[3])
# cliff lip: the last land row over a cliff is a bright grass lip
for b, p in PAL.items():
    s = lipmask & (bio == b); img[s] = hx(p[1])

# grass tufts: designed motifs on a 10px grid; the hash only picks which motif goes in a tile
MOT = [
 ["..t..", ".t.t."],
 [".t.t", "t.t."],
 ["t...t", ".t.t.", "..t.."],
 [".t.", "t.t"],
]
TG = 10
gy, gx = np.mgrid[0:(H // TG) + 1, 0:(W // TG) + 1]
hv = hsh(gx, gy, 7)
inner = L & ~beach & ~dirt & (dl > 3) & ~ndi.binary_dilation(lipmask, np.ones((3, 1), bool))
for mi, mot in enumerate(MOT):
    sel_tiles = (hv >= mi * .12) & (hv < (mi + 1) * .12)       # 48% of tiles get a tuft
    ox, oy = 2 + (mi * 3) % 4, 2 + (mi * 5) % 5
    for r, row in enumerate(mot):
        for c, ch in enumerate(row):
            if ch != 't': continue
            ty, tx = gy[sel_tiles] * TG + oy + r, gx[sel_tiles] * TG + ox + c
            ok = (ty < H) & (tx < W); ty, tx = ty[ok], tx[ok]
            m = inner[ty, tx] & (bio[ty, tx] != 3) & (bio[ty, tx] != 7)
            ty, tx = ty[m], tx[m]
            for b, p in PAL.items():
                s = bio[ty, tx] == b
                img[ty[s], tx[s]] = hx(p[4]) if not meadow[ty[s], tx[s]].any() else hx(p[4])
# flowers: 3-flower clusters, only in meadows of green biomes, on a 16px grid
FL = [hx('#ffffff'), hx('#ffd84a'), hx('#ff8db0'), hx('#b994ff'), hx('#ff9d4d')]
FG = 16; fy, fx = np.mgrid[0:(H // FG) + 1, 0:(W // FG) + 1]
fh = hsh(fx, fy, 9); fs = fh < .3
for (ox, oy) in ((5, 6), (9, 8), (6, 10)):
    ty, tx = fy[fs] * FG + oy, fx[fs] * FG + ox; cidx = (hsh(fx[fs], fy[fs], 13) * 5).astype(int)
    ok = (ty < H - 1) & (tx < W - 1) & (tx > 0) & (ty > 0); ty, tx, cidx = ty[ok], tx[ok], cidx[ok]
    m = meadow[ty, tx] & inner[ty, tx] & np.isin(bio[ty, tx], [0, 2, 5]); ty, tx, cidx = ty[m], tx[m], cidx[m]
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        img[ty + dy, tx + dx] = np.array(FL)[cidx]
    img[ty, tx] = hx('#ffe9a0')

# ---------------------------------------------------------------- water decorations (baked, designed)
def sprite(rows, pal):
    h, w = len(rows), max(len(r) for r in rows)
    a = np.zeros((h, w, 4), np.uint8)
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in pal: a[y, x, :3] = hx(pal[ch]); a[y, x, 3] = 255
    return a
ROCKW = sprite(["..oooo..", ".ohhllo.", "ohllllmo", "olllmmmo", "ommmmddo", ".oddddo."],
               {'o': '#3d4a55', 'h': '#e3e8ea', 'l': '#b9c2c7', 'm': '#8f9aa1', 'd': '#6b767d'})
LILY = sprite(["..ooo.", ".ollvo", "ollkko", "olkkko", ".ooko."],
              {'o': '#2a6a35', 'l': '#8fd06a', 'v': '#ffb3cf', 'k': '#5fae4a'})
REED = sprite(["t...t", "s..ts", "s.s.s", ".sss."], {'t': '#8a5a2b', 's': '#4f8d3c'})
def stamp(spr, x, y):
    h, w = spr.shape[:2]; x0, y0 = x - w // 2, y - h // 2
    if x0 < 0 or y0 < 0 or x0 + w >= W or y0 + h >= H: return
    m = spr[..., 3] > 0; img[y0:y0+h, x0:x0+w][m] = spr[..., :3][m]
G2 = 34; py_, px_ = np.mgrid[0:H // G2, 0:W // G2]
cy = (py_ * G2 + 6 + (hsh(px_, py_, 61) * 22)).astype(int); cx = (px_ * G2 + 6 + (hsh(px_, py_, 62) * 22)).astype(int)
pick = hsh(px_, py_, 63)
reg_of = {c['id']: c['region'] for c in D['cuisines']}
_, (niy, nix) = ndi.distance_transform_edt(own < 0, return_indices=True)
for y, x, p in zip(cy.ravel(), cx.ravel(), pick.ravel()):
    if L[y, x] or cliffany[y, x]: continue
    d = dw[y, x]; oy_, ox_ = niy[y, x], nix[y, x]; o = own[oy_, ox_]
    bb = bio[oy_, ox_]
    if 5 <= d <= 14 and p < .16: stamp(ROCKW, x, y)
    elif 3 <= d <= 8 and p > .82 and bb in (0, 2) and reg_of.get(ids[o] if o >= 0 else '', '') in ('east_asia', 'southeast_asia', 'south_asia'): stamp(LILY, x, y)
    elif 2.5 <= d <= 4 and p > .9 and bb in (0, 5): stamp(REED, x, y)

# ---------------------------------------------------------------- props: placements only (blitted at runtime)
# deliberate groves: forest mask from smooth noise, Poisson-ish via grid + min spacing
forest = smooth_noise(36, 71) + (smooth_noise(14, 73) - .5) * .3
cand = []
PG = 9
qy, qx = np.mgrid[0:H // PG, 0:W // PG]
jy = (qy * PG + hsh(qx, qy, 81) * PG).astype(int); jx = (qx * PG + hsh(qx, qy, 82) * PG).astype(int)
ok = L[jy, jx] & (dl[jy, jx] > 6) & ~dirt[jy, jx] & ~meadow[jy, jx]
f = forest[jy, jx]; b = bio[jy, jx]
dens = np.select([b == 2, b == 5, b == 0, b == 1, b == 6, b == 4, b == 3, b == 7], [.50, .55, .50, .62, .78, .78, .82, 2], 1)
ok &= f > dens
r = hsh(qx, qy, 83)
regions = np.array([reg_of[i] for i in ids] + ['none'])
reg = regions[np.where(own[jy, jx] >= 0, own[jy, jx], NC)]
latj = lat[jy]
lon_ok_med = (latj > 30) & (latj < 46)
def typ(bb, rg, rr, lt, mediterranean):
    if bb == 3: return 'cactus' if rg == 'americas' and rr < .5 else ('rock' if rr < .7 else 'shrub')
    if bb == 7: return None
    if bb == 6: return 'rock' if rr < .5 else 'pine_snow' if rr < .8 else 'shrub'
    if bb == 5: return 'pine_snow' if lt > 62 and rr < .3 else 'pine'
    if bb == 4: return 'rock' if rr < .6 else 'shrub'
    if bb == 1: return 'acacia' if rg == 'africa' or rg == 'oceania' else ('shrub' if rr < .6 else 'rock')
    if bb == 2: return 'palm' if rr < .55 else 'bush' if rr < .8 else 'jungle'
    if rg == 'east_asia': return 'cherry' if rr < .35 else 'pine' if rr < .6 else 'bamboo' if rr < .8 else 'oak'
    if mediterranean and rg in ('europe', 'west_central_asia', 'africa'): return 'cypress' if rr < .35 else 'olive' if rr < .75 else 'bush'
    return 'oak' if rr < .55 else 'pine' if rr < .75 else 'bush'
for y, x, bb, rg, rr, lt, md, k in zip(jy[ok], jx[ok], b[ok], reg[ok], r[ok], latj[ok], lon_ok_med[ok], own[jy[ok], jx[ok]]):
    t = typ(bb, rg, rr, lt, md)
    if t: cand.append([int(x), int(y), t, int(k)])

# ---------------------------------------------------------------- outputs
pal_img = Image.fromarray(img).quantize(colors=255, method=Image.Quantize.MAXCOVERAGE, dither=Image.Dither.NONE)
pal_img.save('dist/terrain.png', optimize=True)
info = np.zeros((H, W, 3), np.uint8)
info[..., 0] = np.where(own >= 0, own + 1, 0)
info[..., 1] = np.clip(np.where(L, 0, dw), 0, 255).astype(np.uint8)
info[..., 2] = np.clip(np.where(L, dl, 0), 0, 255).astype(np.uint8)
info[..., 1][cliffany] = 255                               # cliffs count as solid, never sea
Image.fromarray(info).save('dist/info.png', optimize=True)
json.dump({'W': W, 'H': H, 'FS': F['FS'], 'ids': ids, 'props': cand}, open('build/art.json', 'w'))
print('terrain', W, H, 'props', len(cand))
