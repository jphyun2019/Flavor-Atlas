"""What the server needs to draw link pictures (web/api/_lib/card.ts).

Reads   web/public/{terrain,info,props}.png, web/src/generated/{art,geo}.json, the Galmuri 11 bitmaps in web/node_modules
Writes  web/public/share/<cuisine>.png     the land in full colour with its trees, 400 x 210 art pixels
        web/api/_lib/assets/lands.png      the owner of every 10th pixel (0 at sea), with lands.json naming
                                           them and giving the corner of each picture above
        web/api/_lib/assets/*.bin          every glyph of the pixel font, deflated
Run after `npm run export`.
"""
import base64, json, os, struct, zlib
import numpy as np
from PIL import Image

W, H, STEP = 400, 210, 10
art = json.load(open('web/src/generated/art.json')); geo = json.load(open('web/src/generated/geo.json'))
terrain = np.asarray(Image.open('web/public/terrain.png').convert('RGB')).astype(np.float32)
atlas = np.asarray(Image.open('web/public/props.png').convert('RGBA')).astype(np.float32)
owner = np.asarray(Image.open('web/public/info.png').convert('RGB'))[:, :, 0]
props = np.frombuffer(base64.b64decode(art['pb']), np.uint16).reshape(-1, 4)
FS, FW, FH = art['FS'], art['W'], art['H']
os.makedirs('web/public/share', exist_ok=True); os.makedirs('web/api/_lib/assets', exist_ok=True)


def stamp(px, x, y, kind):
    """One tree onto a crop, blended into the ground like composeSteps in land.ts."""
    sx, sy, w, h, base = art['meta'][kind]
    x0, y0 = round(x - w / 2), round(y - base)
    ch, cw = px.shape[:2]
    if x0 >= cw or y0 >= ch or x0 + w <= 0 or y0 + h <= 0: return
    ground = px[min(ch - 1, max(0, round(y) + 1)), min(cw - 1, max(0, round(x)))].copy()
    u0, v0, u1, v1 = max(0, -x0), max(0, -y0), min(w, cw - x0), min(h, ch - y0)
    a = atlas[sy + v0:sy + v1, sx + u0:sx + u1]
    to = px[y0 + v0:y0 + v1, x0 + u0:x0 + u1]
    al = a[:, :, 3]
    solid = ~np.isin(al, (0, 128, 100, 40, 50))
    to[al == 128] *= (.72, .72, .76)
    to[al == 100] *= (.86, .86, .88)
    to[al == 40] = ground * (.72, .74, .72)
    to[al == 50] = np.minimum(255, ground * (1.12, 1.12, 1.06) + (10, 10, 6))
    to[solid] = a[solid][:, :3] * .92 + ground * .08


corner = {}
for cid in art['ids']:
    cx, cy = (v / FS for v in geo['seeds'][cid][0])
    x0, y0 = int(min(max(0, cx - W / 2), FW - W)), int(min(max(0, cy - H / 2), FH - H))
    corner[cid] = [x0, y0]
    px = terrain[y0:y0 + H, x0:x0 + W].copy()
    for x, y, t, _ in props:
        if x0 - 60 < x < x0 + W + 60 and y0 - 60 < y < y0 + H + 80 and art['types'][t] in art['meta']:
            stamp(px, int(x) - x0, int(y) - y0, art['types'][t])
    im = Image.fromarray(px.clip(0, 255).astype(np.uint8))
    im.quantize(96, dither=Image.Dither.NONE).save(f'web/public/share/{cid}.png')

Image.fromarray(owner[::STEP, ::STEP]).save('web/api/_lib/assets/lands.png')
json.dump({'unit': FS * STEP, 'step': STEP, 'ids': art['ids'], 'corner': corner}, open('web/api/_lib/assets/lands.json', 'w'))

for face in ('Galmuri11', 'Galmuri11-Bold'):
    out, code, rows = bytearray(), None, None
    for line in open(f'web/node_modules/galmuri/dist/{face}.bdf', encoding='utf-8'):
        k, *v = line.split()
        if k == 'ENCODING': code = int(v[0])
        elif k == 'DWIDTH': adv = int(v[0])
        elif k == 'BBX': bw, bh, bx, by = map(int, v)
        elif k == 'BITMAP': rows = bytearray()
        elif k == 'ENDCHAR':
            # code, advance, width, height, left, bottom, then the rows, each on whole bytes
            if 0 < code < 65536: out += struct.pack('<HBBBbb', code, adv, bw, bh, bx, by) + rows
            rows = None
        elif rows is not None: rows += bytes.fromhex(k)
    open(f'web/api/_lib/assets/{face}.bin', 'wb').write(zlib.compress(bytes(out), 9))
print('web/public/share:', len(art['ids']), 'lands')
