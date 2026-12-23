// @ts-nocheck
// Ported from the single-file page; types are added module by module (see PLAN.md).
import { plotBox } from './grow';
import { st } from './state';
import { FH, FS, FW, dishes, hubs, layoutDishes, layoutHubs } from './world';
import { D, RM } from './core';
import { INL, OWNI, idmap, ownerAtW } from './land';
import { BANNER_S, V } from './view';
/* physics */
layoutHubs();layoutDishes();
let T=0;
function target(o){if(o.off){const bob=RM?0:Math.sin(T*1.1+o.ph)*3,sway=RM?0:Math.sin(T*.45+o.ph*1.7)*3;return[o.H.x+o.off[0]+sway,o.H.y+o.off[1]+bob]}const a=o.a0,bob=RM?0:Math.sin(T*1.1+o.ph)*3,sway=RM?0:Math.sin(T*.45+o.ph*1.7)*4;return[o.H.x+Math.cos(a)*o.R*1.15+sway,o.H.y+Math.sin(a)*o.R*.95+bob+o.H.IR*.06]}
dishes.forEach(o=>{[o.x,o.y]=target(o)});
function ownSpot(o,x,y){// nearest point of the dish's own land (inland a little), searched in rings
 if(!st.mapLoaded)return[x,y];const hi=hubs.indexOf(o.H),ok=(X,Y)=>{const i=Math.floor(X/FS),j=Math.floor(Y/FS);if(i<0||j<0||i>=FW||j>=FH)return false;const k=j*FW+i,v=OWNI[k];return v&&idmap[v-1]===hi&&INL[k]>=6};
 if(ok(x,y))return[x,y];for(let r=6;r<1600;r+=6){const n=Math.max(8,Math.round(r/4));for(let a=0;a<n;a++){const X=x+Math.cos(a/n*6.283)*r,Y=y+Math.sin(a/n*6.283)*r;if(ok(X,Y))return[X,Y]}}return[o.H.x,o.H.y]}
/* territory distance field (4px cells): distance to the nearest other owner or water, for spacing dishes
   and finding the middle of each territory, where its banner sits */
let TD=null,TG=4,TW=0,TH=0;
function computeTD(){TW=Math.ceil(FW/TG);TH=Math.ceil(FH/TG);const own=new Int16Array(TW*TH),D=new Float32Array(TW*TH);
 for(let j=0;j<TH;j++)for(let i=0;i<TW;i++){const v=OWNI[Math.min(FH-1,j*TG+2)*FW+Math.min(FW-1,i*TG+2)];own[j*TW+i]=v?idmap[v-1]:-1}
 for(let j=0;j<TH;j++)for(let i=0;i<TW;i++){const k=j*TW+i,o=own[k];let e=o<0;if(!e&&(i==0||j==0||i==TW-1||j==TH-1||own[k-1]!==o||own[k+1]!==o||own[k-TW]!==o||own[k+TW]!==o))e=true;D[k]=e?0:1e4}
 for(let j=1;j<TH;j++)for(let i=1;i<TW-1;i++){const k=j*TW+i;D[k]=Math.min(D[k],D[k-1]+1,D[k-TW]+1,D[k-TW-1]+1.414,D[k-TW+1]+1.414)}
 for(let j=TH-2;j>=0;j--)for(let i=TW-2;i>0;i--){const k=j*TW+i;D[k]=Math.min(D[k],D[k+1]+1,D[k+TW]+1,D[k+TW+1]+1.414,D[k+TW-1]+1.414)}
 TD=D;
 {const lab=new Int32Array(TW*TH).fill(-1),comps=hubs.map(()=>[]),st=[];let nl=0;
  for(let k0=0;k0<TW*TH;k0++){const o=own[k0];if(o<0||lab[k0]>=0)continue;const c=[1e9,1e9,-1e9,-1e9,0];lab[k0]=nl;st.push(k0);
   while(st.length){const k=st.pop(),i=k%TW,j=(k/TW)|0;c[4]++;if(i<c[0])c[0]=i;if(j<c[1])c[1]=j;if(i>c[2])c[2]=i;if(j>c[3])c[3]=j;
    for(const m of [i>0?k-1:-1,i<TW-1?k+1:-1,j>0?k-TW:-1,j<TH-1?k+TW:-1])if(m>=0&&lab[m]<0&&own[m]===o){lab[m]=nl;st.push(m)}}
   comps[o].push(c);nl++}
  const cell=TG*FS;hubs.forEach((H,hi)=>{const cs=comps[hi];if(!cs.length)return;const big=Math.max(...cs.map(c=>c[4])),M=cs.find(c=>c[4]===big),mcx=(M[0]+M[2])/2,mcy=(M[1]+M[3])/2,md=Math.hypot(M[2]-M[0],M[3]-M[1]);
   const tot=cs.reduce((a,c)=>a+c[4],0),inc=new Set([M]);
   for(const c of cs)if(c!==M&&c[4]>=big*.3&&Math.hypot((c[0]+c[2])/2-mcx,(c[1]+c[3])/2-mcy)<=md*.6)inc.add(c);
   // archipelagos: keep adding the nearest pieces until most of the territory is in view
   const rest=cs.filter(c=>!inc.has(c)).sort((p,q)=>Math.hypot((p[0]+p[2])/2-mcx,(p[1]+p[3])/2-mcy)-Math.hypot((q[0]+q[2])/2-mcx,(q[1]+q[3])/2-mcy));
   let cov=[...inc].reduce((a,c)=>a+c[4],0);if(cov<tot*.4)for(const c of rest){if(cov>=tot*.7)break;inc.add(c);cov+=c[4]}
   const b=[1e9,1e9,-1e9,-1e9];for(const c of inc){b[0]=Math.min(b[0],c[0]);b[1]=Math.min(b[1],c[1]);b[2]=Math.max(b[2],c[2]);b[3]=Math.max(b[3],c[3])}
   H.tb=[b[0]*cell,b[1]*cell,(b[2]+1)*cell,(b[3]+1)*cell]})}
 const best=hubs.map(()=>[-1e9,0,0]),cnt=new Float64Array(hubs.length),sx=new Float64Array(hubs.length),sy=new Float64Array(hubs.length),mx=new Float32Array(hubs.length);
 const cellW=TG*FS,inTB=(o,i,j)=>{const b=hubs[o].tb;return !b||(i*cellW>=b[0]&&i*cellW<=b[2]&&j*cellW>=b[1]&&j*cellW<=b[3])};
 const tarea=new Float64Array(hubs.length);
 for(let k=0;k<TW*TH;k++){const o=own[k];if(o<0)continue;tarea[o]++;const i=k%TW,j=(k/TW)|0;if(!inTB(o,i,j))continue;cnt[o]++;sx[o]+=i;sy[o]+=j;if(D[k]>mx[o])mx[o]=D[k]}
 for(let k=0;k<TW*TH;k++){const o=own[k];if(o<0)continue;const i=k%TW,j=(k/TW)|0;if(!cnt[o]||!inTB(o,i,j))continue;const sc=Math.min(D[k],mx[o]*.7)-.08*Math.hypot(i-sx[o]/cnt[o],j-sy[o]/cnt[o]);if(sc>best[o][0])best[o]=[sc,i,j]}
 const cell=TG*FS;hubs.forEach((H,hi)=>{if(!cnt[hi]){H.bx=H.x;H.by=H.y;return}H.bx=(best[hi][1]+.5)*cell;H.by=(best[hi][2]+.5)*cell;
  const area=Math.max(cnt[hi],tarea[hi]*.5)*cell*cell,n=Math.max(1,H.dishes.length),w=24*FS;H.R0=Math.max(w*1.35,Math.min(w*6,Math.sqrt(area/n)*1.05));H.margin=Math.min(H.R0*.55,mx[hi]*cell*.75)})}
const tdAt=(x,y)=>{if(!TD)return 99;const i=Math.floor(x/FS/TG),j=Math.floor(y/FS/TG);return i<0||j<0||i>=TW||j>=TH?0:TD[j*TW+i]*TG*FS};
function drift(){if(!TD)return;
 for(const H of hubs){if(!H.disc)continue;const R0=H.R0,M=H.margin;
  const bOn=V.S>=BANNER_S,pb=plotBox(H),bhw=Math.max(pb.hw*FS,bOn?Math.min(R0,(H.bpx||60)/V.S):0),bt=Math.max(pb.up*FS,bOn?Math.min(R0*.9,(H.btp||16)/V.S):0),bb=Math.max(pb.down*FS,bOn?Math.min(R0,(H.bbp||16)/V.S):0);
  for(const o of H.dishes){if(o.held||!o.off)continue;const sx=H.x+o.off[0],sy=H.y+o.off[1]+14;let fx=0,fy=0;
   for(const q of H.dishes){if(q===o||!q.off)continue;const dx=sx-(H.x+q.off[0]),dy=(sy-(H.y+q.off[1]+14))/.8,d=Math.hypot(dx,dy)||.01;if(d<R0){const k=(R0-d)/R0;fx+=dx/d*k;fy+=dy/d*k}}
   const t=tdAt(sx,sy);if(t<M){const g=TG*FS,gx=tdAt(sx+g,sy)-tdAt(sx-g,sy),gy=tdAt(sx,sy+g)-tdAt(sx,sy-g),gl=Math.hypot(gx,gy)||1,k=(M-t)/M*1.6;fx+=gx/gl*k;fy+=gy/gl*k}
   if(bhw){const dw=o.w*.55,cx=sx,cy=sy-14,ox=Math.min(cx+dw,H.bx+bhw)-Math.max(cx-dw,H.bx-bhw),oy=Math.min(cy+dw,H.by+bb)-Math.max(cy-dw,H.by-bt);
    if(ox>0&&oy>0){if(ox<oy*1.4)fx+=Math.sign(cx-H.bx||1)*4;else fy+=Math.sign(cy-H.by||1)*4}}
   // the player's home keeps its spot
   const hm=st.home;if(hm){const cx=sx,cy=sy-14,ox=o.w*.5+hm.hw*FS-Math.abs(cx-hm.x),oy=o.w*.55+(hm.up+6)*FS/2-Math.abs(cy-hm.y+(hm.up-6)*FS/2);if(ox>0&&oy>0){if(ox<oy)fx+=Math.sign(cx-hm.x||1)*4;else fy+=Math.sign(cy-hm.y+hm.up*FS/2||1)*4}}
   const f=Math.hypot(fx,fy);if(f<.02)continue;const sp=Math.min(.35,f*.25),nx=sx+fx/f*sp,ny=sy+fy/f*sp;
   if(ownerAtW(nx,ny)===hubs.indexOf(H)&&tdAt(nx,ny)>0){o.off[0]=nx-H.x;o.off[1]=ny-14-H.y}
   // at the coast: slide along it instead of stopping
   else if(ownerAtW(nx,sy)===hubs.indexOf(H)&&tdAt(nx,sy)>0)o.off[0]=nx-H.x;
   else if(ownerAtW(sx,ny)===hubs.indexOf(H)&&tdAt(sx,ny)>0)o.off[1]=ny-14-H.y}}}
function dropDish(o){const[x,y]=ownSpot(o,o.x,o.y+14);o.off=[x-o.H.x,y-o.H.y-14]}
function step(){
 if(!RM)T+=1/60;
 dishes.forEach(o=>{if(o.held)return;const[tx,ty]=target(o);o.vx+=(tx-o.x)*.05;o.vy+=(ty-o.y)*.05});
 for(let i=0;i<dishes.length;i++)for(let j=i+1;j<dishes.length;j++){
  const a=dishes[i],b=dishes[j],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||.01,m=(a.w+b.w)*.55;
  if(d<m){const p=(m-d)/d*.2,qx=dx*p,qy=dy*p*1.2;a.vx-=qx;a.vy-=qy;b.vx+=qx;b.vy+=qy}
 }
 dishes.forEach(o=>{if(o.held)return;o.vx*=.85;o.vy*=.85;o.x+=o.vx;o.y+=o.vy});
 drift();
}

export { T, target, ownSpot, TD, TG, TW, TH, computeTD, tdAt, drift, dropDish, step };
