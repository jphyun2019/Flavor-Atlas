// @ts-nocheck
// Ported from the single-file page; types are added module by module (see PLAN.md).
import { mailNow } from './mailboats';
import {openTravel} from "./travel";
import { st } from './state';
import { T, computeTD, drift, step, target } from './physics';
import { U, V, boxOf, ch, clampS, cw, fly, viewFor } from './view';
import { clampView } from './input';
import { draw } from './draw';
import { settleHome, settleShop } from './fleet';
import { BLM, DEP, FB, FOAMB, INL, LF, NPX, OWNI, idmap, landReady, loadImg, placeBoats, readPixels, recompose, regionGlow } from './land';
import { AR, DB, FH, FS, FW, HB, dishes, hubs } from './world';
import { earthDishSlots, focusOn, openSheet, select } from './ui';
import { $ } from './core';
import { arrive, growBack } from './arrive';
import { settlePlots } from './grow';
import { openCover } from './cover';
import { settleLighthouses, settleSeason } from './sky';
import { whereCompass, whereSerpent } from './wonders';
let last=performance.now(),acc=0,tick=0,shown=false;
function frame(now){
 acc+=Math.min(.1,(now-last)/1000);last=now;
 while(acc>=1/60){step();acc-=1/60}
 if(st.zt){const w=U(st.zt.ax,st.zt.ay);V.S=clampS(V.S+(st.zt.S-V.S)*.2);V.cx=w[0]-(st.zt.ax-cw/2)/V.S;V.cy=w[1]-(st.zt.ay-ch/2)/V.S;if(Math.abs(st.zt.S-V.S)<st.zt.S*.002)st.zt=null}
 if(st.inert){V.cx-=st.inert.vx/V.S;V.cy-=st.inert.vy/V.S;st.inert.vx*=.92;st.inert.vy*=.92;if(Math.hypot(st.inert.vx,st.inert.vy)<.15)st.inert=null}
 if(st.anim){const u=Math.min(1,(now-st.anim.t0)/st.anim.dur),e=u<.5?4*u*u*u:1-Math.pow(-2*u+2,3)/2,a=st.anim.from,b=st.anim.to;
  // zoom in log space; move the centre in screen terms so the target glides in steadily
  const S=Math.exp(Math.log(a.S)+(Math.log(b.S)-Math.log(a.S))*e),w=(1/S-1/a.S)/((1/b.S-1/a.S)||1e-9),f=Math.abs(b.S-a.S)<1e-6?e:Math.max(0,Math.min(1,w));
  V.S=S;V.cx=a.cx+(b.cx-a.cx)*f;V.cy=a.cy+(b.cy-a.cy)*f;if(u>=1){V.cx=b.cx;V.cy=b.cy;V.S=b.S;st.anim=null}}
 else clampView();
 if(st.composeJob){const t0=performance.now();while(performance.now()-t0<8){if(st.composeJob.next().done){st.composeJob=null;if(!shown){shown=true;void arrive()}break}}}
 draw();requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
Promise.all([...[AR.terrain||'terrain.png',AR.info||'info.png',AR.atlas,'bloom.png'].map(f=>loadImg('/'+f))]).then(([tIm,iIm,aIm,bIm])=>{
 const inf=readPixels(iIm).data;for(let k=0;k<NPX;k++){OWNI[k]=inf[k*4];DEP[k]=inf[k*4+1];INL[k]=inf[k*4+2]}
 {const b=readPixels(bIm).data;for(let k=0;k<NPX;k++)BLM[k]=b[k*4]<<4|b[k*4+1]}
 {const bx=hubs.map(()=>[1e9,1e9,-1e9,-1e9]);for(let j=0;j<FH;j+=2)for(let i=0;i<FW;i+=2){const v=OWNI[j*FW+i];if(!v)continue;const hi=idmap[v-1];if(hi<0)continue;const q=bx[hi];if(i<q[0])q[0]=i;if(j<q[1])q[1]=j;if(i>q[2])q[2]=i;if(j>q[3])q[3]=j}
  hubs.forEach((H,hi)=>{const q=bx[hi];if(q[2]>=q[0])H.tb=[q[0]*FS,q[1]*FS,(q[2]+2)*FS,(q[3]+2)*FS]})}
 st.BASE=readPixels(tIm);st.ATL=readPixels(aIm);st.ATLI=aIm;{const c2=document.createElement('canvas');c2.width=aIm.width;c2.height=aIm.height;const x2=c2.getContext('2d');x2.drawImage(aIm,0,0);x2.globalCompositeOperation='source-in';x2.fillStyle='#0d2c55';x2.fillRect(0,0,c2.width,c2.height);st.ATLS=c2}LF.x.drawImage(tIm,0,0);st.mapLoaded=true;
 for(let j=0;j<FH;j+=1)for(let i=(j*3)%5;i<FW;i+=5){const k=j*FW+i;if(!OWNI[k]&&DEP[k]===1){const key=Math.floor(i/FB)+','+Math.floor(j/FB);let A=FOAMB.get(key);if(!A)FOAMB.set(key,A=[]);A.push(i,j)}}
 computeTD();settlePlots(hubs,FS);growBack();settleHome();earthDishSlots();for(let i=0;i<900;i++)drift();dishes.forEach(o=>{[o.x,o.y]=target(o)});placeBoats();settleShop();settleLighthouses();settleSeason();recompose();
}).catch(e=>{console.error(e);void openCover();const h=$('#hint');if(h){h.textContent='Map image failed to load.';h.hidden=false}});
if(import.meta.env.DEV||location.search.includes("debug"))window.__fa={select,regionGlow,DB,HB,openSheet,fly,viewFor,boxOf,ready:()=>landReady,view:()=>({...V}),focusOn,travel:openTravel,clock:()=>T,mail:mailNow,wonders:()=>({serpent:whereSerpent(),compass:whereCompass()})};
export { last, acc, tick, frame };
