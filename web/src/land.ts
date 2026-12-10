// @ts-nocheck
// Ported from the single-file page; types are added module by module (see PLAN.md).
import { st } from './state';
import { AR, FH, FS, FW, WH, WW, dishes, hubs } from './world';
import { G, outline, rc, toCanvas } from './sprites';
import { hash } from './core';
/* land: painted offline by tools/paint_map.py (terrain.png). Here we only recolour territories
   (uncharted cuisines are muted, cooked ones get a tint and a coloured border) and stamp the trees,
   leaving room around dishes. info.png: R = owner+1, G = water depth px, B = inland distance px. */
const NPX=FW*FH,OWNI=new Uint8Array(NPX),DEP=new Uint8Array(NPX),INL=new Uint8Array(NPX);
const idmap=AR.ids.map(id=>hubs.findIndex(H=>H.id===id));
const LF={cv:document.createElement('canvas')};LF.cv.width=FW;LF.cv.height=FH;LF.x=LF.cv.getContext('2d');
st.BASE=null;st.ATL=null;st.ATLI=null;st.ATLS=null;let landReady=false;st.mapLoaded=false;st.composeJob=null;
const ownerAtW=(x,y)=>{const i=Math.floor(x/FS),j=Math.floor(y/FS);if(i<0||j<0||i>=FW||j>=FH)return -1;const v=OWNI[j*FW+i];return v?idmap[v-1]:-1};
const depthAtW=(x,y)=>{const i=Math.floor(x/FS),j=Math.floor(y/FS);if(i<0||j<0||i>=FW||j>=FH)return 255;const k=j*FW+i;return OWNI[k]?0:DEP[k]};
let FOAMB=new Map();const FB=128;
function loadImg(src){return new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>rej(new Error('could not load '+src.slice(0,40)));im.src=src})}
function readPixels(im){const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);return x.getImageData(0,0,im.width,im.height)}
function* composeSteps(){
 const out=LF.x.createImageData(FW,FH),d=out.data,s=st.BASE.data,mute=hubs.map(H=>!H.disc);
 for(let j=0;j<FH;j++){
  for(let i=0;i<FW;i++){const k=j*FW+i,p=k*4,o=OWNI[k];let r=s[p],g=s[p+1],b=s[p+2];
   if(o){const hi=idmap[o-1],H=hubs[hi];
    if(mute[hi]){const l=r*.3+g*.59+b*.11;r=r*.38+(l*.92+24)*.62;g=g*.38+(l*.95+24)*.62;b=b*.38+(l*.86+20)*.62}
    else{const t=H.tint;r+=(t[0]-r)*.1;g+=(t[1]-g)*.1;b+=(t[2]-b)*.1}
    // border: any 4-neighbour owned by another cuisine, so the line is 2px (one on each side)
    let ob=0;{const nb=[i+1<FW?OWNI[k+1]:o,j+1<FH?OWNI[k+FW]:o,i>0?OWNI[k-1]:o,j>0?OWNI[k-FW]:o];for(const v of nb)if(v&&v!==o){ob=v;break}}
    if(ob){const hi2=idmap[ob-1],H2=hubs[hi2];
     if(!mute[hi]){const t=H.tint;r=t[0]*.9;g=t[1]*.9;b=t[2]*.9}
     else if(!mute[hi2]){r*=.42;g*=.42;b*=.46}
     else if(H2.c.region!==H.c.region){r*=.48;g*=.48;b*=.52}
     else{r*=.62;g*=.62;b*=.66}}
    else if(!mute[hi]){const o2=i+2<FW?OWNI[k+2]:o,o3=j+2<FH?OWNI[k+2*FW]:o,o4=i>1?OWNI[k-2]:o,o5=j>1?OWNI[k-2*FW]:o;
     if((o2&&o2!==o)||(o3&&o3!==o)||(o4&&o4!==o)||(o5&&o5!==o)){const t=H.tint;r+=(t[0]-r)*.45;g+=(t[1]-g)*.45;b+=(t[2]-b)*.45}}}
   d[p]=r;d[p+1]=g;d[p+2]=b;d[p+3]=255}
  if(j%90===89)yield}
 // trees and rocks, back to front, kept clear of dishes
 const DS=dishes.map(o=>[(o.H.x+(o.off?o.off[0]:0))/FS,(o.H.y+(o.off?o.off[1]:0))/FS]);
 const A=st.ATL.data,AW=st.ATL.width;let n=0;
 for(const[x,y,t,ow]of AR.props){const m=AR.meta[t];if(!m)continue;const[ax,ay,w,h,base]=m;
  if(DS.some(([dx,dy])=>Math.abs(dx-x)<w*.5+14&&y-dy>-12&&y-dy<h+10))continue;
  const hi=idmap[ow],mu=hi<0||mute[hi],x0=Math.round(x-w/2),y0=Math.round(y-base);
  // ground colour under the tree: grass blades over the roots are drawn from it, and leaves lean toward it
  const gp=(Math.min(FH-1,Math.round(y)+1)*FW+Math.max(0,Math.min(FW-1,Math.round(x))))*4,G0=d[gp],G1=d[gp+1],G2=d[gp+2];
  for(let v=0;v<h;v++){const Y=y0+v;if(Y<0||Y>=FH)continue;for(let u=0;u<w;u++){const X=x0+u;if(X<0||X>=FW)continue;const q=((ay+v)*AW+ax+u)*4,al=A[q+3];if(!al)continue;const p=(Y*FW+X)*4;
   if(al===128){d[p]*=.72;d[p+1]*=.72;d[p+2]*=.76;continue}
   if(al===100){d[p]*=.86;d[p+1]*=.86;d[p+2]*=.88;continue}
   if(al===40){d[p]=G0*.72;d[p+1]=G1*.74;d[p+2]=G2*.72;continue}
   if(al===50){d[p]=Math.min(255,G0*1.12+10);d[p+1]=Math.min(255,G1*1.12+10);d[p+2]=Math.min(255,G2*1.06+6);continue}
   let r=A[q],g=A[q+1],b=A[q+2];if(mu){const l=r*.3+g*.59+b*.11;r=r*.38+(l*.92+24)*.62;g=g*.38+(l*.95+24)*.62;b=b*.38+(l*.86+20)*.62}
   r+=(G0-r)*.08;g+=(G1-g)*.08;b+=(G2-b)*.08;
   d[p]=r;d[p+1]=g;d[p+2]=b}}
  if(++n%400===0)yield}
 LF.x.putImageData(out,0,0);landReady=true;
}
function recompose(){st.composeJob=composeSteps()}
const WSPR={};
{const g=G();for(let y=15;y<=19;y++)rc(g,3+(y-15),y,18-2*(y-15),1,y==15?'#c98a52':y==19?'#6e4526':'#a86a3a');rc(g,11,4,1,11,'#6e4526');for(let y=5;y<=13;y++)rc(g,12,y,Math.round((y-4)*.8),1,y%3?'#fbf6ea':'#e8dcc8');rc(g,4,14,16,1,'#e0aa6a');WSPR.boat=toCanvas(outline(g))}
const boats=[];
function placeBoats(){boats.length=0;for(let n=0;n<4000&&boats.length<10;n++){const x=hash(n,301)*WW,y=hash(307,n)*WH,dp=depthAtW(x,y);if(dp<20||dp>70)continue;if(boats.some(b=>Math.hypot(b.x-x,b.y-y)<900))continue;boats.push({x,y,p:hash(n,311)*6.28})}}
const swimmers=Array.from({length:170},(_,i)=>({x:hash(i,61)*WW,y:hash(67,i)*WH,r:60+hash(i,71)*120,sp:(.08+hash(73,i)*.12)*(i%2?1:-1),p:hash(i,79)*6.28,z:hash(83,i)<.25?2:1}));

const glints=Array.from({length:1100},(_,i)=>({x:hash(i,11)*WW,y:hash(13,i)*WH,p:hash(i,17)*6.28,s:.6+hash(19,i)*1.4}));
const fish=Array.from({length:80},(_,i)=>({x:hash(i,41)*WW,y:hash(43,i)*WH,per:5+hash(i,47)*8,p:hash(53,i)*10,dir:i%2?1:-1}));
const petals=[];
const BUGC=['#ffffff','#ffd84a','#ff9ac0','#b8a0ff','#ff9d4d'];
const bugs=(AR.bugs||[]).map(([x,y],i)=>({x:x*FS,y:y*FS,r:(4+hash(i,401)*8)*FS,sp:.3+hash(403,i)*.5,p:hash(i,407)*6.28,c:BUGC[i%5]}));
const flocks=Array.from({length:22},(_,i)=>({y:300+hash(i,411)*(WH-600),v:(30+hash(413,i)*30)*(i%2?1:-1),o:hash(i,417)*WW,p:hash(419,i)*6.28,n:3+Math.floor(hash(i,421)*4)}));
const gulls=Array.from({length:26},(_,i)=>({y:150+hash(i,23)*(WH-300),v:(18+hash(29,i)*22)*(i%2?1:-1),o:hash(i,31)*WW,p:hash(37,i)*6.28}));

export { NPX, OWNI, DEP, INL, idmap, LF, landReady, ownerAtW, depthAtW, FOAMB, FB, loadImg, readPixels, composeSteps, recompose, WSPR, boats, placeBoats, swimmers, glints, fish, petals, BUGC, bugs, flocks, gulls };
