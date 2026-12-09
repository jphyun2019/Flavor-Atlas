// Rasterize land, territories and climate zones at art-pixel resolution (1 px = FS world units).
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage();
const land=fs.readFileSync('build/land.svgpath','utf8'),lakes=fs.readFileSync('build/lakes.svgpath','utf8'),U=JSON.parse(fs.readFileSync('build/territories.json')),B=JSON.parse(fs.readFileSync('build/biomes.json'));
const FS=B.FS,W=Math.ceil(B.WW/FS),H=Math.ceil(B.WH/FS);
const r=await p.evaluate(({land,lakes,U,B,W,H,FS})=>{
 const mk=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.imageSmoothingEnabled=false;x.scale(1/FS,1/FS);return x};
 const enc=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode.apply(null,a.subarray(i,i+8192));return btoa(s)};
 // land: alpha threshold
 let x=mk();x.fillStyle='#000';x.fill(new Path2D(land));x.globalCompositeOperation='destination-out';x.fill(new Path2D(lakes));x.globalCompositeOperation='source-over';let im=x.getImageData(0,0,W,H).data;const L=new Uint8Array(W*H);for(let k=0;k<W*H;k++)L[k]=im[k*4+3]>127?1:0;
 // owners: exact colors, no antialiasing kept (resolved later)
 x=mk();const col=v=>`rgb(${(v+1)*3},${255-(v+1)*3},0)`;
 for(const u of U.units){x.fillStyle=col(u.v);x.fill(new Path2D(u.d))}
 for(const s of U.sub){x.save();x.clip(new Path2D(s.clip));x.fillStyle=col(s.v);x.fill(new Path2D(s.d));x.restore()}
 im=x.getImageData(0,0,W,H).data;const O=new Uint8Array(W*H);
 for(let k=0;k<W*H;k++){const R=im[k*4],G=im[k*4+1],A=im[k*4+3];O[k]=(A===255&&R%3===0&&R+G===255)?R/3:(A<40?0:255)}
 // climate zones: 1 savanna 2 tropical 3 desert 4 highland 5 ice (later paints win)
 x=mk();const names=['savanna','tropical','desert','highland','ice'];
 names.forEach((n,i)=>{x.fillStyle=`rgb(${(i+1)*40},0,0)`;for(const d of B.zones[n])x.fill(new Path2D(d))});
 im=x.getImageData(0,0,W,H).data;const Z=new Uint8Array(W*H);for(let k=0;k<W*H;k++)Z[k]=im[k*4+3]>127?Math.round(im[k*4]/40):0;
 return {L:enc(L),O:enc(O),Z:enc(Z)}},{land,lakes,U,B,W,H,FS});
for(const k of ['L','O','Z'])fs.writeFileSync(`build/fine_${k}.bin`,Buffer.from(r[k],'base64'));
fs.writeFileSync('build/fine.json',JSON.stringify({W,H,FS,WW:B.WW,WH:B.WH,ids:U.ids}));console.log('fine',W,H);await b.close()})();
