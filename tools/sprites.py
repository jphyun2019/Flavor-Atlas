"""Map prop sprites (trees, shrubs, rocks) in a Stardew-like leaf-cluster style, several variants per type.

How a tree is built:
  - canopy: a silhouette (union of ellipses) filled dark, then covered with small hand-drawn leaf stamps
    laid top to bottom so each row overlaps the one above like scales. A stamp's tone comes from where it
    sits in the canopy (upper-left lit, lower-right in shade), so the light reads as one direction.
  - a few stamps are skipped so dark gaps and branches show through, as in Stardew's trees.
  - trunk: tapered, widening into roots, bark streaks, darkened where the canopy shades it.
  - outline: the darkest tone of the same material, never black.
  - ground blend: grass blades over the roots and a soft two-level shadow, both drawn by the runtime
    from the ground colour under the tree, so a tree in tundra gets tundra grass, in savanna dry grass.

Alpha codes in build/props.png:
  255 pixel | 128 shadow core | 100 shadow rim | 50 light grass blade | 40 dark grass blade
"""
import json, math, random
import numpy as np
from PIL import Image

def hx(c): c = c.lstrip('#'); return (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16))
def sh(c, f): return tuple(max(0, min(255, int(v * f))) for v in c)

class Cv:
    def __init__(s, w, h):
        s.w, s.h = w, h; s.c = np.zeros((h, w, 3), np.uint8); s.a = np.zeros((h, w), np.uint8)
        s.solid = np.zeros((h, w), bool)
    def px(s, x, y, col, a=255):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < s.w and 0 <= y < s.h:
            if a == 255: s.c[y, x] = col if isinstance(col, tuple) else hx(col); s.solid[y, x] = True
            s.a[y, x] = a
    def get(s, x, y): return 0 <= x < s.w and 0 <= y < s.h and s.solid[y, x]

def ellipse_mask(w, h, parts):
    y, x = np.mgrid[0:h, 0:w]; m = np.zeros((h, w), bool)
    for (cx, cy, rx, ry) in parts: m |= ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1
    return m

def shadow(s, cx, cy, rx, ry):
    for y in range(s.h):
        for x in range(s.w):
            q = ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2
            if s.a[y, x] == 0 and q <= 1.0: s.a[y, x] = 128 if q <= .55 else 100

def outline(s, col, below_only=False):
    o = s.solid.copy(); n = np.zeros_like(o)
    n[1:] |= o[:-1]; n[:-1] |= o[1:]; n[:, 1:] |= o[:, :-1]; n[:, :-1] |= o[:, 1:]
    m = n & ~o
    s.c[m] = hx(col) if isinstance(col, str) else col; s.a[m] = 255; s.solid |= m

# ---------------------------------------------------------------- leaves
# stamps point down; h highlight, m mid, s shade, o separation line (drawn first, overwritten by neighbours)
LEAVES = {
 'broad': [[".hh.", "hmmm", "mmms", ".mso", "..o."],
           [".hhm.", "hmmmm", "mmmms", ".mmso", "..so."],
           ["hh..", "hmm.", "mmms", ".mso", "..o."],
           ["..hh", ".mmh", "mmms", "omms", ".o.."]],
 'small': [[".h.", "hms", ".so"], ["hh.", "mms", ".so"], [".hh", "mms", "os."]],
 'needle':[[".h.", "hm.", "mms", ".s.", ".o."], [".h.", ".mh", "smm", ".s.", ".o."], ["h..", "mm.", ".ms", "..o"]],
 'big':   [["..hh..", ".hmmmh", "hmmmms", "mmmmso", ".mmso.", "..so.."], [".hhh..", "hmmmm.", "mmmmms", ".mmmso", "..mso.", "...o.."]],
}

def disk(r):
    R = int(math.ceil(r)); out = []
    for v in range(-R, R + 1):
        for u in range(-R, R + 1):
            if (u + .5 - .5) ** 2 + (v * 1.12) ** 2 <= r * r + .3: out.append((u, v))
    return out

def leafy(s, region, ramp, rnd, kind='broad', step=None, skip=0., light=(-.55, -.8), bias=0., snow=None, vines=None, r=(3.2, 4.2)):
    """Cover region with leaf clumps, drawn top to bottom so each row overlaps the one above.
    Every clump: mid body, shaded lower-right crescent, 1px dark underside line, bright upper-left rim,
    a 2px glint. Tone (which three ramp steps) comes from the clump's position: upper-left is lit."""
    R = [hx(c) for c in ramp]
    mg = int(math.ceil(r[1])) + 2                                   # keep every clump and its outline on the canvas
    yy_, xx_ = np.mgrid[0:s.h, 0:s.w]
    region = region & (yy_ >= mg) & (xx_ >= mg) & (xx_ <= s.w - 1 - mg)
    ys, xs = np.nonzero(region)
    if not len(ys): return
    y0, y1, x0, x1 = ys.min(), ys.max(), xs.min(), xs.max()
    cx, cy, rx, ry = (x0 + x1) / 2, (y0 + y1) / 2, max(1, (x1 - x0) / 2), max(1, (y1 - y0) / 2)
    # deep interior fill so any gap reads as shade inside the crown
    from scipy import ndimage as ndi
    inner = ndi.binary_erosion(region, iterations=2)
    s.c[inner] = R[0]; s.a[inner] = 255; s.solid[inner] = True
    rr = (r[0] + r[1]) / 2
    dx, dy = step or (rr * 1.55, rr * 1.15)
    pts = []; row = 0; yy = y0 + rr * .6
    while yy <= y1 - rr * .3:
        xx = x0 + (row % 2) * dx / 2 + rnd.uniform(0, dx * .3)
        while xx <= x1:
            jx, jy = xx + rnd.uniform(-.8, .8), yy + rnd.uniform(-.6, .6)
            if region[min(s.h - 1, int(jy)), min(s.w - 1, int(jx))]: pts.append((jx, jy))
            xx += dx
        yy += dy; row += 1
    for (jx, jy) in pts:
        if rnd.random() < skip: continue
        rad = rnd.uniform(*r)
        nx, ny = (jx - cx) / rx, (jy - cy) / ry
        lit = light[0] * nx + light[1] * ny + bias + rnd.uniform(-.22, .22)
        t = 0 if lit < -.3 else 1 if lit < .3 else 2
        o_, s_, m_, h_ = R[t], R[t + 1], R[t + 2], R[t + 3]
        glint = R[min(5, t + 3)] if t < 2 else R[5]
        sn = snow is not None and ny < .2 and rnd.random() < snow
        if sn: m_, h_, glint = hx('#e4f0f4'), hx('#ffffff'), hx('#ffffff')
        cells = disk(rad); cs = set(cells)
        for (u, v) in cells:
            X, Y = int(round(jx)) + u, int(round(jy)) + v
            if not (0 <= X < s.w and 0 <= Y < s.h): continue
            below = (u, v + 1) not in cs
            d = (u * .55 + v) / rad
            if below: col = o_
            elif d > .32: col = s_
            elif (u + v * 1.2) / rad < -.62: col = h_
            else: col = m_
            if sn and v < 0: col = h_ if (u, v - 1) not in cs else m_
            s.c[Y, X] = col; s.a[Y, X] = 255; s.solid[Y, X] = True
        gx, gy = int(round(jx - rad * .35)), int(round(jy - rad * .5))
        for X in (gx, gx + 1):
            if 0 <= X < s.w and 0 <= gy < s.h and s.solid[gy, X]: s.c[gy, X] = glint

# ---------------------------------------------------------------- trunks
BARK = {'oak': ['#3b2514', '#6b4424', '#94632f', '#bb8a4c'], 'cherry': ['#331d1c', '#5c3530', '#82503f', '#a6705a'],
        'olive': ['#33301f', '#5d5636', '#857a4f', '#aa9e70'], 'palm': ['#3d2a18', '#7a5532', '#a77a49', '#cfa46c'],
        'birch': ['#3a3a3a', '#9ea3a3', '#d9dbd6', '#f6f6f0'], 'pine': ['#2e1c12', '#5a3820', '#7e5430', '#a2723f'],
        'baobab': ['#3e2e22', '#7a6150', '#a08670', '#c4ab92']}

def trunk(s, cx, top, bot, wt, wb, P, lean=0., roots=2, rnd=None, streaks=True):
    P = [hx(c) for c in P]
    for y in range(top, bot + 1):
        t = (y - top) / max(1, bot - top)
        half = wt / 2 + (wb - wt) / 2 * t ** 2.6
        c = cx + lean * (1 - t)
        xl, xr = int(round(c - half)), int(round(c + half)) - 1
        for x in range(xl, xr + 1):
            f = (x - xl) / max(1, xr - xl)
            col = P[3] if f < .2 else P[2] if f < .62 else P[1]
            if streaks and xr - xl >= 4 and 0 < x - xl < xr - xl and ((x - int(c) + 9) % 4 == 0) and (y + x) % 7 > 1: col = P[1] if f < .62 else P[0]
            s.px(x, y, col)
    if roots:
        c = cx; half = wb / 2
        for side in (-1, 1):
            for k in range(roots):
                L = 2 + k + (rnd.randint(0, 1) if rnd else 0)
                bx = c + side * (half - 1 - k * 2)
                for u in range(L):
                    s.px(bx + side * u, bot - (1 if u < L - 1 else 0) + (1 if u >= L - 1 else 0) * 0, P[1] if u else P[2])
                s.px(bx + side * (L - 1), bot, P[0])

def branches(s, cx, y0, spec, P):
    P = [hx(c) for c in P]
    for (dx, dy, n) in spec:
        for k in range(n):
            x, y = cx + dx * k / n * n, y0 + dy * k / n * n
            s.px(cx + dx * k, y0 + dy * k, P[1]); s.px(cx + dx * k + (1 if dx < 0 else -1), y0 + dy * k, P[2])

def shade_under(s, region, P, rows=3):
    """trunk pixels right under the canopy are in shadow"""
    bottom = np.zeros(s.w, int) - 1
    for x in range(s.w):
        ys = np.nonzero(region[:, x])[0]
        if len(ys): bottom[x] = ys.max()
    D = hx(P[0]); M = hx(P[1])
    for x in range(s.w):
        if bottom[x] < 0: continue
        for r in range(1, rows + 1):
            y = bottom[x] + r
            if 0 <= y < s.h and s.solid[y, x] and not region[y, x]: s.c[y, x] = D if r == 1 else M if r == 2 else s.c[y, x]

def grass_base(s, cx, y, span, rnd, n=None):
    """grass blades over the roots, coloured from the ground by the runtime"""
    pts = [-span, -span + 2, -span // 2, span // 2, span - 2, span] if n is None else n
    for dx in pts:
        x = int(cx + dx + rnd.randint(-1, 1))
        for (u, v, a) in ((0, 0, 40), (0, -1, 40), (-1, -1, 50), (1, -2, 50), (0, -2, 50), (1, 0, 40)):
            X, Y = x + u, y + v
            if 0 <= X < s.w and 0 <= Y < s.h and (s.a[Y, X] in (0, 100, 128) or v == 0): s.c[Y, X] = 0; s.a[Y, X] = a; s.solid[Y, X] = False

# ---------------------------------------------------------------- tree builders
G_OAK = [['#173b22', '#24572b', '#357a32', '#4f9e37', '#7cc03f', '#b8e05a'],
         ['#183d26', '#235a30', '#2f7737', '#46983c', '#6fb948', '#a7d965'],
         ['#1b3c1f', '#2b5a26', '#3e7c2b', '#5c9f34', '#8bc24a', '#c8e26d']]
G_CHERRY = ['#5c2742', '#8a3d63', '#bc5f88', '#e58cb0', '#f6b8d0', '#ffe4ee']
G_OLIVE = ['#2c3620', '#43502f', '#5f6f42', '#7f8f58', '#a6b37c', '#d0d9a8']
G_JUNGLE = ['#0f2f1c', '#174526', '#1f6331', '#2f853b', '#52a845', '#94d15f']
G_PINE = ['#0f2e26', '#174233', '#215a3e', '#2f7649', '#4b9655', '#7dbf6a']
G_ACACIA = ['#2d3d17', '#435a1f', '#5d7a28', '#7b9a33', '#a3bd4b', '#d0de78']
G_BIRCH = ['#2b4318', '#3f6020', '#5a8428', '#7aa832', '#a6c94a', '#d8ea7a']
G_BUSH = G_OAK[1]
G_DRY = ['#3d3820', '#5a522e', '#7c723f', '#9c9152', '#beb26d', '#dfd59a']
G_CYP = ['#122a1c', '#1c3d26', '#28552f', '#36703a', '#55904a', '#86b865']

def broadleaf(seed, ramp, bark='oak', w=36, h=46, kind='broad', cherry=False, vines=0):
    rnd = random.Random(seed); s = Cv(w, h)
    cx = w / 2 + rnd.uniform(-1, 1); base = h - 4
    shadow(s, cx + 2, base, w * .36, 4.2)
    mg = 7 if kind == 'big' else 6
    ch = h * rnd.uniform(.54, .6)                      # canopy height
    cyc = mg + ch * .6
    rx = (w / 2 - mg) / 1.12
    parts = [(cx, cyc, rx * rnd.uniform(.9, 1.0), ch * .5)]
    for _ in range(rnd.randint(3, 5)):
        a = rnd.uniform(-math.pi * .9, -math.pi * .1); r = rnd.uniform(.3, .5)
        parts.append((cx + math.cos(a) * rx * r, cyc + math.sin(a) * ch * .26, rx * rnd.uniform(.45, .6), ch * rnd.uniform(.26, .33)))
    parts.append((cx + rnd.uniform(-2, 2), cyc + ch * .14, rx * .82, ch * .3))
    region = ellipse_mask(w, h, parts)
    cb = int(np.nonzero(region.any(1))[0].max())
    lean = rnd.uniform(-1.6, 1.6)
    trunk(s, cx, cb - 8, base, 5, 9, BARK[bark], lean=lean, roots=2, rnd=rnd)
    # branches into the canopy, visible through gaps
    BP = [hx(c) for c in BARK[bark]]
    for side in (-1, 1):
        L = rnd.randint(5, 8)
        for k in range(L): s.px(cx + lean + side * (1 + k * .8), cb - 4 - k, BP[1]); s.px(cx + lean + side * (k * .8), cb - 4 - k, BP[2])
    leafy(s, region, ramp, rnd, kind=kind, skip=.05, r=(3.1, 4.1) if kind == 'big' else (2.6, 3.5))
    # re-show branch pixels in the bottom gaps (leafy skipped stamps leave dark fill)
    shade_under(s, region, BARK[bark], 3)
    if cherry:
        for _ in range(int(w * h / 60)):
            x, y = rnd.randrange(w), rnd.randrange(h)
            if region[y, x] and s.solid[y, x] and rnd.random() < .5: s.px(x, y, '#ffffff')
    if vines:
        for _ in range(vines):
            x = rnd.randint(int(cx - rx * .7), int(cx + rx * .7)); col = np.nonzero(region[:, x])[0]
            if not len(col): continue
            for k in range(rnd.randint(3, 6)): s.px(x, col.max() + k, ramp[2] if k % 2 else ramp[3])
    outline(s, sh(hx(ramp[0]), .8))
    grass_base(s, cx, base, 5, rnd)
    return s

def olive(seed, w=32, h=34):
    rnd = random.Random(seed); s = Cv(w, h); cx = w / 2; base = h - 4
    shadow(s, cx + 1, base, w * .4, 3.6)
    parts = [(cx + rnd.uniform(-6.5, -4.5), 13 + rnd.uniform(-1, 1), 6, 4.8), (cx + rnd.uniform(4.5, 6.5), 12 + rnd.uniform(-1, 1), 6.2, 4.8),
             (cx + rnd.uniform(-2, 2), 10, 6, 4.5), (cx, 16, 8, 3.6)]
    region = ellipse_mask(w, h, parts)
    cb = int(np.nonzero(region.any(1))[0].max())
    P = [hx(c) for c in BARK['olive']]
    # gnarled trunk: two twisting stems that join
    for y in range(cb - 3, base + 1):
        t = (y - cb) / max(1, base - cb)
        for k, off in enumerate((-2.5 + 2 * t + math.sin(y * .7) * .6, 1.5 - 1.5 * t + math.sin(y * .5 + 1) * .6)):
            x = int(round(cx + off))
            s.px(x, y, P[3] if k == 0 else P[2]); s.px(x + 1, y, P[2]); s.px(x + 2, y, P[1])
    s.px(cx - 3, base, P[1]); s.px(cx + 4, base, P[1]); s.px(cx - 4, base, P[0]); s.px(cx + 5, base, P[0])
    leafy(s, region, G_OLIVE, rnd, kind='small', r=(2.3, 3.0), skip=.1)
    shade_under(s, region, BARK['olive'], 2)
    outline(s, sh(hx(G_OLIVE[0]), .8)); grass_base(s, cx, base, 5, rnd)
    return s

def pine(seed, snow=False, w=28, h=50):
    """Stacked tiers drawn bottom-up so each upper tier hangs in front of the one below and casts a
    shadow line on it. Each tier: lit left third, mid, shaded right third, needle strokes, drooping hem."""
    rnd = random.Random(seed); s = Cv(w, h); cx = w / 2; base = h - 4
    shadow(s, cx + 2, base, w * .38, 3.8)
    trunk(s, cx, base - 9, base, 4, 6, BARK['pine'], roots=1, rnd=rnd, streaks=False)
    R = [hx(c) for c in G_PINE]; SN = [hx(c) for c in ('#9fbccb', '#dbeaf0', '#ffffff')]
    n = 4; topy = 2; boty = base - 6
    span = boty - topy; tiers = []
    for i in range(n):
        t0 = topy + span * (i * .22) - (1 if i else 0)
        t1 = topy + span * (.34 + i * .22)
        hw = 4 + (w / 2 - 7) * (i + 1) / n
        tiers.append((int(t0), int(min(boty, t1)), hw))
    occ = np.zeros((h, w), bool)
    for i, (t0, t1, hw) in reversed(list(enumerate(tiers))):
        ph = rnd.randint(0, 2)
        for y in range(t0, t1 + 1):
            f = ((y - t0) / max(1, t1 - t0)) ** .9
            half = .8 + hw * f
            for x in range(int(cx - half - 1), int(cx + half + 2)):
                d = x + .5 - cx
                if abs(d) > half: continue
                hem = y >= t1 - 1
                if y == t1 and (x + ph) % 3 == 0: continue                # scalloped hem: gaps
                q = d / max(1, half)
                col = R[4] if q < -.45 else R[3] if q < .15 else R[2]
                sub = (t1 - y) % 4                                          # inner branch layers
                if sub == 0 and y > t0 + 2 and (x + ph + y) % 3 != 0: col = R[2] if q < .15 else R[1]
                elif sub == 1 and y > t0 + 2 and (x + ph + y) % 3 == 1: col = R[2]
                elif sub == 3 and q < .3 and y > t0 + 1: col = R[5] if q < -.45 else R[4]
                if hem: col = R[2] if q < .15 else R[1]
                if snow and (y - t0 < (2 if i else 3)) and q < .6:
                    col = SN[2] if q < -.1 else SN[1]
                if snow and y - t0 == (2 if i else 3) and q < .6 and (x + ph) % 3 == 0: col = SN[1]
                s.px(x, y, col); occ[y, x] = True
        # drooping hem points under every third column
        for x in range(int(cx - hw), int(cx + hw) + 1):
            if (x + ph) % 3 == 1 and 0 <= t1 + 1 < h and 0 <= x < w: s.px(x, t1 + 1, R[1])
        # the tier below is shaded just under this one
        for x in range(w):
            for k in (2, 3):
                y = t1 + k
                if 0 <= y < h and s.solid[y, x] and not occ[y - k + 1, x] is False and y < base - 4:
                    pass
    # shadow line: pixels of a lower tier directly under an upper tier's hem (snow sits there instead)
    for i, (t0, t1, hw) in enumerate(tiers[:-1]):
        nhw = tiers[i + 1][2]
        for x in range(int(cx - nhw - 1), int(cx + nhw) + 2):
            if not (0 <= x < w): continue
            y = t1 + 2
            if 0 <= y < h and s.solid[y, x]:
                if snow:
                    s.c[y, x] = SN[2] if x < cx + 1 else SN[1]
                    if y + 1 < h and s.solid[y + 1, x]: s.c[y + 1, x] = SN[1] if (x % 3) else SN[0]
                else: s.c[y, x] = R[1]
    outline(s, sh(R[0], .8)); grass_base(s, cx, base, 4, rnd, n=[-4, -2, 2, 4])
    return s

def cypress(seed, w=16, h=46):
    rnd = random.Random(seed); s = Cv(w, h); cx = w / 2; base = h - 4
    shadow(s, cx + 1, base, w * .5, 3)
    trunk(s, cx, base - 5, base, 3, 4, BARK['pine'], roots=0, streaks=False)
    y, x = np.mgrid[0:h, 0:w]
    hh = base - 4; f = (y - 5) / (hh - 4)
    half = np.where(f < .55, 1 + 5.2 * np.sqrt(np.clip(f / .55, 0, 1)), 6.2 - 2.4 * ((f - .55) / .45) ** 2)
    region = (y >= 5) & (y <= hh) & (np.abs(x + .5 - cx) <= np.minimum(half, w / 2 - 5) + rnd.uniform(-.4, .4))
    leafy(s, region, G_CYP, rnd, kind='small', r=(2.3, 3.0), skip=.03, light=(-1.0, -.2))
    outline(s, sh(hx(G_CYP[0]), .8)); grass_base(s, cx, base, 3, rnd, n=[-3, 3])
    return s

def palm(seed, w=46, h=48):
    """Curved ringed trunk; fronds are a rib with leaflets hanging from it, back fronds darker."""
    rnd = random.Random(seed); s = Cv(w, h); base = h - 4; P = [hx(c) for c in BARK['palm']]
    bend = rnd.choice([-1, 1]) * rnd.uniform(2, 6); topy = 13
    shadow(s, w / 2 + bend * .5 + 3, base, w * .3, 3.4)
    pts = []
    for y in range(topy, base + 1):
        t = (base - y) / (base - topy); x = w / 2 + bend * t * t
        pts.append((x, y)); wd = 4 if y > base - 3 else 3
        for u in range(wd):
            ring = (y - topy) % 3 == 0
            col = P[3] if u == 0 else P[1] if u == wd - 1 else P[2]
            if ring: col = P[2] if u == 0 else P[0] if u == wd - 1 else P[1]
            s.px(x - wd / 2 + u, y, col)
    s.px(pts[-1][0] - 3, base, P[1]); s.px(pts[-1][0] + 2, base, P[1])
    hx_, hy = pts[0][0], pts[0][1] - 1
    FR = [hx(c) for c in ['#163a1d', '#22592a', '#2f7a33', '#45983c', '#6cb84a', '#a2d867']]
    base_a = [-2.95, -2.45, -1.95, -1.25, -.7, -.2, 3.35, -.0 + .3]
    fronds = sorted([(a + rnd.uniform(-.12, .12), 0 if a in (-1.95, -1.25) else 1) for a in base_a], key=lambda f: f[1])
    for (a, layer) in fronds:
        back = layer == 0
        L = rnd.uniform(17, 21) if not back else rnd.uniform(11, 14)
        droop = rnd.uniform(.03, .042) if abs(math.cos(a)) > .5 else .012
        side = 1 if math.cos(a) >= 0 else -1
        last = None; k = 0
        for step in range(int(L * 3)):
            t = step / 3; x = hx_ + math.cos(a) * t; y = hy + math.sin(a) * t * .6 + droop * t * t
            p = (int(round(x)), int(round(y)))
            if p == last: continue
            last = p; k += 1
            lw = max(1, int(round(4.8 * math.sin(math.pi * min(1, (t + 2.5) / (L + 2.5))))))
            if k % 2 == 0:                                   # comb of leaflets, with gaps between
                for q in range(1, lw + 1):
                    c = (FR[1] if q == lw else FR[2]) if back else (FR[2] if q == lw else FR[3] if q > 1 else FR[4])
                    s.px(x + side * round(q * .5), y + q, c)
                    if abs(math.cos(a)) < .6: s.px(x - side * round(q * .5), y + q, c)
            s.px(x, y, FR[2] if back else FR[5] if k % 3 == 0 else FR[4])
    for (u, v) in ((0, 0), (-1, 1), (1, 1), (0, 1), (-1, 0), (1, 0)): s.px(hx_ + u, hy + v + 1, '#6b4a26')
    s.px(hx_ - 1, hy + 2, '#8a5a2a'); s.px(hx_ + 1, hy + 3, '#6b4a26')
    outline(s, sh(FR[0], .8)); grass_base(s, pts[-1][0], base, 4, rnd, n=[-4, -2, 3, 5])
    return s

def acacia(seed, w=44, h=34):
    rnd = random.Random(seed); s = Cv(w, h); cx = w / 2 + rnd.uniform(-2, 2); base = h - 4; P = [hx(c) for c in BARK['pine']]
    shadow(s, cx + 1, base, w * .36, 3.2)
    cy = 9 + rnd.uniform(-1, 1)
    region = ellipse_mask(w, h, [(cx, cy, w * .36, 5), (cx - w * .18, cy + 1.5, w * .22, 4.2), (cx + w * .2, cy + 1, w * .2, 4.5), (cx, cy - 2, w * .26, 3.5)])
    cb = int(np.nonzero(region.any(1))[0].max())
    for y in range(cb - 2, base + 1):
        x = cx + (base - y) * .08
        s.px(x, y, P[3]); s.px(x + 1, y, P[2]); s.px(x + 2, y, P[1])
    for side in (-1, 1):
        for k in range(9): s.px(cx + 1 + side * (2 + k), cb + 2 - k * .7, P[2]); s.px(cx + 1 + side * (2 + k), cb + 3 - k * .7, P[1])
    s.px(cx - 1, base, P[1]); s.px(cx + 3, base, P[1])
    leafy(s, region, G_ACACIA, rnd, kind='small', r=(2.3, 3.0), skip=.05, light=(-.4, -1.0))
    outline(s, sh(hx(G_ACACIA[0]), .8)); grass_base(s, cx + 1, base, 4, rnd, n=[-4, -2, 3, 5])
    return s

def baobab(seed, w=32, h=40):
    rnd = random.Random(seed); s = Cv(w, h); cx = w / 2; base = h - 4; P = BARK['baobab']
    shadow(s, cx + 2, base, w * .4, 3.6)
    for y in range(16, base + 1):
        t = (y - 16) / (base - 16); half = 3 + 5.5 * math.sin(min(1, t * 1.15) * math.pi * .62)
        for x in range(int(cx - half), int(cx + half)):
            f = (x - cx + half) / (2 * half)
            col = P[3] if f < .22 else P[2] if f < .65 else P[1]
            if (x * 3 + y // 3) % 9 == 0 and .15 < f < .85: col = hx(P[1]) if f < .65 else hx(P[0])
            s.px(x, y, col if isinstance(col, tuple) else hx(col))
    Q = [hx(c) for c in P]
    for k, (dx, L) in enumerate(((-1, 6), (1, 6), (-.4, 5), (.5, 4))):
        for q in range(L): s.px(cx + dx * q * 1.2 + (k - 1.5), 16 - q * .9, Q[2]); s.px(cx + dx * q * 1.2 + (k - 1.5) + 1, 16 - q * .9, Q[1])
    region = ellipse_mask(w, h, [(cx - 7, 10, 6, 3.2), (cx + 6, 9, 6.5, 3), (cx, 8, 5, 2.6)])
    leafy(s, region, G_ACACIA, rnd, kind='small', r=(2.3, 3.0), skip=.08)
    outline(s, sh(hx(P[0]), .9)); grass_base(s, cx, base, 7, rnd, n=[-8, -5, 5, 8])
    return s

def birch(seed, w=24, h=46):
    rnd = random.Random(seed); s = Cv(w, h); cx = w / 2; base = h - 4
    shadow(s, cx + 2, base, w * .4, 3.4)
    region = ellipse_mask(w, h, [(cx, 16, 7.5, 10), (cx - 4, 20, 5.5, 6.5), (cx + 4, 19, 5.5, 6.5)])
    P = [hx(c) for c in BARK['birch']]
    for y in range(8, base + 1):
        for u in range(3): s.px(cx - 1 + u, y, P[3] if u == 0 else P[2] if u == 1 else P[1])
        if (y * 5) % 7 == 0: s.px(cx - 1 + (y % 2), y, P[0])
    leafy(s, region, G_BIRCH, rnd, kind='small', r=(2.3, 3.0), skip=.12)
    shade_under(s, region, BARK['birch'], 2)
    outline(s, sh(hx(G_BIRCH[0]), .8)); grass_base(s, cx, base, 3, rnd, n=[-3, 3])
    return s

def bamboo(seed, w=24, h=44):
    rnd = random.Random(seed); s = Cv(w, h); base = h - 4
    shadow(s, w / 2 + 1, base, w * .42, 3)
    G = [hx(c) for c in ['#2f5d22', '#4f8a33', '#78b44a', '#a6d468']]
    stalks = sorted([(rnd.randint(3, 6) + 5, rnd.randint(2, 8)), (rnd.randint(9, 12) + 5, rnd.randint(0, 4)), (rnd.randint(15, 19) + 4, rnd.randint(4, 10))], key=lambda t: t[1])
    for (x0, top) in stalks:
        for y in range(top, base + 1):
            node = (y - top) % 7 == 6
            s.px(x0, y, G[3] if not node else G[1]); s.px(x0 + 1, y, G[2] if not node else G[0]); s.px(x0 + 2, y, G[1] if not node else G[0])
        for yy in range(top + 2, top + 26, 7):
            side = 1 if (yy // 7) % 2 else -1
            for t in range(1, 6):
                X = x0 + 1 + side * (t + 1); Y = yy - (t // 2) + (1 if t > 3 else 0)
                s.px(X, Y, G[2] if t < 4 else G[3]); s.px(X, Y + 1, G[1])
    outline(s, sh(G[0], .75)); grass_base(s, w / 2, base, 7, rnd, n=[-8, -4, 0, 4, 8])
    return s

def cactus(seed, w=22, h=34):
    rnd = random.Random(seed); s = Cv(w, h); base = h - 4
    shadow(s, w / 2 + 1, base, w * .4, 3)
    G = [hx(c) for c in ['#1f4a2c', '#2f6f3c', '#47924b', '#6bb35c', '#9fd780']]
    def col(x0, y0, y1, wd):
        for y in range(y0, y1 + 1):
            for u in range(wd):
                c = G[4] if u == 0 else G[1] if u == wd - 1 else (G[3] if u % 2 else G[2])
                if y == y0 and (u == 0 or u == wd - 1): continue
                s.px(x0 + u, y, c)
    cx = w // 2 - 2
    top = rnd.randint(3, 6); col(cx, top, base, 5)
    la, ra = rnd.randint(11, 16), rnd.randint(8, 13)
    col(cx - 5, la - rnd.randint(5, 8), la + 3, 3); col(cx - 3, la + 1, la + 3, 3)
    if rnd.random() < .7: col(cx + 6, ra - rnd.randint(4, 7), ra + 2, 3); col(cx + 4, ra, ra + 2, 3)
    for y in range(top + 2, base - 1, 3): s.px(cx + 2, y, '#e9f2c7')
    if rnd.random() < .5: s.px(cx + 2, top - 1, '#ff7fa8'); s.px(cx + 1, top, '#ffb0c8')
    outline(s, sh(G[0], .8))
    return s

def bush(seed, ramp=G_BUSH, w=20, h=16, berries=None):
    rnd = random.Random(seed); s = Cv(w, h); cx = w / 2; base = h - 3
    shadow(s, cx + 1, base, w * .45, 2.6)
    region = ellipse_mask(w, h, [(cx, base - 5, w * .42, 4.5), (cx - 4, base - 6, 4.5, 4.5), (cx + 4, base - 5.5, 4.5, 4.2), (cx + rnd.uniform(-2, 2), base - 8.5, 4, 3.5)])
    region[base:] = False
    leafy(s, region, ramp, rnd, kind='small', r=(2.3, 3.0), skip=.04)
    if berries:
        for _ in range(rnd.randint(4, 7)):
            ys, xs = np.nonzero(region & s.solid)
            k = rnd.randrange(len(ys)); s.px(xs[k], ys[k], berries); s.px(xs[k] - 1, ys[k] - 1, sh(hx(berries), 1.2) if berries != '#ffffff' else '#ffffff')
    outline(s, sh(hx(ramp[0]), .8)); grass_base(s, cx, base, 6, rnd, n=[-7, -3, 3, 7])
    return s

def rock(seed, w=20, h=15, mossy=False):
    rnd = random.Random(seed); s = Cv(w, h); base = h - 3
    shadow(s, w / 2 + 1, base, w * .45, 2.6)
    S_ = [hx(c) for c in ['#4b4f55', '#6d737a', '#90979e', '#b5bcc1', '#dde2e4']]
    stones = [(w / 2 + rnd.uniform(-1, 1), base - 4.5, rnd.uniform(6, 7.5), rnd.uniform(4.2, 5))]
    if rnd.random() < .6: stones.append((w / 2 + rnd.choice([-6, 6]), base - 2.2, 3.4, 2.4))
    y, x = np.mgrid[0:h, 0:w]
    for (cx, cy, rx, ry) in stones:
        q = ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2
        m = q <= 1
        nx, ny = (x + .5 - cx) / rx, (y + .5 - cy) / ry
        lit = -.6 * nx - .8 * ny
        tone = np.where(lit > .45, 4, np.where(lit > .05, 3, np.where(lit > -.45, 2, 1)))
        for t in range(1, 5):
            mm = m & (tone == t); s.c[mm] = S_[t]; s.a[mm] = 255; s.solid[mm] = True
        # a facet line and a crack
        fl = m & (np.abs(nx * .7 - ny + .1) < .09) & (ny < .3); s.c[fl] = S_[2]
        if rnd.random() < .6:
            cxk = int(cx + rx * .25)
            for k in range(3): s.px(cxk + (k % 2), int(cy - 1 + k), S_[1])
    if mossy:
        M = [hx(c) for c in ['#3f7a36', '#5d9c3f', '#89c050']]
        for xx in range(w):
            col = np.nonzero(s.solid[:, xx])[0]
            if len(col) and rnd.random() < .7:
                y0 = col.min(); s.px(xx, y0, M[2] if xx % 3 else M[1]);
                if rnd.random() < .5: s.px(xx, y0 + 1, M[0])
    outline(s, sh(S_[0], .8)); grass_base(s, w / 2, base, 6, rnd, n=[-7, 6])
    return s

# ---------------------------------------------------------------- variants
V = {}
for i in range(4):
    V[f'oak{i}'] = broadleaf(100 + i, G_OAK[i % 3], 'oak', w=40 + 2 * (i % 2), h=42 + 2 * (i // 2))
    V[f'cherry{i}'] = broadleaf(200 + i, G_CHERRY, 'cherry', w=40, h=41 + i, cherry=True)
    V[f'jungle{i}'] = broadleaf(300 + i, G_JUNGLE, 'oak', w=44, h=44, kind='big', vines=2 + i % 2)
    V[f'olive{i}'] = olive(400 + i, w=34, h=32)
    V[f'pine{i}'] = pine(500 + i, w=24, h=38 + 2 * i)
    V[f'pine_snow{i}'] = pine(600 + i, True, w=24, h=36 + 2 * i)
    V[f'cypress{i}'] = cypress(700 + i, w=18, h=34 + 2 * i)
    V[f'palm{i}'] = palm(800 + i, w=56, h=40)
    V[f'acacia{i}'] = acacia(900 + i, w=42, h=30)
    V[f'bush{i}'] = bush(1000 + i, G_OAK[i % 3], w=24, h=18, berries=[None, '#e8344a', '#ffffff', '#ff8db0'][i])
    V[f'shrub{i}'] = bush(1100 + i, G_DRY, w=20, h=15)
    V[f'rock{i}'] = rock(1200 + i, w=24, h=16, mossy=i % 2 == 1)
    V[f'cactus{i}'] = cactus(1300 + i, h=30)
    V[f'bamboo{i}'] = bamboo(1400 + i, w=34, h=38)
for i in range(3):
    V[f'baobab{i}'] = baobab(1500 + i, w=34, h=34)
    V[f'birch{i}'] = birch(1600 + i, w=26, h=38)

# ---------------------------------------------------------------- floating things (drawn by the runtime, bobbing)
def ascii_sprite(rows, pal):
    h, w = len(rows), max(len(r) for r in rows); s = Cv(w, h)
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch in pal: s.px(x, y, pal[ch])
    return s
WOOD = {'o': '#4a2e17', 'd': '#7a4f2a', 'm': '#a06a3a', 'l': '#c9925a', 'e': '#e2bf8a', 'r': '#8a5a30', 'g': '#5d9c3f', 'G': '#8cc65a'}
V['log0'] = ascii_sprite([
 "..oooooooooooo..",
 ".ollllllllllleo.",
 "omdmmmmrmmmmmeeo",
 "oddddddddddddero",
 ".ooooooooooooo..", ], WOOD)
V['log1'] = ascii_sprite([
 "...gG...........",
 ".oooooooooooo...",
 "olllllllllleeo..",
 "ommmrmmmmmmeeo..",
 "oddddddddddero..",
 ".ooooooooooooo..", ], WOOD)
V['drift0'] = ascii_sprite([
 "..........ol.",
 ".oooo....olo.",
 "ollllooooldo.",
 "ommmmmmmmdo..",
 ".oooooooooo..", ], WOOD)
V['barrel0'] = ascii_sprite([
 ".oooooo.",
 "olllleeo",
 "oddddddo",
 "ommmmlmo",
 "oddddddo",
 ".oooooo.", ], WOOD)
V['crate0'] = ascii_sprite([
 "oooooooo",
 "olelleeo",
 "omdmmmdo",
 "omdmdmdo",
 "oddddddo",
 "oooooooo", ], WOOD)
V['buoy0'] = ascii_sprite([
 "...o...",
 "..ooo..",
 ".owrwo.",
 "orrwrro",
 ".ooooo.", ], {'o': '#5a2020', 'r': '#e04a3c', 'w': '#fff4ea'})

# atlas: pack in rows, record x, y, w, h and the ground line (lowest solid row)
ROWW = 640; x0 = y0 = rowh = 0; meta = {}; place = []
for k, s in V.items():
    if x0 + s.w > ROWW: x0 = 0; y0 += rowh + 2; rowh = 0
    place.append((k, x0, y0)); rowh = max(rowh, s.h); x0 += s.w + 2
Ht = y0 + rowh
atlas = np.zeros((Ht, ROWW, 4), np.uint8)
for k, ax, ay in place:
    s = V[k]
    atlas[ay:ay + s.h, ax:ax + s.w, :3] = s.c; atlas[ay:ay + s.h, ax:ax + s.w, 3] = s.a
    rows = np.nonzero((s.a > 0).any(1))[0]
    base = int(np.nonzero(((s.a == 255) | (s.a == 40)).any(1))[0].max())
    meta[k] = [ax, ay, s.w, s.h, base]
Image.fromarray(atlas, 'RGBA').save('build/props.png')
json.dump(meta, open('build/props.json', 'w'))

# preview on grass, as the runtime composes it
GR = np.array(hx('#6cb243'), float)
prev = np.zeros((Ht + 8, ROWW + 8, 3), np.uint8); prev[:] = hx('#6cb243')
reg = prev[4:4 + Ht, 4:4 + ROWW].astype(float); a = atlas[..., 3]
for code, f in ((128, .72), (100, .86)): reg[a == code] *= f
reg[a == 40] = GR * .74; reg[a == 50] = np.minimum(255, GR * 1.14 + 8)
reg[a == 255] = atlas[..., :3][a == 255]
prev[4:4 + Ht, 4:4 + ROWW] = reg.astype(np.uint8)
Image.fromarray(prev).resize(((ROWW + 8) * 3, (Ht + 8) * 3), Image.NEAREST).save('build/props_preview.png')
print(len(meta), 'sprites, atlas', ROWW, Ht)
