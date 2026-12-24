// @ts-nocheck
// Ported from the single-file page; types are added module by module (see PLAN.md).
import { st } from './state';
import { P2, U, V, boxOf, ch, clampS, cv, cw, fly, viewFor } from './view';
import { FH, FS, FW, WH, WW, dishes, hubs } from './world';
import { ownerAtW } from './land';
import { hopDish, hopHub, mapDust, squashDish, tapLand, tapWater } from './mapfx';
import { $, esc } from './core';
import { focusOn, select } from './ui';
import { dropDish } from './physics';
import { mailAt } from './mailboats';
import { openMail } from './post';
/* interaction */
st.sel=null;let hover=null;const ptrs=new Map();let pan=null,pinch=null,down=null,drag=null;
const sDish=o=>Math.max(o.w*V.S,24)*o.sc;
function hit(x,y){
 for(const o of [...dishes].reverse()){const[sx,sy]=P2(o.x,o.y),s=sDish(o);if(Math.abs(sx-x)<=s*.45&&Math.abs(sy-y)<=s*.45)return o}
 for(const H of hubs)if(H.bb&&x>=H.bb[0]&&x<=H.bb[2]&&y>=H.bb[1]&&y<=H.bb[3])return H;
 return null;
}
function landAt(x,y){const[wx,wy]=U(x,y),h=ownerAtW(wx,wy);return h>=0?hubs[h]:null}
const tip=$('#tip');
function showTip(o,x,y){if(!o){tip.hidden=true;return}const n=o.kind==='dish'?o.d.name:o.c.name,nat=o.kind==='dish'?(o.d.native!==o.d.name?o.d.native:o.d.english):(o.disc?o.c.native:'uncharted');tip.innerHTML=`${esc(n)}<small>${esc(nat)}</small>`;tip.hidden=false;tip.style.left=Math.min(x+16,cw-tip.offsetWidth-8)+'px';tip.style.top=(y+18)+'px'}
cv.addEventListener('pointerdown',e=>{
 cv.setPointerCapture(e.pointerId);ptrs.set(e.pointerId,{x:e.offsetX,y:e.offsetY});st.anim=null;st.zt=null;st.inert=null;tip.hidden=true;
 if(ptrs.size===2){pan=null;down=null;const[a,b]=[...ptrs.values()],m=[(a.x+b.x)/2,(a.y+b.y)/2];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),S:V.S,w:U(...m)};return}
 const forcePan=e.shiftKey||e.button===1||e.button===2;let __p=null;
 const h=forcePan||mailAt(e.offsetX,e.offsetY)?null:(hit(e.offsetX,e.offsetY)||landAt(e.offsetX,e.offsetY));down={x:e.offsetX,y:e.offsetY,h,m:0};
 if(h&&h.kind==='dish'){const w=U(e.offsetX,e.offsetY);drag={o:h,dx:h.x-w[0],dy:h.y-w[1]};pan=null}
 else pan={x:e.offsetX,y:e.offsetY,cx:V.cx,cy:V.cy};
 cv.classList.add('grab');
});
cv.addEventListener('pointermove',e=>{
 if(ptrs.has(e.pointerId))ptrs.set(e.pointerId,{x:e.offsetX,y:e.offsetY});
 if(pinch&&ptrs.size===2){const[a,b]=[...ptrs.values()],m=[(a.x+b.x)/2,(a.y+b.y)/2];V.S=clampS(pinch.S*Math.hypot(a.x-b.x,a.y-b.y)/pinch.d);V.cx=pinch.w[0]-(m[0]-cw/2)/V.S;V.cy=pinch.w[1]-(m[1]-ch/2)/V.S;return}
 if(down)down.m=Math.max(down.m,Math.hypot(e.offsetX-down.x,e.offsetY-down.y));
 if(drag){if(down&&down.m>=5){const w=U(e.offsetX,e.offsetY);drag.o.held=true;drag.o.x=w[0]+drag.dx;drag.o.y=w[1]+drag.dy;drag.o.vx=drag.o.vy=0;tip.hidden=true}return}
 if(pan){const now=performance.now(),dt=Math.max(1,now-(pan.t||now-16));pan.vx=(e.offsetX-(pan.lx??pan.x))/dt*16;pan.vy=(e.offsetY-(pan.ly??pan.y))/dt*16;pan.lx=e.offsetX;pan.ly=e.offsetY;pan.t=now;V.cx=pan.cx-(e.offsetX-pan.x)/V.S;V.cy=pan.cy-(e.offsetY-pan.y)/V.S;return}
 const mail=mailAt(e.offsetX,e.offsetY);if(mail){hover=null;cv.classList.add('pt');showTip(null);return}
 hover=hit(e.offsetX,e.offsetY);const l=hover?null:landAt(e.offsetX,e.offsetY);
 cv.classList.toggle('pt',!!hover);showTip(hover||(l&&!l.disc?l:null),e.offsetX,e.offsetY);
});
/* the map answers a tap: dishes and landmarks bounce, water ripples, grass bends */
function tapFx(d){const[wx,wy]=U(d.x,d.y),h=d.h;if(h&&h.kind==='dish'){hopDish(h);return}if(h)hopHub(h);
 if(h&&h.bb&&d.x>=h.bb[0]&&d.x<=h.bb[2]&&d.y>=h.bb[1]&&d.y<=h.bb[3])return;
 const k=(Math.floor(wy/FS)*FW+Math.floor(wx/FS))*4,b=st.BASE;if(!b||wx<0||wy<0||wx>=FW*FS||wy>=FH*FS)return;
 if(ownerAtW(wx,wy)<0){tapWater(wx,wy,FS);return}
 const l=b.data[k]*.3+b.data[k+1]*.59+b.data[k+2]*.11,g=h&&!h.disc?l*.45+30:0;tapLand(wx,wy,FS,g?[g,g,g+6]:[b.data[k],b.data[k+1],b.data[k+2]])}
function endPtr(e){
 ptrs.delete(e.pointerId);cv.classList.remove('grab');
 if(pinch){if(ptrs.size<2)pinch=null;return}
 const mail=down&&down.m<5&&mailAt(down.x,down.y);if(mail){tapWater(...U(down.x,down.y),FS);void openMail(mail.post)}
 else if(down&&down.m<5){tapFx(down);select(down.h);if(down.h)focusOn(down.h)}
 if(drag){const o=drag.o;if(o.held){o.held=false;dropDish(o);squashDish(o);mapDust(o.x,o.y+o.w*.4,FS,6)}drag=null}
 if(pan&&pan.t&&performance.now()-pan.t<80&&Math.hypot(pan.vx,pan.vy)>1)st.inert={vx:pan.vx,vy:pan.vy};
 pan=null;down=null;
}
cv.addEventListener('contextmenu',e=>e.preventDefault());
addEventListener('keydown',e=>{const k={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(k){st.anim=null;V.cx+=k[0]*120/V.S;V.cy+=k[1]*120/V.S}});
cv.addEventListener('pointerup',endPtr);cv.addEventListener('pointercancel',endPtr);
cv.addEventListener('pointerleave',()=>{hover=null;tip.hidden=true});
function clampView(){const vw=cw/V.S,vh=ch/V.S,m=.06;
 if(vw>=WW)V.cx=WW/2;else V.cx=Math.max(vw/2-vw*m,Math.min(WW-vw/2+vw*m,V.cx));
 if(vh>=WH)V.cy=WH/2;else V.cy=Math.max(vh/2-vh*m,Math.min(WH-vh/2+vh*m,V.cy))}
function zoomAt(x,y,k){const w=U(x,y);V.S=clampS(V.S*k);V.cx=w[0]-(x-cw/2)/V.S;V.cy=w[1]-(y-ch/2)/V.S}
cv.addEventListener('wheel',e=>{e.preventDefault();st.anim=null;st.inert=null;const unit=e.deltaMode===1?33:e.deltaMode===2?ch:1;
 if(!e.ctrlKey&&Math.abs(e.deltaX)>Math.abs(e.deltaY)){V.cx+=e.deltaX*unit/V.S;return}
 let dy=Math.max(-160,Math.min(160,e.deltaY*unit));const k=Math.exp(-dy*(e.ctrlKey?.01:.0022));const base=st.zt?st.zt.S:V.S;st.zt={S:clampS(base*k),ax:e.offsetX,ay:e.offsetY}},{passive:false});

export { hover, ptrs, pan, pinch, down, drag, sDish, hit, landAt, tip, showTip, endPtr, clampView, zoomAt };
