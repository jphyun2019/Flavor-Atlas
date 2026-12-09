"""Check that ~190 reference places land in the cuisine they should (geo/probes.txt)."""
import json,base64,numpy as np
from scipy import ndimage
G=json.load(open('build/map.json'));O=G['own'];raw=np.frombuffer(base64.b64decode(O['b64']),np.uint8)
own=np.repeat(raw[0::2],raw[1::2])[:O['W']*O['H']].reshape(O['H'],O['W']).astype(int)-1;ids=O['ids'];R=O['OR']
bad=0
for n,x,y,e in json.load(open('build/probes.json')):
    i,j=int(x//R),int(y//R);sub=own[max(0,j-3):j+4,max(0,i-3):i+4];v=sub[sub>=0]
    got=ids[np.bincount(v).argmax()] if len(v) else 'sea'
    if got!=e:print(f'{n:16} expected {e:22} got {got}');bad+=1
enc=[]
for k in range(len(ids)):
    lb,nc=ndimage.label(own==k)
    for c in range(1,nc+1):
        m=lb==c;nb=own[ndimage.binary_dilation(m)&~m]
        if not (nb<0).any() and len(set(nb.tolist()))==1:enc.append(ids[k])
print('place mismatches:',bad,'| enclosed patches:',enc or 'none')
