// @ts-nocheck
// Ported from the single-file page; types are added module by module (see PLAN.md).
import { snowAtW } from './seasons';
import { st } from './state';
import { RM, hash, hsl } from './core';
import { BANNER_S, P2, U, V, ch, ctx, cw, dpr } from './view';
import { CLOUDS, FB, FOAMB, LF, regionGlow, WSPR, boats, sailBoats, bugs, depthAtW, ownerAtW, fish, flocks, glints, gulls, swimmers } from './land';
import { AR, FH, FS, FW, HB, WW, dishes, hubs } from './world';
import { T } from './physics';
import { hover, sDish } from './input';
import { dishLabel, nameLabel } from './landmark';
import { drawLife, drawLitHouse, houseOf, plotBox } from './grow';
import { litShape } from './pix';
import { drawBalloons, drawBought, drawCranes, drawHome, drawPets, drawSwimming, drawTravel } from './fleet';
import { drawLetters, drawMail } from './mailboats';
import { drawDusk, drawLighthouses, drawLights, sky } from './sky';
import { drawLeaves, drawLightning, drawWeather, drawWet } from './weather';
import { drawAurora, drawCompass, drawFallingStars, drawSerpent } from './wonders';
import { BOAT_CX, BOAT_CY, BOAT_H, BOAT_W, flagBoat } from './unlocks';
import { FLAG_AX, FLAG_AY, FLAG_H, FLAG_W, ROW_H, ROW_W, WAVES, flagPole, starRow } from './flagpole';
import { drawGround, drawOver, drawPartingClouds, hubScale, poseOf, wisp } from './mapfx';
function clearDishLabels(){}
/* drawing */
function label(c,txt,x,y,font,fill,stroke='rgba(255,250,238,.95)'){c.font=font;c.lineWidth=4;c.strokeStyle=stroke;c.lineJoin='round';c.strokeText(txt,x,y);c.fillStyle=fill;c.fillText(txt,x,y)}
// outlines around a dish's own shape, drawn behind it: one-pixel gold for a staple (lit from the
// upper left), one-pixel light for the selected dish, or light outside the gold when it is both
const RIM={n:28,o:2},rims=new WeakMap();
function rimOf(spr,gold,lit){const key=(gold?1:0)+(lit?2:0);let m=rims.get(spr);if(!m)rims.set(spr,m={});if(m[key])return m[key];
 const N=RIM.n,O=RIM.o,g=document.createElement('canvas');g.width=g.height=N;const gc=g.getContext('2d'),d=spr.getContext('2d').getImageData(0,0,24,24).data;
 let on=(x,y)=>x>=0&&y>=0&&x<24&&y<24&&d[(y*24+x)*4+3]>0;
 const ring=col=>{const add=new Set(),was=on;for(let y=-O;y<24+O;y++)for(let x=-O;x<24+O;x++)if(!was(x,y)&&(was(x-1,y)||was(x+1,y)||was(x,y-1)||was(x,y+1))){gc.fillStyle=col(was(x+1,y)||was(x,y+1));gc.fillRect(x+O,y+O,1,1);add.add(x+','+y)}
  on=(x,y)=>was(x,y)||add.has(x+','+y)};
 if(gold)ring(top=>top?'#ffe070':'#e09a1c');
 if(lit)ring(()=>'#fff6d0');
 return m[key]=g}
function corners(c,x,y,s){const k=Math.max(6,s*.18);[[3,'#2a1a10'],[1.5,'#f2b632']].forEach(([lw,col])=>{c.lineWidth=lw;c.strokeStyle=col;[[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx,sy])=>{const X=x+sx*s/2,Y=y+sy*s/2;c.beginPath();c.moveTo(X,Y-sy*k);c.lineTo(X,Y);c.lineTo(X-sx*k,Y);c.stroke()})})}
let skyFlies=[],lastT=0,glowH=null,glowT=0;
function draw(){
 const c=ctx;c.setTransform(dpr*V.S,0,0,dpr*V.S,dpr*(cw/2-V.cx*V.S),dpr*(ch/2-V.cy*V.S));c.imageSmoothingEnabled=false;
 c.fillStyle='#1c5cb8';{const[x0,y0]=U(0,0),[x1,y1]=U(cw,ch);c.fillRect(x0-10,y0-10,x1-x0+20,y1-y0+20)}
 if(st.mapLoaded)c.drawImage(LF.cv,0,0,FW*FS,FH*FS);
 drawGround(c);
 if(st.mapLoaded)drawWet(c,(x,y,m=40)=>{const[ax,ay]=U(0,0),[bx,by]=U(cw,ch);return x>ax-m&&x<bx+m&&y>ay-m&&y<by+m},V.S);
 // the selected cuisine's land is lit up (other cuisines stay as they are)
 {const sH=st.sel?(st.sel.kind==='hub'?st.sel:st.sel.H):null,g=st.mapLoaded&&sH?regionGlow(sH):null;if(sH!==glowH){glowH=sH;glowT=performance.now()}if(g){const on=Math.min(1,(performance.now()-glowT)/240);c.globalAlpha=RM?1:on*(.8+.2*Math.sin(T*2.2));c.drawImage(g.cv,g.x,g.y,g.w,g.h);c.globalAlpha=1}}
 const [vx0,vy0]=U(0,0),[vx1,vy1]=U(cw,ch),inV=(x,y,m=40)=>x>vx0-m&&x<vx1+m&&y>vy0-m&&y<vy1+m;
 if(st.mapLoaded){
 // fish shadows gliding under the surface
 if(!RM)for(const f of swimmers){const a=T*f.sp+f.p,x=f.x+Math.cos(a)*f.r,y=f.y+Math.sin(a)*f.r*.6;if(!inV(x,y))continue;if(depthAtW(x,y)<10)continue;const dir=Math.sign(-Math.sin(a)*f.sp)||1,z=FS*f.z,X=Math.round(x/FS)*FS,Y=Math.round(y/FS)*FS;c.fillStyle='rgba(18,48,92,.35)';c.fillRect(X-4*z,Y-z,8*z,2*z);c.fillRect(X-3*z,Y-2*z,6*z,4*z);c.fillRect(X-dir*5*z,Y-2*z,z,4*z)}
 // boats bobbing, with a wake
 // floating driftwood, barrels and buoys: bob in place with a small ripple
 if(st.ATLI)for(const f of AR.floats){const m=AR.meta[f[2]];if(!m)continue;const x=f[0]*FS,y=f[1]*FS;if(!inV(x,y,40))continue;const ph=hash(f[0],f[1])*6.28,bob=RM?0:Math.round(Math.sin(T*1.1+ph)*1)*FS,w=m[2]*FS,h=m[3]*FS;
  c.fillStyle='rgba(255,255,255,.45)';const rr=Math.round((w*.5+(RM?0:(T*.9+ph)%2)*FS*2)/FS)*FS;c.fillRect(x-rr,y+h*.5,rr*2,FS);
  {const sx=Math.round(x/FS)*FS,sy=Math.round((y+h*.5+4*FS)/FS)*FS,rw=Math.max(2,Math.round(w*.5/FS))*FS;c.fillStyle='rgba(6,34,78,.2)';c.fillRect(sx-rw,sy-FS,rw*2,FS*2);c.fillRect(sx-rw+FS,sy-2*FS,rw*2-2*FS,FS*4);c.fillRect(sx-rw+3*FS,sy-3*FS,rw*2-6*FS,FS*6)}
  c.drawImage(st.ATLI,m[0],m[1],m[2],m[3],x-w/2,y-h/2+bob,w,h)}
 drawCompass(c,T,inV);drawSwimming(c,T,inV);drawSerpent(c,T,inV);
 if(!RM){sailBoats(T-lastT)}lastT=T;
 for(const o of boats){if(!inV(o.x,o.y,60))continue;const s_=24*FS,bob=RM?0:Math.round(Math.sin(T*1.4+o.p)*1.5)*FS,cx=Math.cos(o.h),sy=Math.sin(o.h)*.6,X=Math.round(o.x/FS)*FS,Y=Math.round(o.y/FS)*FS;
  // wake: a fading trail of pixels behind the stern
  for(let k=1;k<=6;k++){const d=(6+k*5)*FS,a=.62-k*.08,wx=Math.round((o.x-cx*d)/FS)*FS,wy=Math.round((o.y+s_*.22-sy*d)/FS)*FS,sp=Math.round(k*.6+1)*FS;c.fillStyle=`rgba(255,255,255,${a})`;c.fillRect(wx-sp,wy-sp*.5,FS*2,FS);c.fillRect(wx+sp,wy+sp*.5,FS*2,FS)}
  {const hull=cx<0?WSPR.boatL:WSPR.boat;if(o.bought)drawBought(c,o,X,Y+bob,cx<0,T);else if(o.of)c.drawImage(flagBoat(o.of.id,hull,cx<0,RM?0:Math.floor(T*4+o.p)),X-BOAT_CX*FS,Y-BOAT_CY*FS+bob,BOAT_W*FS,BOAT_H*FS);else c.drawImage(hull,X-s_/2,Y-s_/2+bob,s_,s_)}const ph=RM?0:(T*1.2+o.p)%2,rr=Math.round((s_*.3+ph*FS*3)/FS)*FS;c.fillStyle=`rgba(255,255,255,${.6-ph*.28})`;c.fillRect(X-rr,Y+s_*.22+bob,rr*2,FS)}
 drawMail(c,T,inV);
 // surface strokes: designed 4-frame shimmer, one per jittered cell, tinted by depth
 {const Gs=46,st=V.S<.22?3:V.S<.4?2:1,gx0=Math.floor(vx0/Gs)-1,gx1=Math.ceil(vx1/Gs)+1,gy0=Math.floor(vy0/Gs)-1,gy1=Math.ceil(vy1/Gs)+1;
  for(let gy=gy0;gy<=gy1;gy+=st)for(let gx=gx0;gx<=gx1;gx+=st){const h=hash(gx+500,gy+500);if(h<.3)continue;const x=gx*Gs+hash(gy+9,gx+3)*Gs,y=gy*Gs+hash(gx+7,gy+11)*Gs;const dp=depthAtW(x,y);if(dp<6)continue;
   const fr=RM?0:Math.floor(T*2.4+h*16)%4,L=(3+Math.floor(h*5))*FS,dx=[0,1,2,1][fr]*FS,yy=Math.round(y/FS)*FS,xx=Math.round(x/FS)*FS+dx;
   c.fillStyle=dp<18?'#a9e6f2':dp<40?'#79c6ec':'#5aa6df';c.fillRect(xx,yy,L-(fr==3?FS:0),FS);if(fr==1||fr==2){c.fillStyle=dp<18?'#e8fbff':'#a9dcf4';c.fillRect(xx+FS,yy-FS,L-2*FS,FS)}}}
 // shore foam lapping along the painted foam line
 if(V.S>.22){const bx0=Math.floor(vx0/FS/FB),bx1=Math.floor(vx1/FS/FB),by0=Math.floor(vy0/FS/FB),by1=Math.floor(vy1/FS/FB);
  for(let by=by0;by<=by1;by++)for(let bx=bx0;bx<=bx1;bx++){const A=FOAMB.get(bx+','+by);if(!A)continue;for(let n=0;n<A.length;n+=2){const i=A[n],j=A[n+1],a=RM?.3:Math.sin(T*1.6-(i*.07+j*.06)+hash(i,j)*.8);if(a<.55)continue;c.fillStyle=a>.85?'#ffffff':'rgba(255,255,255,.55)';c.fillRect(i*FS,j*FS,FS*2,FS)}}}
 // glints
 if(!RM)for(const g of glints){if(!inV(g.x,g.y)||depthAtW(g.x,g.y)<14)continue;const a=Math.sin(T*g.s+g.p);if(a<.55)continue;const z=FS*(a>.85?2:1),X=Math.round(g.x/FS)*FS,Y=Math.round(g.y/FS)*FS;c.fillStyle=`rgba(255,255,255,${Math.min(1,(a-.55)*2.6)})`;c.fillRect(X,Y-z,FS,z*2+FS);c.fillRect(X-z,Y,z*2+FS,FS)}
 // jumping fish with splash
 if(!RM)for(const f of fish){if(!inV(f.x,f.y)||depthAtW(f.x,f.y)<14)continue;const t=((T+f.p)%f.per);if(t<.9){const u=t/.9,x=Math.round((f.x+f.dir*u*36)/FS)*FS,y=Math.round((f.y-Math.sin(Math.PI*u)*30)/FS)*FS;c.fillStyle='#2a1a10';c.fillRect(x-5,y-3,10,6);c.fillStyle=u<.5?'#f6a04a':'#e8884a';c.fillRect(x-4,y-2,8,4);c.fillStyle='#fff';c.fillRect(x+f.dir*2-1,y-2,2,2);c.fillStyle='#f6a04a';c.fillRect(x-f.dir*6-2,y-2,3,4)}else if(t<1.6){const u=(t-.9)/.7,rr=6+u*16;c.fillStyle=`rgba(255,255,255,${.8*(1-u)})`;for(let a=0;a<8;a++)c.fillRect(Math.round((f.x+f.dir*36+Math.cos(a*.785)*rr)/FS)*FS,Math.round((f.y+Math.sin(a*.785)*rr*.45)/FS)*FS,4,2)}}
 // seagulls; at night the birds and butterflies rest and fireflies come out
 const dark=sky().lamps>.5,flies=[];
 if(!RM&&!dark){for(const g of gulls){const x=Math.round((((g.o+g.v*T)%WW+WW)%WW)/FS)*FS,y=Math.round((g.y+Math.sin(T*.5+g.p)*30)/FS)*FS,f=Math.sin(T*6+g.p)>0;if(!inV(x,y))continue;const u=FS;c.fillStyle='rgba(20,40,60,.18)';c.fillRect(x-3*u,y+20*u,6*u,u);c.fillStyle='#ffffff';c.fillRect(x-u,y,2*u,2*u);c.fillRect(x-4*u,y+(f?-2*u:u),3*u,u);c.fillRect(x+u,y+(f?-2*u:u),3*u,u);c.fillStyle='#2a3a48';c.fillRect(x-5*u,y+(f?-2*u:u),u,u);c.fillRect(x+4*u,y+(f?-2*u:u),u,u)}
  // songbird flocks crossing the land, with shadows on the ground
  for(const fl of flocks){const bx=(((fl.o+fl.v*T)%WW)+WW)%WW,by=fl.y+Math.sin(T*.3+fl.p)*40*FS;if(!inV(bx,by,200))continue;
   for(let k=0;k<fl.n;k++){const off=(k+1)>>1,sd=k%2?1:-1,x=Math.round((bx-Math.sign(fl.v)*off*6*FS)/FS)*FS,y=Math.round((by+sd*off*4*FS+Math.sin(T*2+k)*FS)/FS)*FS,f=Math.sin(T*9+k*1.7+fl.p)>0,u=FS;
    c.fillStyle='rgba(20,40,30,.16)';c.fillRect(x-2*u,y+16*u,4*u,u);
    c.fillStyle='#3a3046';c.fillRect(x,y,u,u);c.fillRect(x-2*u,y+(f?-u:0),2*u,u);c.fillRect(x+u,y+(f?-u:0),2*u,u)}}
  // butterflies over flower meadows (only when zoomed in enough to read)
  }
 if(!RM||dark){if(V.S*FS>=1.4)for(const b of bugs){if(!inV(b.x,b.y,20))continue;b.H??=hubs[ownerAtW(b.x,b.y)]||0;if(snowAtW(b.x,b.y))continue;if(!b.H||!b.H.disc||!b.H.cs.stars)continue; // where flowers grow
   const a=(RM?0:T*(dark?.4:1))*b.sp+b.p,x=Math.round((b.x+Math.cos(a)*b.r+Math.sin(a*2.3)*3*FS)/FS)*FS,y=Math.round((b.y+Math.sin(a*1.4)*b.r*.6-Math.abs(Math.sin(T*3+b.p))*2*FS)/FS)*FS,f=Math.sin(T*14+b.p)>0,u=FS;
   if(dark){flies.push({x,y,p:b.p});continue}
   c.fillStyle=b.c;if(f){c.fillRect(x-u,y,u,u);c.fillRect(x+u,y,u,u)}else{c.fillRect(x-u,y,u,u);c.fillRect(x+u,y,u,u);c.fillRect(x-u,y-u,u,u);c.fillRect(x+u,y-u,u,u)}c.fillStyle='#3a2a20';c.fillRect(x,y,u,u)}
 }
  skyFlies=flies}
 if(st.mapLoaded){drawLighthouses(c,inV);drawLife(c,hubs,FS,T,inV,hubScale);drawHome(c,T,inV);drawTravel(c,T,inV);drawPets(c,T,inV);drawCranes(c,T,inV);drawBalloons(c,T,inV)}
 // fog of war clouds, snapped to the art-pixel grid
 if(st.mapLoaded){for(const o of CLOUDS){const w=o.s.width*FS,h=o.s.height*FS,x=Math.round((o.x+(RM?0:Math.sin(T*.04*o.v/6+o.p)*40))/FS)*FS,y=Math.round(o.y/FS)*FS;if(!inV(x,y,w))continue;c.globalAlpha=.2;c.drawImage(o.s.shadow,x-w/2+6*FS,y-h/2+14*FS,w,h);c.globalAlpha=.9;c.drawImage(o.s,x-w/2,y-h/2,w,h)}c.globalAlpha=1}
 drawPartingClouds(c,FS);
 if(st.mapLoaded){drawLeaves(c,T,vx0,vy0,vx1,vy1,V.S);drawWeather(c,T,inV,V.S);drawDusk(c,vx0,vy0,vx1,vy1);drawLightning(c,T,inV,V.S);drawAurora(c,T,vx0,vx1,vy0,vy1);drawLights(c,T,inV,V.S,skyFlies);drawFallingStars(c,T,vx0,vx1,vy0,vy1)}
 c.setTransform(dpr,0,0,dpr,0,0);c.textAlign='center';c.textBaseline='middle';
 const fH=st.sel?(st.sel.kind==='hub'?st.sel:st.sel.H):null,hH=hover?(hover.kind==='hub'?hover:hover.H):null;
 c.setLineDash([6,6]);c.lineDashOffset=-T*14;
 for(const o of dishes)for(const id of (o.d.lineage||[])){const Tg=HB[id];if(!Tg)continue;
  const on=st.sel===o||hover===o||fH===Tg||hH===Tg||(st.sel&&st.sel===o.H);
  const[ax,ay]=P2(Tg.bx??Tg.x,Tg.by??Tg.y),[bx,by]=P2(o.x,o.y),mx=(ax+bx)/2,my=(ay+by)/2,dx=bx-ax,dy=by-ay;
  c.beginPath();c.moveTo(ax,ay);c.quadraticCurveTo(mx-dy*.18,my+dx*.18,bx,by);c.strokeStyle=on?hsl(o.H.h,60,30,.95):'rgba(70,45,20,.3)';c.lineWidth=on?2.5:1.5;c.stroke()}
 c.setLineDash([]);
 const dl=[];
 const order=[...dishes].sort((a,b)=>(a.y-b.y)+((a===st.sel||a===hover)-(b===st.sel||b===hover))*1e5);
 for(const o of order){
  o.sc+=((o===st.sel?1.2:o===hover?1.14:1)-o.sc)*.2;
  const pose=poseOf(o);if(!pose.show)continue;if(o===hover)wisp(o,FS);
  const[x,y]=P2(o.x,o.y),s=sDish(o),base=1;c.globalAlpha=base;
  c.fillStyle='rgba(40,25,10,.25)';c.beginPath();c.ellipse(x,y+s*.4,s*.36*pose.shadow,s*.1*pose.shadow,0,0,7);c.fill();
  // staples: a gold outline (rimOf), a twinkle on top, and three sparkles circling
  if(o.n>=3&&!RM){{const tw=Math.max(0,Math.sin(T*1.7+o.ph*2)),z=Math.max(2,s*.05)*tw;if(tw>.2){const tx=x+s*.3,ty=y-s*.42;c.fillStyle=`rgba(255,250,220,${tw})`;c.fillRect(tx-z/2,ty-z*2,z,z*4);c.fillRect(tx-z*2,ty-z/2,z*4,z)}}
   for(let k=0;k<3;k++){const a=T*.9+k*2.09+o.ph,sx=x+Math.cos(a)*s*.55,sy=y+Math.sin(a)*s*.4-s*.05,al=.5+.5*Math.sin(T*3+k+o.ph),z=Math.max(2,s*.05);c.fillStyle=`rgba(255,214,80,${al})`;c.fillRect(sx-z/2,sy-z*1.5,z,z*3);c.fillRect(sx-z*1.5,sy-z/2,z*3,z)}}
  c.imageSmoothingEnabled=false;
  const moving=pose.sx!==1||pose.sy!==1||pose.dy!==0;
  const lit=o===st.sel&&!moving,gold=o.n>=3;
  if(lit){c.fillStyle='rgba(255,236,170,.35)';c.beginPath();c.ellipse(x,y+s*.4,s*.5,s*.14,0,0,7);c.fill()}
  // squashes keep the dish's foot on the ground
  const w=moving?s*pose.sx:s,h=moving?s*pose.sy:s,dx=Math.round(x-w/2),dy=Math.round(moving?y+s/2-h+pose.dy*s:y-s/2);
  if(gold||lit){const kx=w/24*RIM.o,ky=h/24*RIM.o;c.drawImage(rimOf(o.spr,gold,lit),Math.round(dx-kx),Math.round(dy-ky),Math.round(w+2*kx),Math.round(h+2*ky))}
  c.drawImage(o.spr,dx,dy,Math.round(w),Math.round(h));
  let ly=y+s/2+4;
  
  if(pose.dy>=-1&&(s>=64||o===hover||(o.H===fH&&s>=40))){const lb=dishLabel(o.d.name);dl.push({lb,x:Math.round(x-lb.cssW/2),y:Math.round(ly-6),a:base,pri:o===hover||o===st.sel})}
  c.globalAlpha=1}
 const placed=[],bord=[...hubs].sort((p,q)=>(q===st.sel||q===hover)-(p===st.sel||p===hover)||q.dishes.length-p.dishes.length||(q.c.size||0)-(p.c.size||0));
 const hitR=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
 hubs.forEach(H=>H.bb=null);
 // flags share the map's pixel size, so they grow with the buildings, but stay readable far away; the pole
 // stands left of the name's centre. The star row keeps the size of the name.
 const FK=Math.max(1.5,FS*V.S),SK=Math.min(2,FK),poleX=15;
 for(const H of bord){const force=H===st.sel||H===hover;
  const[ax,ay]=P2(H.bx??H.x,H.by??H.y),x=Math.round(ax),y=Math.round(ay);
  const lb=nameLabel(H.c.name,H.h,H.disc);
  // the pole stands on the ground, or on the roof of the building
  const hs=houseOf(H),u=FS*V.S,foot=hs?Math.round(y-(plotBox(H).up-2)*u):y;
  const top=foot-FLAG_AY*FK,ly=y+2+(hs?Math.round(plotBox(H).down*u):0),sy=ly+lb.cssH-2,w=Math.max(FLAG_W*FK,lb.cssW,H.disc?ROW_W*SK:0),bottom=H.disc?sy+ROW_H*SK:ly+lb.cssH;
  // the flag flies to the right, so the left side only holds the name and the building
  const lw=Math.max(lb.cssW,H.disc?ROW_W*SK:0)/2,pw=hs?0:poleX*FK/2,box=[x-Math.max(lw,hs?plotBox(H).hw*u:pw+FLAG_AX*FK),top,x+Math.max(lw,(FLAG_W-FLAG_AX)*FK-pw),bottom];
  const onScreen=!(x<-w||x>cw+w||bottom<-20||top>ch+20);
  // shown unless zoomed out too far or crowded out by a flag placed before it
  const show=onScreen&&(force||(V.S>=BANNER_S&&!placed.some(q=>hitR(box,q))));
  // ease in and out instead of popping (no easing with reduced motion)
  H.va=RM?(show?1:0):(H.va??0)+((show?1:0)-(H.va??0))*.2;
  if(!onScreen||H.va<.02){if(!show)H.va=onScreen?H.va:0;continue}
  if(show){placed.push(box);H.bb=box;H.bpx=w/2+6;H.btp=hs?y-foot+20:y-top;H.bbp=bottom-y}
  const e=H.va*H.va*(3-2*H.va),sc=(.6+.4*e)*hubScale(H);
  c.globalAlpha=e;
  const px=x-pw-FLAG_AX*FK,fw=FLAG_W*sc*FK,fh=FLAG_H*sc*FK;
  const fr=RM?0:Math.floor(T*7+H.x*.013)%WAVES;
  c.imageSmoothingEnabled=false;
  const flag=flagPole(H.id,H.disc,fr),fy=foot-FLAG_AY*sc*FK,o1=sc*FK;
  // selected: a light outline around the building and its flag, as on dishes
  if(force){c.drawImage(litShape(flag),px-o1,fy-o1,fw+2*o1,fh+2*o1);drawLitHouse(c,H,FS,hubScale(H),P2,V.S)}
  c.drawImage(flag,px,fy,fw,fh);
  c.drawImage(lb,Math.round(x-lb.cssW/2),ly,lb.cssW,lb.cssH);
  if(H.disc)c.drawImage(starRow(H.cs.stars),Math.round(x-ROW_W*SK/2),sy,ROW_W*SK,ROW_H*SK);c.globalAlpha=1}
 // dish names last, skipping any that would cover a landmark or another name
 dl.sort((a,b)=>b.pri-a.pri);
 for(const L of dl){let box=[L.x+2,L.y+2,L.x+L.lb.cssW-2,L.y+L.lb.cssH-2];if(!L.pri&&placed.some(q=>hitR(box,q)))continue;
  if(L.pri){for(let n=0;n<4;n++){const q=placed.find(q=>hitR(box,q));if(!q)break;const dy=q[3]-box[1]+2;L.y+=dy;box=[box[0],box[1]+dy,box[2],box[3]+dy]}}placed.push(box);
  c.globalAlpha=L.a;c.drawImage(L.lb,L.x,L.y,L.lb.cssW,L.lb.cssH);c.globalAlpha=1}
 drawLetters(c,T,P2,V.S,cw,ch);
 drawOver(c,P2,V.S*FS);
}
export { label, banner, corners, draw, clearDishLabels };
