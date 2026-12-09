const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const G=JSON.parse(fs.readFileSync('build/projection.json'));const d=fs.readFileSync('build/land.svgpath','utf8');const CELL=9;
const r=await p.evaluate(({d,G,CELL})=>{const W=Math.ceil(G.WW/CELL),H=Math.ceil(G.WH/CELL);const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.scale(1/CELL,1/CELL);x.fillStyle='#000';x.fill(new Path2D(d));
 const im=x.getImageData(0,0,W,H).data;const out=new Uint8Array(Math.ceil(W*H/8));for(let k=0;k<W*H;k++)if(im[k*4+3]>110)out[k>>3]|=1<<(k&7);let s='';for(const v of out)s+=String.fromCharCode(v);
 const big=document.createElement('canvas');big.width=1600;big.height=Math.round(1600*G.WH/G.WW);const y=big.getContext('2d');y.fillStyle='#2a64a8';y.fillRect(0,0,big.width,big.height);y.scale(1600/G.WW,1600/G.WW);y.fillStyle='#9c6';y.fill(new Path2D(d));y.fillStyle='#e33';for(const k in G.seeds)for(const[a,b2]of G.seeds[k])y.fillRect(a-15,b2-15,30,30);
 return {W,H,b64:btoa(s),png:big.toDataURL()}},{d,G,CELL});
fs.writeFileSync('build/map.json',JSON.stringify({W:r.W,H:r.H,CELL,WW:G.WW,WH:G.WH,b64:r.b64,seeds:G.seeds}));fs.writeFileSync('build/land_preview.png',Buffer.from(r.png.split(',')[1],'base64'));console.log(r.W,r.H,r.b64.length);await b.close()})();
