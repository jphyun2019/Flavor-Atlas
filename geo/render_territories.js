const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const U=JSON.parse(fs.readFileSync('build/territories.json'));const OR=3;
const r=await p.evaluate(({U,OR})=>{const W=Math.ceil(U.WW/OR),H=Math.ceil(U.WH/OR);const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');x.scale(1/OR,1/OR);
 const col=v=>`rgb(${(v+1)*3},${255-(v+1)*3},0)`;
 for(const u of U.units){x.fillStyle=col(u.v);x.fill(new Path2D(u.d))}
 for(const s of U.sub){x.save();x.clip(new Path2D(s.clip));x.fillStyle=col(s.v);x.fill(new Path2D(s.d));x.restore()}
 const im=x.getImageData(0,0,W,H).data;const o=new Uint8Array(W*H);const bad=[];
 for(let k=0;k<W*H;k++){const R=im[k*4],G=im[k*4+1],A=im[k*4+3];if(A<40){o[k]=0;continue}if(R%3===0&&R+G===255&&A===255){o[k]=R/3}else{o[k]=255;bad.push(k)}}
 // resolve antialiased edge pixels from clean neighbours
 for(let pass=0;pass<6&&bad.length;pass++){const still=[];for(const k of bad){const i=k%W,j=(k/W)|0;const cnt={};let best=0,bv=255;for(const n of[k-1,k+1,k-W,k+W,k-W-1,k-W+1,k+W-1,k+W+1]){if(n<0||n>=W*H)continue;const v=o[n];if(v===255||v===0)continue;cnt[v]=(cnt[v]||0)+1;if(cnt[v]>best){best=cnt[v];bv=v}}if(bv===255)still.push(k);else o[k]=bv}bad.length=0;bad.push(...still)}
 for(const k of bad)o[k]=0;
 // absorb small detached pieces that touch another cuisine (keep true islands)
 const lab=new Int32Array(W*H).fill(-1);let fixed=0;
 for(let pass=0;pass<3;pass++){lab.fill(-1);
 for(let k0=0;k0<W*H;k0++){if(lab[k0]!==-1||o[k0]===0)continue;const v=o[k0],cells=[k0];lab[k0]=k0;const nb={};let sea=false;
  for(let n=0;n<cells.length;n++){const k=cells[n],i=k%W;for(const m of[k-1,k+1,k-W,k+W]){if(m<0||m>=W*H)continue;if((m===k-1&&i===0)||(m===k+1&&i===W-1))continue;const u=o[m];if(u===0){sea=true;continue}if(u===v){if(lab[m]===-1){lab[m]=k0;cells.push(m)}}else nb[u]=(nb[u]||0)+1}}
  const keys=Object.keys(nb);if(sea||keys.length!==1||cells.length>4000)continue;
  // is this the cuisine's main body? compare with total pixel count of v later: mark candidates
  let best=keys[0];for(const q of keys)if(nb[q]>nb[best])best=q;
  cells.v=v;cells.to=+best;(window.__cand=window.__cand||[]).push(cells)}
 const tot={};for(let k=0;k<W*H;k++)if(o[k])tot[o[k]]=(tot[o[k]]||0)+1;
 for(const cs of (window.__cand||[])){if(cs.length<tot[cs.v]*.5){for(const k of cs)o[k]=cs.to;fixed++}}
 window.__cand=[]}
 // RLE: [value, run(1..255)]
 const out=[];for(let k=0;k<o.length;){const v=o[k];let n=1;while(k+n<o.length&&o[k+n]===v&&n<255)n++;out.push(v,n);k+=n}
 let s='';for(let i=0;i<out.length;i+=8192)s+=String.fromCharCode.apply(null,out.slice(i,i+8192));
 return {W,H,b64:btoa(s),n:out.length,fixed}},{U,OR});
const G=JSON.parse(fs.readFileSync('build/map.json'));G.own={W:r.W,H:r.H,OR,b64:r.b64,ids:U.ids};fs.writeFileSync('build/map.json',JSON.stringify(G));console.log(r.W,r.H,r.n,r.b64.length,'fixed',r.fixed);await b.close()})();
