// @ts-nocheck
// Ported from the single-file page; types are added module by module (see PLAN.md).
import { st } from './state';
import { $ } from './core';
import { WH, WW, hubs } from './world';
/* view */
const cv=$('#cv'),ctx=cv.getContext('2d'),stage=$('#stage');
const BANNER_S=.42;let cw=1,ch=1,dpr=1;const V={cx:WW/2,cy:WH/2,S:.5};st.anim=null;
const minS=()=>Math.max(cw/WW,ch/WH)*.98,maxS=6;
st.zt=null;st.inert=null;
const clampS=s=>Math.max(minS(),Math.min(maxS,s));
const P2=(x,y)=>[(x-V.cx)*V.S+cw/2,(y-V.cy)*V.S+ch/2];
const U=(x,y)=>[(x-cw/2)/V.S+V.cx,(y-ch/2)/V.S+V.cy];
function boxOf(list,pad=40){return[Math.min(...list.map(H=>H.x-H.IR))-pad,Math.min(...list.map(H=>H.y-H.IR))-pad,Math.max(...list.map(H=>H.x+H.IR))+pad,Math.max(...list.map(H=>H.y+H.IR))+pad]}
function viewFor(b){return{cx:(b[0]+b[2])/2,cy:(b[1]+b[3])/2,S:clampS(Math.min(cw/(b[2]-b[0]),ch/(b[3]-b[1])))}}
function clampTo(v){const S=clampS(v.S),vw=cw/S,vh=ch/S,m=.06;let cx=v.cx,cy=v.cy;
 cx=vw>=WW?WW/2:Math.max(vw/2-vw*m,Math.min(WW-vw/2+vw*m,cx));cy=vh>=WH?WH/2:Math.max(vh/2-vh*m,Math.min(WH-vh/2+vh*m,cy));return{cx,cy,S}}
function fly(v){const to=clampTo(v),d=Math.hypot(to.cx-V.cx,to.cy-V.cy)*Math.min(V.S,to.S),z=Math.abs(Math.log(to.S/V.S));
 st.anim={from:{cx:V.cx,cy:V.cy,S:V.S},to,t0:performance.now(),dur:Math.min(1600,650+d*.35+z*260)};st.zt=null;st.inert=null}
function homeView(){const L=hubs.filter(H=>H.disc&&(cw>=700||H.c.region!=='europe'));return viewFor(boxOf(L.length?L:hubs,cw<700?0:20))}
let sized=false;
const ro=new ResizeObserver(()=>{const r=stage.getBoundingClientRect();cw=Math.max(1,r.width);ch=Math.max(1,r.height);dpr=Math.min(2,devicePixelRatio||1);cv.width=cw*dpr;cv.height=ch*dpr;if(!sized){let kept=null;try{kept=JSON.parse(sessionStorage.getItem('fa.view')||'null');sessionStorage.removeItem('fa.view')}catch{}Object.assign(V,kept&&Number.isFinite(kept.S)?kept:homeView());sized=true}V.S=clampS(V.S)});
ro.observe(stage);

export { cv, ctx, stage, BANNER_S, cw, ch, dpr, V, minS, maxS, clampS, P2, U, boxOf, viewFor, clampTo, fly, homeView, sized, ro };
