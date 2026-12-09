"""Map prop sprites (trees, shrubs, rocks), built from deliberate shapes with fixed shading rules.

Each canopy is a stack of round leaf clumps drawn back to front. Every clump gets the same treatment:
lower-right shade, upper-left highlight, a 2px glint, and a 1px separation line where it overlaps the
clump behind it. The silhouette gets a coloured outline (a darker shade of the leaves, never black).
Alpha 255 = pixel, alpha 128 = ground shadow (the runtime darkens the ground there).
"""
import json, numpy as np
from PIL import Image
def hx(c): c = c.lstrip('#'); return np.array([int(c[i:i+2], 16) for i in (0, 2, 4)], np.uint8)
class S:
    def __init__(s, w, h): s.w, s.h = w, h; s.c = np.zeros((h, w, 3), np.uint8); s.a = np.zeros((h, w), np.uint8); s.tag = np.zeros((h, w), np.int16)
    def put(s, m, col, tag=0): s.c[m] = hx(col); s.a[m] = 255; s.tag[m] = tag
    def grid(s): return np.mgrid[0:s.h, 0:s.w]
def shadow(s, cx, cy, rx, ry):
    y, x = s.grid(); m = ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1
    m &= s.a == 0; s.a[m] = 128
def trunk(s, x0, y0, w, h, P, roots=True):
    y, x = s.grid(); m = (x >= x0) & (x < x0 + w) & (y >= y0) & (y < y0 + h)
    s.put(m, P[1]); s.put(m & (x == x0), P[0]); s.put(m & (x >= x0 + w - 1), P[2])
    s.put(m & (y >= y0 + h - 2) & (x == x0 + w - 2), P[2])
    if roots:
        b = y0 + h - 1
        s.put((y == b) & ((x == x0 - 1) | (x == x0 + w)), P[2]); s.put((y == b) & (x == x0 - 2), P[2])
def canopy(s, clumps, P, tag=1):
    """P = [highlight, light, mid, dark, line]"""
    y, x = s.grid(); prev = np.zeros((s.h, s.w), bool)
    for (cx, cy, r) in clumps:
        d = np.hypot(x + .5 - cx, (y + .5 - cy) * 1.08)
        m = d <= r
        s.put(m, P[2], tag)
        s.put(m & ((x + .5 - cx) * .55 + (y + .5 - cy) > r * .32), P[3], tag)
        s.put(m & ((x + .5 - cx) + (y + .5 - cy) * 1.1 < -r * .55) & (d < r - 1), P[1], tag)
        gx, gy = int(cx - r * .45), int(cy - r * .5)
        if 0 <= gy < s.h and 0 <= gx + 1 < s.w: s.put((y == gy) & ((x == gx) | (x == gx + 1)), P[0], tag)
        edge = m & ~np.pad(m, 1)[2:, 1:-1] | m & ~np.pad(m, 1)[1:-1, 2:]
        sep = edge & prev & (((x + .5 - cx) + (y + .5 - cy)) > 0)
        s.put(sep, P[4], tag)
        prev |= m
def outline(s, col):
    o = s.a == 255; n = np.zeros_like(o)
    n[1:] |= o[:-1]; n[:-1] |= o[1:]; n[:, 1:] |= o[:, :-1]; n[:, :-1] |= o[:, 1:]
    m = n & ~o; s.c[m] = hx(col); s.a[m] = 255
LEAF = {
 'oak':    ['#d9f08a', '#8fd05a', '#5fae45', '#3f8a37', '#2d6a2c'],
 'cherry': ['#fff2f7', '#ffd1e2', '#f4a3c2', '#d97ba3', '#a8557d'],
 'olive':  ['#e2ebc0', '#b8c98c', '#93a96a', '#73894f', '#566a3c'],
 'jungle': ['#b9ef7a', '#62c050', '#3f9b42', '#2a7a37', '#1e5a2b'],
 'acacia': ['#e6f2a0', '#a6cc5c', '#7fae44', '#5e8a34', '#466a28'],
 'bush':   ['#c9ee88', '#86c958', '#5aa944', '#3e8737', '#2d652b'],
 'shrub':  ['#e8e2a6', '#c3bb74', '#a39b58', '#837b44', '#625b33'],
}
OUT = {'oak': '#24502a', 'cherry': '#7d3d5c', 'olive': '#3e4c2c', 'jungle': '#173f22', 'acacia': '#344f1f', 'bush': '#21492a', 'shrub': '#4a4427'}
BARK = ['#a8784a', '#7f5532', '#5b3a21']
def round_tree(kind, w=30, h=36):
    s = S(w, h); shadow(s, w / 2 + 1, h - 3, w * .36, 3.2)
    trunk(s, w // 2 - 2, h - 15, 5, 12, BARK)
    canopy(s, [(w*.5, 11, 8.5), (w*.27, 15, 6.5), (w*.73, 15, 6.5), (w*.37, 20, 6.5), (w*.63, 20.5, 6.5), (w*.5, 18, 7)], LEAF[kind])
    if kind == 'cherry':
        y, x = s.grid(); s.put((s.tag == 1) & (x % 5 == 1) & (y % 4 == 2) & ((x // 5 + y // 4) % 2 == 0), '#ffffff', 1)
    outline(s, OUT[kind]); return s
def olive(w=30, h=30):
    s = S(w, h); shadow(s, w / 2 + 1, h - 3, w * .38, 3)
    y, x = s.grid()
    s.put((x >= 14) & (x <= 16) & (y >= h - 14) & (y < h - 2), BARK[1]); s.put((x == 14) & (y >= h - 14) & (y < h - 2), BARK[0])
    s.put((y == h - 10) & (x >= 10) & (x <= 14), BARK[1]); s.put((y == h - 11) & (x >= 17) & (x <= 20), BARK[1])
    canopy(s, [(9, 12, 6), (21, 11, 6.5), (15, 9, 6.5), (11, 16, 5), (20, 16, 5)], LEAF['olive'])
    outline(s, OUT['olive']); return s
def pine(snow=False, w=24, h=38):
    s = S(w, h); shadow(s, w / 2 + 1, h - 3, w * .34, 3)
    trunk(s, w // 2 - 2, h - 8, 4, 6, BARK)
    y, x = s.grid(); cx = w / 2
    G = ['#7fc07a', '#4f9a5c', '#36794a', '#255a39']
    for i, (top, bot, hw) in enumerate([(2, 13, 5), (8, 21, 8), (14, 30, 10.5)]):
        t = (y - top) / (bot - top); half = hw * np.clip(t, 0, 1) + .5
        m = (y >= top) & (y <= bot) & (np.abs(x + .5 - cx) <= half)
        m &= ~((y == bot) & ((x % 3) == 0) & (np.abs(x + .5 - cx) > 1.5))         # scalloped hem
        s.put(m, G[1]); s.put(m & (x + .5 - cx < -half * .35), G[0]); s.put(m & (x + .5 - cx > half * .3), G[2])
        s.put(m & (y >= bot - 1), G[3])
        if snow: s.put(m & (y <= top + (bot - top) * .3), '#f2f8fa'); s.put(m & (y <= top + 1), '#ffffff')
    outline(s, '#1d4430'); return s
def cypress(w=14, h=38):
    s = S(w, h); shadow(s, w / 2 + 1, h - 3, w * .45, 2.6)
    trunk(s, w // 2 - 1, h - 7, 3, 5, BARK, roots=False)
    canopy(s, [(7, 9, 4), (7, 15, 5), (7, 21, 5.5), (7, 26, 5)], ['#c3e08c', '#6faa58', '#3f7f45', '#2c6338', '#1f4a2c'])
    outline(s, '#18391f'); return s
def palm(w=30, h=38):
    s = S(w, h); shadow(s, w / 2 + 2, h - 3, w * .3, 3)
    y, x = s.grid()
    for j in range(12, h - 2):
        off = int(round(np.sin((h - 2 - j) * .09) * 3))
        x0 = w // 2 - 1 + off
        s.put((y == j) & (x >= x0) & (x < x0 + 3), BARK[0] if j % 3 else BARK[2])
        s.put((y == j) & (x == x0 + 2), BARK[2] if j % 3 else BARK[2])
    cx, cy = w // 2 + 1, 11
    FR = [('#4aa83e', '#2f7f33'), ('#62bd4c', '#3a8f38')]
    for k, ang in enumerate([-2.9, -2.35, -1.75, -1.15, -.55, -.05, 2.2]):
        hi, lo = FR[k % 2]
        for t in np.linspace(0, 12, 40):
            px_ = cx + np.cos(ang) * t; py_ = cy + np.sin(ang) * t * .55 + t * t * .045
            ix, iy = int(px_), int(py_)
            if 0 <= ix < w and 0 <= iy + 1 < h:
                s.put((y == iy) & (x == ix), hi); s.put((y == iy + 1) & (x == ix), lo)
    s.put((y >= cy - 1) & (y <= cy + 1) & (x >= cx - 1) & (x <= cx + 1), '#6b4a26')
    s.put((y == cy + 2) & ((x == cx - 1) | (x == cx + 1)), '#4e341b')
    outline(s, '#1f4a22'); return s
def acacia(w=34, h=28):
    s = S(w, h); shadow(s, w / 2, h - 3, w * .34, 2.6)
    y, x = s.grid(); c = w // 2
    s.put((x >= c - 1) & (x <= c) & (y >= 12) & (y < h - 2), BARK[1]); s.put((x == c - 1) & (y >= 12) & (y < h - 2), BARK[0])
    for t in range(7):
        s.put((y == 13 - t // 2) & (x == c - 2 - t), BARK[1]); s.put((y == 13 - t // 2) & (x == c + 1 + t), BARK[1])
    canopy(s, [(9, 8, 5), (25, 8, 5), (17, 7, 6), (13, 9, 5), (21, 9, 5)], LEAF['acacia'])
    s.put((s.tag == 1) & (y > 10), LEAF['acacia'][3], 1)
    outline(s, OUT['acacia']); return s
def bamboo(w=20, h=38):
    s = S(w, h); shadow(s, w / 2, h - 3, w * .4, 2.6)
    y, x = s.grid()
    for (x0, top, G) in ((4, 6, '#7cc456'), (9, 2, '#6ab446'), (14, 8, '#86cc5c')):
        m = (x >= x0) & (x < x0 + 2) & (y >= top) & (y < h - 3)
        s.put(m, G); s.put(m & (x == x0 + 1), '#4f9638'); s.put(m & ((y - top) % 7 == 6), '#3d7a2c')
        for yy_ in range(top + 3, top + 22, 7):
            for t in range(1, 5):
                s.put((y == yy_ - t // 2) & (x == x0 + 1 + t), '#5cae46' if t < 3 else '#7ccf58')
    outline(s, '#244f22'); return s
def cactus(w=18, h=30):
    s = S(w, h); shadow(s, w / 2 + 1, h - 3, w * .38, 2.6)
    y, x = s.grid(); G = ['#9ad788', '#5fae5a', '#3f8a46']
    def col(x0, y0, y1, wd):
        m = (x >= x0) & (x < x0 + wd) & (y >= y0) & (y < y1); s.put(m, G[1]); s.put(m & (x == x0), G[0]); s.put(m & (x == x0 + wd - 1), G[2])
        s.put((y == y0 - 1) & (x > x0) & (x < x0 + wd - 1), G[1])
    col(7, 4, h - 3, 5); col(2, 10, 18, 3); col(13, 7, 15, 3)
    s.put((y >= 16) & (y <= 17) & (x >= 4) & (x <= 7), G[1]); s.put((y >= 13) & (y <= 14) & (x >= 11) & (x <= 13), G[1])
    s.put((x == 9) & (y % 3 == 0) & (y > 5) & (y < h - 4), G[2])
    s.put((y == 3) & (x == 9), '#ff8fb0')
    outline(s, '#244d2a'); return s
def shrub(kind='bush', w=18, h=14):
    s = S(w, h); shadow(s, w / 2 + 1, h - 2.5, w * .42, 2.2)
    canopy(s, [(6, 8, 4.5), (12, 8, 4.5), (9, 6, 4.5)], LEAF[kind])
    if kind == 'bush':
        y, x = s.grid(); s.put(((x == 6) & (y == 6)) | ((x == 11) & (y == 7)) | ((x == 9) & (y == 4)), '#ff7f9f')
    outline(s, OUT[kind]); return s
def rock(w=16, h=12):
    s = S(w, h); shadow(s, w / 2 + 1, h - 2.5, w * .42, 2.2)
    y, x = s.grid(); m = ((x + .5 - 8) / 6.5) ** 2 + ((y + .5 - 6.5) / 4.2) ** 2 <= 1
    s.put(m, '#9ca6ad'); s.put(m & (y + .5 < 5.5), '#c9d0d4'); s.put(m & ((x - 8) + (y - 6.5) * 1.4 > 3.5), '#737d85')
    s.put((y == 3) & ((x == 6) | (x == 7)), '#eef2f3')
    s.put(m & (x == 10) & (y >= 5) & (y <= 7), '#737d85')
    outline(s, '#3b444b'); return s
SPR = {'oak': round_tree('oak'), 'cherry': round_tree('cherry'), 'jungle': round_tree('jungle', 32, 36), 'olive': olive(),
       'pine': pine(), 'pine_snow': pine(True), 'cypress': cypress(), 'palm': palm(), 'acacia': acacia(),
       'bamboo': bamboo(), 'cactus': cactus(), 'bush': shrub('bush'), 'shrub': shrub('shrub'), 'rock': rock()}
# atlas: one row, record x offset, size and ground line (lowest opaque row)
Wt = sum(s.w + 2 for s in SPR.values()); Ht = max(s.h for s in SPR.values())
atlas = np.zeros((Ht, Wt, 4), np.uint8); meta = {}; x0 = 0
for k, s in SPR.items():
    atlas[:s.h, x0:x0 + s.w, :3] = s.c; atlas[:s.h, x0:x0 + s.w, 3] = s.a
    base = int(np.nonzero((s.a == 255).any(1))[0].max())
    meta[k] = [x0, 0, s.w, s.h, base]; x0 += s.w + 2
Image.fromarray(atlas, 'RGBA').save('build/props.png')
json.dump(meta, open('build/props.json', 'w'))
prev = np.zeros((Ht + 8, Wt + 8, 3), np.uint8); prev[:] = hx('#6cb243')
a = atlas[..., 3:4] / 255.0; sh = (atlas[..., 3] == 128)
reg = prev[4:4 + Ht, 4:4 + Wt]
reg[:] = np.where(atlas[..., 3:4] == 255, atlas[..., :3], reg); reg[sh] = (reg[sh] * .78).astype(np.uint8)
Image.fromarray(prev).resize(((Wt + 8) * 5, (Ht + 8) * 5), Image.NEAREST).save('build/props_preview.png')
print(meta)
