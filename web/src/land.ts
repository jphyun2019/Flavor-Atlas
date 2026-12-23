// @ts-nocheck
// Ported from the single-file page; types are added module by module (see PLAN.md).
import { seasonPainter, snowAt, treeArt, treeNow, winterBloom } from './seasons';
import { st } from './state';
import { AR, FH, FS, FW, WH, WW, dishes, hubs } from './world';
import { G, outline, rc, toCanvas } from './sprites';
import { hash } from './core';
import { unlocked } from './game/unlocks';
import { growPixel, plantCrops } from './grow';
/* land: painted offline by tools/paint_map.py (terrain.png). Here we only recolour territories
   (uncharted cuisines are muted, cooked ones get a tint and a coloured border) and stamp the trees,
   leaving room around dishes. info.png: R = owner+1, G = water depth px, B = inland distance px. */
const NPX=FW*FH,OWNI=new Uint8Array(NPX),DEP=new Uint8Array(NPX),INL=new Uint8Array(NPX),BLM=new Uint8Array(NPX); // BLM: flowers, star count x 16 + colour
const idmap=AR.ids.map(id=>hubs.findIndex(H=>H.id===id));
const LF={cv:document.createElement('canvas')};LF.cv.width=FW;LF.cv.height=FH;LF.x=LF.cv.getContext('2d');
st.BASE=null;st.ATL=null;st.ATLI=null;st.ATLS=null;let landReady=false;st.mapLoaded=false;st.composeJob=null;
const ownerAtW=(x,y)=>{const i=Math.floor(x/FS),j=Math.floor(y/FS);if(i<0||j<0||i>=FW||j>=FH)return -1;const v=OWNI[j*FW+i];return v?idmap[v-1]:-1};
const depthAtW=(x,y)=>{const i=Math.floor(x/FS),j=Math.floor(y/FS);if(i<0||j<0||i>=FW||j>=FH)return 255;const k=j*FW+i;return OWNI[k]?0:DEP[k]};
let FOAMB=new Map();const FB=128;
function loadImg(src){return new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>rej(new Error('could not load '+src.slice(0,40)));im.src=src})}
function readPixels(im){const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);return x.getImageData(0,0,im.width,im.height)}
/* every tree and rock that stands on the painted map, in art pixels (weather lays snow on them) */
export interface Planted{x:number;y:number;w:number;h:number;t:string;charted:boolean}
let planted:Planted[]=[];
function* composeSteps(){
 const out=LF.x.createImageData(FW,FH),d=out.data,paint=seasonPainter(FW),px=[0,0,0],s=st.BASE.data,mute=hubs.map(H=>!H.disc),lvl=hubs.map(H=>H.disc?H.cs.stars:0);
 // 1 on the last pixel of a territory, 2 on the one inside it, else 0
 const edgeOf=(i,j,k,o)=>{if(i<2||j<2||i>=FW-2||j>=FH-2)return 0;if(OWNI[k+1]!==o||OWNI[k-1]!==o||OWNI[k+FW]!==o||OWNI[k-FW]!==o)return 1;return OWNI[k+2]!==o||OWNI[k-2]!==o||OWNI[k+2*FW]!==o||OWNI[k-2*FW]!==o?2:0};
 for(let j=0;j<FH;j++){
  for(let i=0;i<FW;i++){const k=j*FW+i,p=k*4,o=OWNI[k];let r=s[p],g=s[p+1],b=s[p+2],snow=false;
   if(paint&&(o||DEP[k]<13||DEP[k]===255)){px[0]=r;px[1]=g;px[2]=b;snow=paint(px,i,j,o>0,DEP[k]);r=px[0];g=px[1];b=px[2]}
   if(o){const hi=idmap[o-1],H=hubs[hi];
    if(mute[hi]){const l=r*.3+g*.59+b*.11,f=l*.5+(snow?40:26);r=r*.1+f*.86;g=g*.1+f*.88;b=b*.1+f*.96+6}
    else{const t=H.tint,q=snow?.03:.1;r+=(t[0]-r)*q;g+=(t[1]-g)*q;b+=(t[2]-b)*q}
    // border: any 4-neighbour owned by another cuisine, so the line is 2px (one on each side)
    let ob=0;{const nb=[i+1<FW?OWNI[k+1]:o,j+1<FH?OWNI[k+FW]:o,i>0?OWNI[k-1]:o,j>0?OWNI[k-FW]:o];for(const v of nb)if(v&&v!==o){ob=v;break}}
    if(ob){const hi2=idmap[ob-1],H2=hubs[hi2];
     if(!mute[hi]){const t=H.tint;r=t[0]*.9;g=t[1]*.9;b=t[2]*.9}
     else if(!mute[hi2]){r*=.42;g*=.42;b*=.46}
     else if(H2.c.region!==H.c.region){r*=.48;g*=.48;b*=.52}
     else{r*=.62;g*=.62;b*=.66}}
    else if(!mute[hi]){const o2=i+2<FW?OWNI[k+2]:o,o3=j+2<FH?OWNI[k+2*FW]:o,o4=i>1?OWNI[k-2]:o,o5=j>1?OWNI[k-2*FW]:o;
     if((o2&&o2!==o)||(o3&&o3!==o)||(o4&&o4!==o)||(o5&&o5!==o)){const t=H.tint;r+=(t[0]-r)*.45;g+=(t[1]-g)*.45;b+=(t[2]-b)*.45}}}
   d[p]=r;d[p+1]=g;d[p+2]=b;d[p+3]=255;
   if(o){const n=lvl[idmap[o-1]];if(n)growPixel(d,p,BLM[k]>>4,snow&&(BLM[k]&15)<8?winterBloom(BLM[k]&15):BLM[k]&15,n,n>=5?edgeOf(i,j,k,o):0)}}
  if(j%90===89)yield}
 plantCrops(d,FW,hubs,FS,snowAt);
 // trees and rocks, back to front, kept clear of dishes and buildings
 const DS=dishes.map(o=>[(o.H.x+(o.off?o.off[0]:0))/FS,(o.H.y+(o.off?o.off[1]:0))/FS]);
 const up:Planted[]=[];let n=0;
 for(const[x,y,t,ow]of AR.props){const m=AR.meta[t];if(!m)continue;const[,,w,h,base]=m;
  if(DS.some(([dx,dy])=>Math.abs(dx-x)<w*.5+14&&y-dy>-12&&y-dy<h+10))continue;
  const hi=idmap[ow],pl=hubs[hi];if(pl?.disc&&Math.abs(pl.bx/FS-x)<w*.45+12&&y-pl.by/FS>-24&&y-pl.by/FS<h+4)continue;
  // nothing grows on or in front of the player's home
  const hm=st.home;if(hm&&Math.abs(hm.x/FS-x)<w*.45+hm.hw&&y-hm.y/FS>-hm.up&&y-hm.y/FS<h+6)continue;
  if(st.lamps?.some(q=>Math.abs(q.x/FS-x)<w*.45+7&&y-q.y/FS>-22&&y-q.y/FS<h+4))continue; // lighthouses stand clear
  const mu=hi<0||mute[hi],x0=Math.round(x-w/2),y0=Math.round(y-base);const look=treeNow(t,x,y),A=treeArt(look).d;up.push({x:x0,y:y0,w,h,t:look,charted:!mu});
  // ground colour under the tree: grass blades over the roots are drawn from it, and leaves lean toward it
  const gp=(Math.min(FH-1,Math.round(y)+1)*FW+Math.max(0,Math.min(FW-1,Math.round(x))))*4,G0=d[gp],G1=d[gp+1],G2=d[gp+2];
  for(let v=0;v<h;v++){const Y=y0+v;if(Y<0||Y>=FH)continue;for(let u=0;u<w;u++){const X=x0+u;if(X<0||X>=FW)continue;const q=(v*w+u)*4,al=A[q+3];if(!al)continue;const p=(Y*FW+X)*4;
   if(al===128){d[p]*=.72;d[p+1]*=.72;d[p+2]*=.76;continue}
   if(al===100){d[p]*=.86;d[p+1]*=.86;d[p+2]*=.88;continue}
   if(al===40){d[p]=G0*.72;d[p+1]=G1*.74;d[p+2]=G2*.72;continue}
   if(al===50){d[p]=Math.min(255,G0*1.12+10);d[p+1]=Math.min(255,G1*1.12+10);d[p+2]=Math.min(255,G2*1.06+6);continue}
   let r=A[q],g=A[q+1],b=A[q+2];if(mu){const l=r*.3+g*.59+b*.11,f=l*.5+(l>205?40:26);r=r*.1+f*.86;g=g*.1+f*.88;b=b*.1+f*.96+6}
   r+=(G0-r)*.08;g+=(G1-g)*.08;b+=(G2-b)*.08;
   d[p]=r;d[p+1]=g;d[p+2]=b}}
  if(++n%400===0)yield}
 LF.x.putImageData(out,0,0);planted=up;landReady=true;
}
function recompose(){st.composeJob=composeSteps()}
const WSPR={};
{const g=G();for(let y=15;y<=19;y++)rc(g,3+(y-15),y,18-2*(y-15),1,y==15?'#c98a52':y==19?'#6e4526':'#a86a3a');rc(g,11,4,1,11,'#6e4526');for(let y=5;y<=13;y++)rc(g,12,y,Math.round((y-4)*.8),1,y%3?'#fbf6ea':'#e8dcc8');rc(g,4,14,16,1,'#e0aa6a');WSPR.boat=toCanvas(outline(g));
 // mirrored copy for boats sailing left
 const m=document.createElement('canvas');m.width=WSPR.boat.width;m.height=WSPR.boat.height;const mx=m.getContext('2d');mx.translate(m.width,0);mx.scale(-1,1);mx.drawImage(WSPR.boat,0,0);WSPR.boatL=m}
const boats:any[]=[];
/* fog of war: drifting pixel clouds over cuisines you have not cooked from yet */
const CLOUDS:any[]=[],CLOUDSPR:HTMLCanvasElement[]=[];
{const mk=(w,h,blobs)=>{const cv=document.createElement('canvas');cv.width=w;cv.height=h;const x=cv.getContext('2d');
  const inD=(r,X,Y)=>{const dy=Y+.5;if(dy<=-r||dy>=r)return false;const hh=Math.round(Math.sqrt(r*r-dy*dy));return X>=-hh&&X<hh};
  const k=(X,Y)=>blobs.some(([cx,cy,r])=>inD(r,X-cx,Y-cy));
  for(let Y=0;Y<h;Y++)for(let X=0;X<w;X++){if(!k(X,Y))continue;
   const edge=!k(X,Y+1)||!k(X,Y+2),top=!k(X,Y-2)||!k(X-2,Y-1);
   x.fillStyle=!k(X,Y+1)?'#9ea9bb':edge?'#c9d1de':top?'#ffffff':'#eef1f6';x.fillRect(X,Y,1,1)}
  return cv};
 // big cumulus banks: a flat base of overlapping puffs with taller ones on top
 for(let v=0;v<4;v++){const n=5+v,W=110+v*16,bl=[];let x0=10;
  for(let i=0;i<n;i++){const r=7+Math.floor(hash(v*17+i,5)*6),cx=Math.round(x0+r*.6);bl.push([cx,34-Math.floor(r*.45),r]);x0=cx+r*.9;
   if(i>0&&i<n-1&&hash(v,i*3)>.35){const R=9+Math.floor(hash(i,v*7)*7);bl.push([cx,30-R*.7,R])}}
  const Wd=Math.ceil(x0+12);const cv=mk(Math.max(W,Wd),44,bl),sh=document.createElement('canvas');sh.width=cv.width;sh.height=cv.height;
  const sx=sh.getContext('2d');sx.drawImage(cv,0,0);sx.globalCompositeOperation='source-in';sx.fillStyle='#0c1420';sx.fillRect(0,0,sh.width,sh.height);cv.shadow=sh;CLOUDSPR.push(cv)}}
function placeClouds(){CLOUDS.length=0;const G=330;
 for(let gy=0;gy*G<WH;gy++)for(let gx=0;gx*G<WW;gx++){const h=hash(gx+911,gy+37);if(h<.4)continue;
  const x=(gx+hash(gy,gx+5))*G,y=(gy+hash(gx+3,gy))*G,i=ownerAtW(x,y);if(i<0||hubs[i].disc)continue;
  CLOUDS.push({x,y,s:CLOUDSPR[Math.floor(hash(gx,gy+77)*CLOUDSPR.length)],p:hash(gx+1,gy+1)*6.28,v:4+hash(gy+2,gx)*6})}
 CLOUDS.sort((a,b)=>a.y-b.y)}
/* the clouds that covered a land before its first dish (played parting when it is charted) */
function cloudsFor(H){const g=regionGlow(H),out=[];if(!g)return out;const G=150;
 for(let y=g.y+G*.3,j=0;y<g.y+g.h;y+=G*.7,j++)for(let x=g.x+(j%2?G*.7:G*.2),i=0;x<g.x+g.w;x+=G,i++){const n=ownerAtW(x,y);if(n<0||hubs[n]!==H)continue;out.push({x,y,s:CLOUDSPR[Math.floor(hash(i+j*7,77)*CLOUDSPR.length)]})}
 return out}
// boats sail open water between depth 18 and 80, turning away from shallows and the deep ocean
const BOAT_D0=18,BOAT_D1=80,boatOk=(x,y)=>{if(x<40||y<40||x>WW-40||y>WH-40)return false;const d=depthAtW(x,y);return d>=BOAT_D0&&d<=BOAT_D1};
function placeBoats(){placeClouds();boats.length=0;for(let n=0;n<8000&&boats.length<10;n++){const x=hash(n,301)*WW,y=hash(307,n)*WH,dp=depthAtW(x,y);if(dp<22||dp>70)continue;if(boats.some(b=>Math.hypot(b.x-x,b.y-y)<520))continue;boats.push({x,y,p:hash(n,311)*6.28,h:hash(n,313)*6.28,v:8+hash(317,n)*6,w:hash(n,319)*100})}flagBoats()}
/* a boat for every cuisine with a star, on the open water nearest its land; it stays around there */
function flagBoats(){const own=hubs.filter(H=>H.disc&&unlocked('boat',H.cs.stars));if(!own.length)return;
 const sea=[];for(let y=60;y<WH-40;y+=26)for(let x=60;x<WW-40;x+=26){const d=depthAtW(x,y);if(d>=24&&d<=60)sea.push([x,y])}
 for(const H of own){let best=null,bd=1e9;for(const[x,y]of sea){const d=Math.hypot(x-H.x,y-H.y);if(d<bd&&!boats.some(b=>b.of&&Math.hypot(b.x-x,b.y-y)<150)){bd=d;best=[x,y]}}
  if(!best)continue;const[x,y]=best,s=hubs.indexOf(H);
  for(let i=boats.length-1;i>=0;i--)if(!boats[i].of&&Math.hypot(boats[i].x-x,boats[i].y-y)<240)boats.splice(i,1);
  boats.push({x,y,ox:x,oy:y,of:H,p:hash(s,331)*6.28,h:hash(s,337)*6.28,v:7+hash(331,s)*3,w:hash(s,341)*100})}}
function sailBoats(dt){if(dt<=0)return;dt=Math.min(dt,.1);
 for(const b of boats){b.w+=dt;b.h+=Math.sin(b.w*.23+b.p)*.12*dt; // slow wander
  if(b.of&&Math.hypot(b.ox-b.x,b.oy-b.y)>170){const to=Math.atan2(b.oy-b.y,b.ox-b.x);b.h+=Math.sign(Math.sin(to-b.h))*.35*dt} // back toward its own coast
  const step=b.v*dt,ahead=b.v*2.5;
  if(!boatOk(b.x+Math.cos(b.h)*ahead,b.y+Math.sin(b.h)*ahead*.6)){ // look ahead; turn toward the side that is open
   let t=0;for(let k=1;k<=12&&!t;k++)for(const sg of [1,-1]){const h=b.h+sg*k*.26;if(boatOk(b.x+Math.cos(h)*ahead,b.y+Math.sin(h)*ahead*.6)){t=sg*k*.26;break}}
   b.h+=t?Math.sign(t)*Math.min(Math.abs(t),1.6*dt):1.6*dt}
  const nx=b.x+Math.cos(b.h)*step,ny=b.y+Math.sin(b.h)*step*.6;if(boatOk(nx,ny)){b.x=nx;b.y=ny}}}
const swimmers=Array.from({length:230},(_,i)=>({x:hash(i,61)*WW,y:hash(67,i)*WH,r:60+hash(i,71)*120,sp:(.08+hash(73,i)*.12)*(i%2?1:-1),p:hash(i,79)*6.28,z:hash(83,i)<.25?2:1}));

const glints=Array.from({length:1100},(_,i)=>({x:hash(i,11)*WW,y:hash(13,i)*WH,p:hash(i,17)*6.28,s:.6+hash(19,i)*1.4}));
const fish=Array.from({length:120},(_,i)=>({x:hash(i,41)*WW,y:hash(43,i)*WH,per:5+hash(i,47)*8,p:hash(53,i)*10,dir:i%2?1:-1}));
const petals=[];
const BUGC=['#ffffff','#ffd84a','#ff9ac0','#b8a0ff','#ff9d4d'];
const bugs=(AR.bugs||[]).map(([x,y],i)=>({x:x*FS,y:y*FS,r:(4+hash(i,401)*8)*FS,sp:.3+hash(403,i)*.5,p:hash(i,407)*6.28,c:BUGC[i%5]}));
const flocks=Array.from({length:22},(_,i)=>({y:300+hash(i,411)*(WH-600),v:(30+hash(413,i)*30)*(i%2?1:-1),o:hash(i,417)*WW,p:hash(419,i)*6.28,n:3+Math.floor(hash(i,421)*4)}));
const gulls=Array.from({length:26},(_,i)=>({y:150+hash(i,23)*(WH-300),v:(18+hash(29,i)*22)*(i%2?1:-1),o:hash(i,31)*WW,p:hash(37,i)*6.28}));

/* the selected cuisine's territory: its land lifted toward warm light, edged with a bright line
   inside the border. Built once per cuisine over its bounding box, in art pixels. */
let BOXES=null;const GLOWS=new Map();
function regionGlow(H){
 if(GLOWS.has(H))return GLOWS.get(H);
 if(!BOXES){BOXES=new Map();for(let j=0;j<FH;j++)for(let i=0;i<FW;i++){const o=OWNI[j*FW+i];if(!o)continue;let b=BOXES.get(o);if(!b){b=[i,j,i,j];BOXES.set(o,b)}if(i<b[0])b[0]=i;if(i>b[2])b[2]=i;if(j<b[1])b[1]=j;if(j>b[3])b[3]=j}}
 const hi=hubs.indexOf(H),own=idmap.indexOf(hi)+1,b=BOXES.get(own);
 if(!own||!b){GLOWS.set(H,null);return null}
 const M=3,X0=b[0]-M,Y0=b[1]-M,w=b[2]-b[0]+1+2*M,h=b[3]-b[1]+1+2*M,cv=document.createElement('canvas');cv.width=w;cv.height=h;
 const x=cv.getContext('2d'),im=x.createImageData(w,h),d=im.data;
 const at=(i,j)=>i>=0&&j>=0&&i<FW&&j<FH?OWNI[j*FW+i]:0,me=(i,j)=>at(i,j)===own;
 const near=(I,J,r)=>{for(let v=-r;v<=r;v++)for(let u=-r;u<=r;u++)if(Math.abs(u)+Math.abs(v)<=r&&me(I+u,J+v))return true;return false};
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const I=i+X0,J=j+Y0,p=(j*w+i)*4;
  if(me(I,J)){const e=!me(I+1,J)||!me(I-1,J)||!me(I,J+1)||!me(I,J-1);
   if(e){d[p]=255;d[p+1]=252;d[p+2]=232;d[p+3]=230}else{d[p]=255;d[p+1]=240;d[p+2]=190;d[p+3]=96}}
  else if(near(I,J,1)){d[p]=255;d[p+1]=200;d[p+2]=64;d[p+3]=255}       // gold line just outside the border
  else if(near(I,J,2)){d[p]=255;d[p+1]=200;d[p+2]=64;d[p+3]=255}
  else if(near(I,J,3)){d[p]=58;d[p+1]=32;d[p+2]=12;d[p+3]=170}}        // dark edge so the gold reads on any ground
 x.putImageData(im,0,0);const g={cv,x:X0*FS,y:Y0*FS,w:w*FS,h:h*FS};GLOWS.set(H,g);return g}
export { planted, BLM, CLOUDS, cloudsFor, regionGlow, NPX, OWNI, DEP, INL, idmap, LF, landReady, ownerAtW, depthAtW, FOAMB, FB, loadImg, readPixels, composeSteps, recompose, WSPR, boats, placeBoats, sailBoats, swimmers, glints, fish, petals, BUGC, bugs, flocks, gulls };
