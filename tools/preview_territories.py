"""Render build/territories.png: every cuisine territory with borders and labels."""
import json,base64,numpy as np,colorsys
from PIL import Image,ImageDraw,ImageFont
G=json.load(open('build/map.json'));O=G['own'];raw=np.frombuffer(base64.b64decode(O['b64']),np.uint8)
own=np.repeat(raw[0::2],raw[1::2])[:O['W']*O['H']].reshape(O['H'],O['W']).astype(int)-1
cu=json.load(open('data/cuisine_data.json'))['cuisines'];name={c['id']:c['name'] for c in cu}
img=np.zeros(own.shape+(3,),np.uint8);img[:]=(30,60,110)
for i,cid in enumerate(O['ids']):
    h=(i*0.618034)%1;img[own==i]=tuple(int(x*255) for x in colorsys.hsv_to_rgb(h,.55+(i%2)*.25,.92-(i%3)*.12))
e=np.zeros(own.shape,bool);e[:,1:]|=(own[:,1:]!=own[:,:-1])&(own[:,1:]>=0)&(own[:,:-1]>=0);e[1:]|=(own[1:]!=own[:-1])&(own[1:]>=0)&(own[:-1]>=0);img[e]=(15,15,15)
im=Image.fromarray(img);dr=ImageDraw.Draw(im)
try:f=ImageFont.truetype('DejaVuSans-Bold.ttf',13)
except Exception:f=None
for i,cid in enumerate(O['ids']):
    yy,xx=np.nonzero(own==i)
    if len(xx):dr.text((np.median(xx)-25,np.median(yy)-6),name.get(cid,cid)[:20],fill=(0,0,0),font=f,stroke_width=2,stroke_fill=(255,255,255))
im.save('build/territories.png');print('build/territories.png')
