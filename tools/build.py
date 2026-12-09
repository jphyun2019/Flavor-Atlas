"""Assemble dist/flavor-atlas.html from src/atlas.src.html + data/cuisine_data.json + build/map.json."""
import json
d=json.load(open('data/cuisine_data.json'));s=open('src/atlas.src.html').read();mask=open('build/map.json').read()
out=s.replace('__DATA__',json.dumps(d,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')).replace('__MASK__',mask)
open('build/test.html','w').write(out)  # keeps the window.__fa debug hook for test scripts
open('dist/flavor-atlas.html','w').write(out.replace("window.__fa={select,DB,HB,openSheet,fly,viewFor,boxOf,VA,GW,CELL};\n",""))
print('dist/flavor-atlas.html',len(out)//1024,'KB')
