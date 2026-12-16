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
import json, gc, numpy as np, resource, time, sys
_t0 = time.time()
def mem(tag): print(f'[{time.time()-_t0:6.1f}s] {tag}: peak {resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1e6:.2f} GB', flush=True)
from scipy import ndimage as ndi
from PIL import Image

F = json.load(open('build/fine.json')); W, H = F['W'], F['H']
B = json.load(open('build/biomes.json'))
D = json.load(open('data/cuisine_data.json'))
rd = lambda k: np.fromfile(f'build/fine_{k}.bin', np.uint8).reshape(H, W)
L = rd('L').astype(bool); O = rd('O').astype(np.int32); Z = rd('Z')
yy, xx = np.mgrid[0:H, 0:W].astype(np.int32)

def hx(c): c = c.lstrip('#'); return np.array([int(c[i:i+2], 16) for i in (0, 2, 4)], np.uint8)
def hsh(a, b, s=0):
    h = (a.astype(np.int64) * 374761393 + b.astype(np.int64) * 668265263 + s * 2246822519) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return ((h ^ (h >> 16)) & 0xffffffff) / 4294967296.0
def smooth_noise(scale, seed):
    """Low-frequency value noise, bilinear on a coarse lattice: smooth, never speckled."""
    gw, gh = W // scale + 3, H // scale + 3
    g = hsh(*np.mgrid[0:gh, 0:gw][::-1], seed)
    return ndi.map_coordinates(g.astype(np.float32), [yy / np.float32(scale), xx / np.float32(scale)], order=3, mode='nearest', output=np.float32)
def disk(r): y, x = np.ogrid[-r:r+1, -r:r+1]; return x*x + y*y <= r*r + r
def drop_small(mask, n):
    lab, k = ndi.label(mask); sz = ndi.sum(mask, lab, range(1, k+1))
    keep = np.zeros(k+1, bool); keep[1:] = sz >= n; return keep[lab]

mem('land shape')
# ---------------------------------------------------------------- land shape
lat = np.array([v if v is not None else 0 for v in B['lat']], float)
wave = (smooth_noise(60, 3)[0] - .5) * 18 + 70          # wavy Arctic edge instead of a hard cut
L &= ~(yy < wave[None, :].astype(int))
L = ndi.gaussian_filter(L.astype(np.float32), 2.2) > .5      # smooth the coastline at this resolution
L = ndi.binary_opening(L, disk(1)); L = ndi.binary_closing(L, disk(1))
L_raw = L.copy()
FS = F['FS']; K2 = (2 / FS) ** 2                         # size thresholds were tuned at FS=2
L = drop_small(L, int(90 * K2))                         # islets too small to read
lakes = ~L; lab, k = ndi.label(lakes); sz = ndi.sum(lakes, lab, range(1, k+1))
edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
small = np.zeros(k+1, bool); small[1:] = sz < 120 * K2; small[edge] = False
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

mem('owners')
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

del O, valid, iy, ix; gc.collect()
mem('distances')
# ---------------------------------------------------------------- distances
dw = ndi.distance_transform_edt(~L).astype(np.float32)                     # water: distance to land
dl = ndi.distance_transform_edt(L).astype(np.float32)                      # land: distance to water

mem('biomes')
# ---------------------------------------------------------------- biomes
# 0 temperate 1 savanna 2 tropical 3 desert 4 highland 5 taiga 6 tundra 7 ice
wx = (smooth_noise(90, 11) - .5) * 70 + (smooth_noise(30, 13) - .5) * 18; wy = (smooth_noise(90, 12) - .5) * 70 + (smooth_noise(30, 14) - .5) * 18
Zw = ndi.map_coordinates(Z, [np.clip(yy + wy, 0, H-1), np.clip(xx + wx, 0, W-1)], order=0)
zmap = np.array([0, 1, 2, 3, 4, 7], np.uint8)
bio = zmap[Zw]
latp = lat.astype(np.float32)[yy] + (smooth_noise(50, 21) - .5) * 4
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
WD = [(28, 92, 184), (34, 112, 206), (40, 140, 224), (58, 176, 236), (92, 210, 240), (146, 230, 244)]   # deep -> shallow
FOAM = (218, 248, 252)

img = np.zeros((H, W, 3), np.uint8)
def paint(mask, col): img[mask] = hx(col) if isinstance(col, str) else col

del wx, wy, Zw, latp; gc.collect()
mem('water: wide smooth depth bands')
# ---------------------------------------------------------------- water: wide smooth depth bands, pale surf band at the shore
dws = ndi.gaussian_filter(np.minimum(dw, 120).astype(np.float32), 2.5) * FS            # world units from land
dws = dws + np.where(dws > 30, (smooth_noise(30, 31) - .5) * 34, 0)
bands = [170, 130, 88, 52, 26, 11]                                                   # band edges in world units
lvl = np.zeros((H, W), np.uint8) + 6
for i, edge in enumerate(bands[::-1]):                                               # 18 -> 5, 32 -> 4, ...
    lvl[dws >= edge] = 5 - i
img[~L] = np.array(WD + [FOAM], np.uint8)[np.clip(lvl, 0, 6)][~L]
# designed wave marks across open water (light crest over a darker trough), on a staggered 14x10 grid
WAVE = [[".llll.", "d....d"], ["lll.", "...d"], [".lll", "d..."]]
wy_, wx_ = np.mgrid[0:H // 10 + 1, 0:W // 14 + 1]
wh = hsh(wx_, wy_, 201)
for mi, mot in enumerate(WAVE):
    sel_t = (wh >= mi * .14) & (wh < (mi + 1) * .14)
    for r_, row in enumerate(mot):
        for c_, ch in enumerate(row):
            if ch == '.': continue
            ty = wy_[sel_t] * 10 + 3 + r_; tx = wx_[sel_t] * 14 + (wy_[sel_t] % 2) * 7 + 2 + c_
            ok = (ty < H) & (tx < W); ty, tx = ty[ok], tx[ok]
            m = ~L[ty, tx] & (lvl[ty, tx] <= 4); ty, tx = ty[m], tx[m]
            col = img[ty, tx].astype(np.float32)
            img[ty, tx] = np.clip(col * 1.13 + 14, 0, 255).astype(np.uint8) if ch == 'l' else (col * .9).astype(np.uint8)

mem('cliffs under every coast that ')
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
shore = (~L) & ~cliffany & ~gap & (dw <= 3.0)                      # sand at water level along every coast
under = (~L) & ~cliffany & ~gap & (up > CR) & (up <= CR + 3)          # and at the foot of every cliff
sandw = shore | under
img[sandw] = SAND
img[sandw & ((dw > 2.0) | (under & (up == CR + 3)))] = WETSAND
img[sandw & ((xx + 2 * (yy // 4)) % 9 == 0) & (yy % 4 == 1) & (dw <= 2.0)] = SAND2
foot = under & (up == CR + 1)
img[foot] = (img[foot] * .8).astype(np.uint8)                           # cliff shadow on the sand
wfoot = (~L) & ~cliffany & ~gap & ~sandw & (up > CR + 3) & (up <= CR + 5)
img[wfoot] = (img[wfoot] * .86).astype(np.uint8)

mem('land')
# ---------------------------------------------------------------- land
below = np.full((H, W), 99, np.int16); cur = np.full(W, 99, np.int16)
for j in range(H - 1, -1, -1):
    cur = np.where(~L[j], 0, np.minimum(cur + 1, 99)); below[j] = cur
lipmask = L & (below <= 1)                                  # last land row over water: bright grass lip
over_cliff = np.zeros_like(L)                                  # land within 8 rows straight above a cliff top
for r in range(1, 9): over_cliff |= np.roll(cliff == 0, -r, axis=0)
over_cliff = ndi.binary_dilation(over_cliff, np.ones((1, 3), bool))
beach = np.zeros_like(L)                                        # beaches now sit at water level (see shore above)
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
rank = np.array([4, 2, 5, 0, 1, 6, 3, 3], np.int8)
rk = rank[bio]
for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)):
    nb = np.roll(np.roll(rk, -dy, 0), -dx, 1); nbl = np.roll(np.roll(L, -dy, 0), -dx, 1)
    e = L & nbl & (nb < rk) & ~beach
    for b, p in PAL.items():
        s = e & (bio == b); img[s] = hx(p[3])

# beaches: sand with a wet band at the waterline and a grass edge behind
img[beach] = SAND
img[beach & (dl <= 1.6)] = WETSAND
img[beach & (dl > 2.6) & ((xx + 2 * (yy // 4)) % 9 == 0) & (yy % 4 == 1)] = SAND2
img[beach & (dl > 2.6) & ((xx + 2 * (yy // 4)) % 9 == 1) & (yy % 4 == 1)] = SAND2
behind = L & ~beach & ndi.binary_dilation(beach, disk(1))
for b, p in PAL.items():
    s = behind & (bio == b) & (b != 3); img[s] = hx(p[3])
# cliff lip: the last land row over a cliff is a bright grass lip
for b, p in PAL.items():
    s = lipmask & (bio == b); img[s] = hx(p[1])

inner = L & ~beach & ~dirt & (dl > 3) & ~ndi.binary_dilation(lipmask, np.ones((3, 1), bool))
GREEN = np.isin(bio, [0, 1, 2, 4, 5, 6])
def motifs(MOT, TG, frac, seed, mask, colfn):
    """stamp hand-drawn motifs on a TG grid; frac of tiles get one, the hash picks which"""
    gy, gx = np.mgrid[0:(H // TG) + 1, 0:(W // TG) + 1]
    hv = hsh(gx, gy, seed); step = frac / len(MOT)
    for mi, mot in enumerate(MOT):
        sel_tiles = (hv >= mi * step) & (hv < (mi + 1) * step)
        mw, mh = max(len(r_) for r_ in mot), len(mot)
        ox = (hsh(gx[sel_tiles], gy[sel_tiles], seed + 2) * max(1, TG - mw)).astype(int)   # each tile places its motif anywhere inside
        oy = (hsh(gx[sel_tiles], gy[sel_tiles], seed + 3) * max(1, TG - mh)).astype(int)
        cidx = (hsh(gx[sel_tiles], gy[sel_tiles], seed + 1) * 97).astype(int)
        for r, row in enumerate(mot):
            for c, ch in enumerate(row):
                if ch == '.': continue
                ty, tx = gy[sel_tiles] * TG + oy + r, gx[sel_tiles] * TG + ox + c
                ok = (ty < H) & (tx < W); ty, tx, ci = ty[ok], tx[ok], cidx[ok]
                m = mask[ty, tx]; ty, tx, ci = ty[m], tx[m], ci[m]
                img[ty, tx] = colfn(ch, ty, tx, ci)
def grass_col(ch, ty, tx, ci):
    out = np.zeros((len(ty), 3), np.uint8)
    for b, pp in PAL.items():
        s_ = bio[ty, tx] == b
        out[s_] = hx(pp[4]) if ch == 'd' else hx(pp[1]) if ch == 'l' else hx(pp[2])
    return out
# 1) grass tufts everywhere green
TUFT = [["l...l", "d.l.d", "d.d.d"], [".l..", "ld.l", "dd.d"], ["l.l.", "d.dl", "d.d."], [".l.l", "ldld", "d.d."],
        ["..l", "l.d", "d.d"], ["l..", "dl.", "dd."]]
motifs(TUFT, 9, .62, 7, inner & GREEN, grass_col)
# 2) long-grass fields: patches of dense blade texture laid on a 5x4 lattice
tall = L & (smooth_noise(22, 91) + (smooth_noise(9, 93) - .5) * .3 > .63) & inner & np.isin(bio, [0, 1, 2, 5])
tall = ndi.binary_opening(tall, disk(2))
motifs([["l..", "d.l", "d.d"], [".l.", "ld.", "dd."], ["..l", "l.d", "d.d"], ["l.l", "d.d", "d.d"]], 6, .75, 95, tall, grass_col)
# 3) flowers: dense in meadows, scattered across grass
FL = [hx('#ffffff'), hx('#ffd84a'), hx('#ff8db0'), hx('#b994ff'), hx('#ff9d4d'), hx('#ff5d6c')]
def flower_col(ch, ty, tx, ci):
    if ch == 'c': return np.repeat(hx('#ffe9a0')[None], len(ty), 0)
    if ch == 's': return grass_col('d', ty, tx, ci)
    return np.array(FL)[ci % len(FL)]
FLOW = [[".p.", "pcp", ".p.", ".s."], ["p.....", ".....p", "...p..", "..s..."], [".p..p.", "pcp.s.", ".p...."], ["..p.", ".pcp", "..s."]]
fl_ok = inner & np.isin(bio, [0, 2, 5])
motifs(FLOW, 7, .5, 9, fl_ok & meadow, flower_col)
motifs(FLOW, 13, .14, 19, fl_ok & ~meadow, flower_col)
motifs([["p"], [".p", "p."]], 11, .12, 29, inner & np.isin(bio, [1, 6]), lambda ch, ty, tx, ci: np.array([hx('#fff3b0'), hx('#e8e0ff')])[ci % 2])

del rk, patch, dws; gc.collect()
mem('water decorations (baked, desi')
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
SHAD = sprite(["..ssss..", ".ssssss.", "ssssssss", ".ssssss.", "..ssss.."], {'s': '#0a2c55'})
def stampb(spr, x, y, a):
    """blend a stamp into the water: a = how much of the object shows through"""
    h, w = spr.shape[:2]; x0, y0 = x - w // 2, y - h // 2
    if x0 < 0 or y0 < 0 or x0 + w >= W or y0 + h >= H: return
    m = (spr[..., 3] > 0) & ~L[y0:y0+h, x0:x0+w] & ~cliffany[y0:y0+h, x0:x0+w]
    reg_ = img[y0:y0+h, x0:x0+w]
    reg_[m] = (reg_[m] * (1 - a) + spr[..., :3][m] * a).astype(np.uint8)
UROCK = [sprite(["..ooo...", ".olllo..", "ollmmmo.", "ommmmmdo", ".odddoo."], {'o': '#234055', 'l': '#6f8a98', 'm': '#50697a', 'd': '#38516a'}),
         sprite(["...oo.....", "..olmo.oo.", ".olmmooldo", "ommmdoommo", ".oooo.ooo."], {'o': '#234055', 'l': '#6f8a98', 'm': '#50697a', 'd': '#38516a'})]
WEED = [sprite([".k..k.", ".j.k..", "k..j.k", ".j.j.j", "j.jj.j", ".jjj.."], {'k': '#3f9c74', 'j': '#1f6a58'}),
        sprite(["..k...", ".j.k..", ".j..k.", "j..j..", ".jj.j.", "..jj.."], {'k': '#3f9c74', 'j': '#1f6a58'})]
CORAL = [sprite(["p..p.", "pp.p.", ".ppp.", "..p.."], {'p': '#ff7f8f'}), sprite([".o.o", "oo.o", ".oo.", ".o.."], {'o': '#ffa35c'}),
         sprite(["y.y.y", ".yyy.", "..y.."], {'y': '#ffd25c'})]
ROCKF = sprite(["..ffff..", ".foooof.", "fohhllof", "ollllmmo", "ommmmddo", ".oddddo."],
               {'o': '#3d4a55', 'h': '#e3e8ea', 'l': '#b9c2c7', 'm': '#8f9aa1', 'd': '#6b767d', 'f': '#e8fbff'})
reg_of = {c['id']: c['region'] for c in D['cuisines']}
_, (niy4, nix4) = ndi.distance_transform_edt(own[::4, ::4] < 0, return_indices=True)
TROP = ('southeast_asia', 'oceania', 'south_asia', 'africa', 'americas')
floats = []
G2 = 16; py_, px_ = np.mgrid[0:H // G2, 0:W // G2]
cy = (py_ * G2 + 3 + (hsh(px_, py_, 61) * (G2 - 6))).astype(int); cx = (px_ * G2 + 3 + (hsh(px_, py_, 62) * (G2 - 6))).astype(int)
pick = hsh(px_, py_, 63); pk2 = hsh(px_, py_, 64)
for y, x, p_, q in zip(cy.ravel(), cx.ravel(), pick.ravel(), pk2.ravel()):
    if L[y, x] or cliffany[y, x]: continue
    d = dw[y, x] * FS / 2                                       # distance to land in old (FS=2) pixels
    oy_, ox_ = niy4[y // 4, x // 4] * 4, nix4[y // 4, x // 4] * 4; o = own[oy_, ox_]; bb = bio[oy_, ox_]
    rg = reg_of.get(ids[o] if o >= 0 else '', '')
    v = int(q * 97)
    if d > 70:
        if p_ < .006: floats.append([int(x), int(y), ['barrel0', 'crate0', 'log0', 'drift0'][v % 4]])
        elif d < 140 and p_ < .05: stampb(WEED[v % 2], x, y, .35)
        elif d < 160 and p_ < .09: stampb(UROCK[v % 2], x, y, .3)
        continue
    if 6 <= d <= 16 and p_ < .05: stamp(ROCKF, x, y)
    elif 4 <= d <= 10 and p_ > .9 and bb in (0, 2) and rg in ('east_asia', 'southeast_asia', 'south_asia'): stampb(SHAD, x + 1, y + 4, .3); stamp(LILY, x, y)
    elif 2.5 <= d <= 5 and p_ > .94 and bb in (0, 5): stamp(REED, x, y)
    elif 5 <= d <= 30 and p_ < .26 and rg in TROP and bb in (0, 1, 2): stampb(CORAL[v % 3], x, y, .55)
    elif 5 <= d <= 45 and p_ < .3: stampb(WEED[v % 2], x, y, .6)
    elif 8 <= d <= 60 and p_ < .4: stampb(UROCK[v % 2], x, y, .5)
    elif 10 <= d <= 60 and p_ > .975: floats.append([int(x), int(y), ['log0', 'log1', 'drift0', 'buoy0'][v % 4]])

mem('props: placements only (blitte')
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
# spacing: candidates sit on a 12px grid but canopies are 20 to 56px wide, so thin them in hash order.
# Two props keep apart by a share of their half widths (y counts 1.5x, since rows behind may tuck in a little);
# the share varies per prop so groves stay irregular. Rocks keep the same rule as trees.
PW = {k: v[2] for k, v in json.load(open('build/props.json')).items()}
pr = hsh(np.array([c[0] for c in cand]), np.array([c[1] for c in cand]), 85)
BK = 64; grid = {}; kept = []
for i in np.argsort(pr):
    x, y, t, _ = cand[i]; ra = PW.get(t, 24) * .5; sa = .5 + pr[i] * .14
    gx, gy = x // BK, y // BK; ok_ = True
    for yy in (gy - 1, gy, gy + 1):
        for xx in (gx - 1, gx, gx + 1):
            for (x2, y2, rb, sb) in grid.get((xx, yy), ()):
                need = (ra + rb) * (sa + sb) * .5
                if (x - x2) ** 2 + ((y - y2) * 1.5) ** 2 < need * need: ok_ = False; break
            if not ok_: break
        if not ok_: break
    if ok_: grid.setdefault((gx, gy), []).append((x, y, ra, sa)); kept.append(cand[i])
print('props kept', len(kept), 'of', len(cand))
cand = kept
cand.sort(key=lambda c: c[1])

for _n in ('up', 'dn', 'below', 'cl', 'above_bio', 'over_cliff', 'shore', 'under', 'sandw', 'GREEN', 'tall', 'fl_ok', 'forest', 'niy4', 'nix4'):
    globals().pop(_n, None)
gc.collect()
mem('outputs')
# ---------------------------------------------------------------- outputs
pal_img = Image.fromarray(img).quantize(colors=255, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
pal_img.save('dist/terrain.png', optimize=True)
info = np.zeros((H, W, 3), np.uint8)
info[..., 0] = np.where(own >= 0, own + 1, 0)
info[..., 1] = np.clip(np.where(L, 0, dw), 0, 255).astype(np.uint8)
info[..., 2] = np.clip(np.where(L, dl, 0), 0, 255).astype(np.uint8)
info[..., 1][cliffany] = 255                               # cliffs count as solid, never sea
Image.fromarray(info).save('dist/info.png', optimize=True)
by_, bx_ = np.nonzero(meadow[::23, ::23] & inner[::23, ::23] & np.isin(bio[::23, ::23], [0, 2, 5]))
bugs = [[int(x) * 23, int(y) * 23] for y, x in zip(by_, bx_) if hsh(np.array([x]), np.array([y]), 301)[0] < .5]
json.dump({'W': W, 'H': H, 'FS': F['FS'], 'ids': ids, 'props': cand, 'floats': floats, 'bugs': bugs}, open('build/art.json', 'w'))
print('terrain', W, H, 'props', len(cand), 'floats', len(floats), 'bugs', len(bugs))
