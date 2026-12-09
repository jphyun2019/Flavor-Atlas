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
FS = F['FS']; K2 = (2 / FS) ** 2                         # size thresholds were tuned at FS=2
L = drop_small(L, int(90 * K2))                         # islets too small to read
lakes = ~L; lab, k = ndi.label(lakes); sz = ndi.sum(lakes, lab, range(1, k+1))
edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
small = np.zeros(k+1, bool); small[1:] = sz < 600 * K2; small[edge] = False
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
SAND, SAND2, WETSAND = hx('#f6dc96'), hx('#e8c880'), hx('#e2c27e')
ROCK = {'earth': [(196, 138, 88), (160, 106, 66), (120, 80, 52)],          # the cliff colours the earlier map used
        'stone': [(186, 184, 176), (150, 148, 142), (112, 110, 106)]}
WD = [(44, 108, 176), (52, 124, 192), (64, 146, 208), (86, 178, 222), (112, 204, 228), (150, 222, 232)]   # deep -> shallow
FOAM = (214, 244, 250)

img = np.zeros((H, W, 3), np.uint8)
def paint(mask, col): img[mask] = hx(col) if isinstance(col, str) else col

# ---------------------------------------------------------------- water: wide smooth depth bands, pale surf band at the shore
dws = ndi.gaussian_filter(np.minimum(dw, 120).astype(np.float32), 2.5) * FS            # world units from land
dws = dws + np.where(dws > 30, (smooth_noise(30, 31) - .5) * 34, 0)
bands = [170, 130, 88, 52, 26, 11]                                                   # band edges in world units
lvl = np.zeros((H, W), np.uint8) + 6
for i, edge in enumerate(bands[::-1]):                                               # 18 -> 5, 32 -> 4, ...
    lvl[dws >= edge] = 5 - i
img[~L] = np.array(WD + [FOAM], np.uint8)[np.clip(lvl, 0, 6)][~L]

# ---------------------------------------------------------------- cliffs under every coast that faces down the screen
CR = 6                                                                               # cliff height px: 3 bands x 2 rows
up = np.full((H, W), 99, np.int16); cur = np.full(W, 99, np.int16)
for j in range(H):
    cur = np.where(L[j], 0, np.minimum(cur + 1, 99)); up[j] = cur
dn = np.full((H, W), 99, np.int16); cur = np.full(W, 99, np.int16)
for j in range(H - 1, -1, -1):
    cur = np.where(L[j], 0, np.minimum(cur + 1, 99)); dn[j] = cur
cliff = np.zeros((H, W), np.int8) - 1
cand_c = (~L) & (up >= 1) & (up <= CR)
gap = cand_c & (dn <= (CR - up + 1))                                                 # land again just below: a channel
cl = np.where(cand_c & ~gap, up, 0)
cliff[cl > 0] = (cl[cl > 0] - 1).astype(np.int8)
cliffany = cliff >= 0
img[gap] = SAND
above_bio = np.zeros((H, W), np.uint8)
for r in range(1, CR + 1):
    sel = cliff == r - 1
    above_bio[sel] = np.roll(bio, r, axis=0)[sel]
cold = np.isin(above_bio, [6, 7])
for kind, msk in (('earth', ~cold), ('stone', cold)):
    pal = np.array(ROCK[kind], np.float32)
    for r in range(CR):
        sel = (cliff == r) & msk
        band = r // 2
        col = np.repeat(pal[band][None], sel.sum(), 0)
        xs_ = xx[sel]
        col[(xs_ % 7 == 0) | ((xs_ + 3) % 11 == 0)] *= .84                         # vertical joints
        if r % 2 == 1 and band < 2: col *= .9                                         # ledge line between bands
        if r == 0: col *= .72                                                         # shade under the grass lip
        img[sel] = col.astype(np.uint8)
# shadow on the water at the cliff foot
foot = (~L) & ~cliffany & ~gap & (up > CR) & (up <= CR + 4)
img[foot] = (img[foot] * .82).astype(np.uint8)

# ---------------------------------------------------------------- land
below = np.full((H, W), 99, np.int16); cur = np.full(W, 99, np.int16)
for j in range(H - 1, -1, -1):
    cur = np.where(~L[j], 0, np.minimum(cur + 1, 99)); below[j] = cur
lipmask = L & (below <= 1)                                  # last land row over water: bright grass lip
beach = L & (dl <= 3.2) & (below > 4) & (bio != 7)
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
img[beach & (dl <= 1.2)] = WETSAND
img[beach & (dl > 2.2) & (xx % 11 == 0) & (yy % 5 == 0)] = SAND2
behind = L & ~beach & ndi.binary_dilation(beach, disk(1))
for b, p in PAL.items():
    s = behind & (bio == b) & (b != 3); img[s] = hx(p[3])
# cliff lip: the last land row over a cliff is a bright grass lip
for b, p in PAL.items():
    s = lipmask & (bio == b); img[s] = hx(p[1])

# grass tufts: hand-drawn two-tone motifs (d = dark blade, l = lit tip) on a 12px grid; the hash only
# picks which motif and whether a tile gets one
MOT = [
 ["..l..", ".ldl.", "d.d.d"],
 [".l.l.", "ld.dl", ".d.d."],
 ["l...", "dl.l", ".dd."],
 ["..l.l", ".l.d.", "dd.d."],
]
TG = 12
gy, gx = np.mgrid[0:(H // TG) + 1, 0:(W // TG) + 1]
hv = hsh(gx, gy, 7)
inner = L & ~beach & ~dirt & (dl > 3) & ~ndi.binary_dilation(lipmask, np.ones((3, 1), bool))
for mi, mot in enumerate(MOT):
    sel_tiles = (hv >= mi * .1) & (hv < (mi + 1) * .1)       # 40% of tiles get a tuft
    ox, oy = 2 + (mi * 3) % 5, 2 + (mi * 5) % 6
    for r, row in enumerate(mot):
        for c, ch in enumerate(row):
            if ch == '.': continue
            ty, tx = gy[sel_tiles] * TG + oy + r, gx[sel_tiles] * TG + ox + c
            ok = (ty < H) & (tx < W); ty, tx = ty[ok], tx[ok]
            m = inner[ty, tx] & (bio[ty, tx] != 3) & (bio[ty, tx] != 7)
            ty, tx = ty[m], tx[m]
            for b, p in PAL.items():
                s_ = bio[ty, tx] == b
                img[ty[s_], tx[s_]] = hx(p[4]) if ch == 'd' else hx(p[1])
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
# groves from smooth noise (so open land stays open), one candidate per 12px cell, sorted back to front
NV = {'baobab': 3, 'birch': 3}
forest = smooth_noise(40, 71) + (smooth_noise(15, 73) - .5) * .3
cand = []
PG = 12
qy, qx = np.mgrid[0:H // PG, 0:W // PG]
jy = (qy * PG + 2 + hsh(qx, qy, 81) * (PG - 4)).astype(int); jx = (qx * PG + 2 + hsh(qx, qy, 82) * (PG - 4)).astype(int)
ok = L[jy, jx] & (dl[jy, jx] > 7) & ~dirt[jy, jx] & ~meadow[jy, jx]
f = forest[jy, jx]; b = bio[jy, jx]
dens = np.select([b == 2, b == 5, b == 0, b == 1, b == 6, b == 4, b == 3, b == 7], [.56, .58, .58, .68, .82, .84, .88, 2], 1)
ok &= f > dens
r = hsh(qx, qy, 83); rv = hsh(qx, qy, 84)
regions = np.array([reg_of[i] for i in ids] + ['none'])
reg = regions[np.where(own[jy, jx] >= 0, own[jy, jx], NC)]
latj = lat[jy]
lon_ok_med = (latj > 30) & (latj < 46)
def typ(bb, rg, rr, lt, mediterranean):
    if bb == 3: return 'cactus' if rg == 'americas' and rr < .55 else ('rock' if rr < .35 else 'shrub')
    if bb == 7: return None
    if bb == 6: return 'rock' if rr < .45 else 'pine_snow' if rr < .8 else 'shrub'
    if bb == 5: return 'pine_snow' if lt > 62 and rr < .3 else 'birch' if rr > .82 else 'pine'
    if bb == 4: return 'rock' if rr < .25 else 'shrub' if rr < .8 else 'pine'
    if bb == 1:
        if rg == 'africa': return 'baobab' if rr < .14 else 'acacia' if rr < .75 else 'shrub'
        if rg == 'oceania': return 'acacia' if rr < .6 else 'shrub'
        return 'shrub' if rr < .8 else 'rock'
    if bb == 2: return 'palm' if rr < .5 else 'jungle' if rr < .8 else 'bush'
    if rg == 'africa': return 'jungle' if rr < .35 else 'palm' if rr < .55 else 'acacia' if rr < .75 else 'baobab' if rr < .85 else 'bush'
    if rg == 'southeast_asia': return 'palm' if rr < .35 else 'jungle' if rr < .6 else 'bamboo' if rr < .75 else 'bush'
    if rg == 'south_asia': return 'palm' if rr < .3 else 'jungle' if rr < .6 else 'bush' if rr < .8 else 'oak'
    if rg == 'east_asia': return 'cherry' if rr < .3 else 'pine' if rr < .55 else 'bamboo' if rr < .72 else 'oak' if rr < .9 else 'bush'
    if mediterranean and rg in ('europe', 'west_central_asia', 'africa'): return 'cypress' if rr < .35 else 'olive' if rr < .75 else 'bush'
    return 'oak' if rr < .55 else 'pine' if rr < .72 else 'birch' if rr < .8 and lt > 45 else 'bush'
for y, x, bb, rg, rr, v, lt, md, k in zip(jy[ok], jx[ok], b[ok], reg[ok], r[ok], rv[ok], latj[ok], lon_ok_med[ok], own[jy[ok], jx[ok]]):
    t = typ(bb, rg, rr, lt, md)
    if t: cand.append([int(x), int(y), t + str(int(v * NV.get(t, 4))), int(k)])
cand.sort(key=lambda c: c[1])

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
