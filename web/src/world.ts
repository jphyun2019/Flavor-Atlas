// @ts-nocheck
// Ported from the single-file page; types are added module by module (see PLAN.md).
import ARTJ from './generated/art.json';
import GEOJ from './generated/geo.json';
import { st } from './state';
import { $, D, REG, hash, hslRgb } from './core';
import { DSPR, seedOf } from './sprites';
import { currentState } from './game/fromData';
/* ===== world ===== */
const AR=ARTJ,GEO=GEOJ;
if(AR.pb){const b=Uint8Array.from(atob(AR.pb),c=>c.charCodeAt(0)),u=new Uint16Array(b.buffer);AR.props=[];for(let i=0;i<u.length;i+=4)AR.props.push([u[i],u[i+1],AR.types[u[i+2]],u[i+3]])}
const FS=AR.FS,FW=AR.W,FH=AR.H,WW=GEO.WW,WH=GEO.WH;
const MODE='earth';
const byReg={};D.cuisines.forEach(c=>(byReg[c.region]??=[]).push(c));
const hubs=[],HB={};
D.cuisines.forEach(c=>{
 const L=byReg[c.region],i=L.indexOf(c),n=L.length;
 const h=Math.round((REG[c.region].hue+(n>1?(i/(n-1)-.5)*44:0)+360)%360),lv=[0,5,-4,3,-2][i%5];
 const H={kind:'hub',c,id:c.id,ri:D.regions.findIndex(r=>r.id===c.region),h,ax:0,ay:0,x:0,y:0,vx:0,vy:0,bx:-999,by:-999,IR:100,dishes:[],links:[],bb:null};
 const hs=(d)=>(h+d+360)%360;H.land=[hslRgb(h,70,60+lv),hslRgb(hs(-16),58,48+lv),hslRgb(hs(12),85,73+lv),hslRgb(hs(-24),52,40+lv)];H.mute=[hslRgb(h,30,79),hslRgb(hs(-14),24,70),hslRgb(hs(10),38,87),hslRgb(hs(-20),20,62)];
 H.tint=hslRgb(h,78,56);hubs.push(H);HB[c.id]=H;
});
/* Earth projection: real lon/lat, with oceans squeezed and Eurasia stretched so cuisines get room */

function layoutHubs(){
 hubs.forEach(H=>{const c=H.c,nD=D.dishes.filter(d=>d.cuisine===c.id).length;
  H.sd=GEO.seeds[c.id];[H.ax,H.ay]=H.sd[0];H.IR=nD?40*Math.sqrt(nD+.6)+30:36+(c.size||2)*13;
  H.x=H.ax;H.y=H.ay;H.vx=H.vy=0});
 hubs.forEach(H=>{H.ax=H.x;H.ay=H.y});
}
const DB={};
const dishes=D.dishes.map(d=>{const H=HB[d.cuisine],n=Math.min(3,d.count||1);
 const o={kind:'dish',d,H,n,w:24*FS,x:H.x,y:H.y,vx:0,vy:0,ph:hash(seedOf(d.id),3)*6.28,sc:1,spr:DSPR[d.id]};
 H.dishes.push(o);DB[d.id]=o;return o});
dishes.forEach(o=>(o.d.lineage||[]).forEach(t=>HB[t]&&HB[t].links.push(o)));
hubs.forEach(H=>{H.disc=H.dishes.length>0;H.dishes.sort((a,b)=>b.n-a.n)});
function layoutDishes(){hubs.forEach(H=>{
 const n=H.dishes.length,sp=Math.max(38,Math.min(H.IR*.72/Math.sqrt(n+.6),58));
 H.dishes.forEach((o,i)=>{o.R=sp*Math.sqrt(i+.6)+(n==1?0:6);o.a0=i*2.39996+.6});
})}
hubs.forEach(H=>{H.rt=hslRgb(REG[H.c.region].hue,55,58)});
const discN=hubs.filter(H=>H.disc).length;
$('#sDisc').textContent=discN;$('#sTot').textContent=hubs.length;$('#discBar').style.width=(discN/hubs.length*100)+'%';
$('#sDish').textContent=dishes.length;$('#sStap').textContent=dishes.filter(o=>o.n>=3).length;
$('#sIng').textContent=new Set(dishes.flatMap(o=>o.d.flavors)).size;
const GS=currentState(),LV=GS.level;
hubs.forEach(H=>{H.cs=GS.cuisines[H.id]||{points:0,staples:0,dishes:0,stars:0}});
$('#sStap').textContent=Object.values(GS.dishes).filter(d=>d.staple).length;$('#sRank').textContent=LV.rank;$('#sLvl').textContent=LV.level;
$('#xpBar').style.width=(LV.next?LV.into/LV.next*100:100)+'%';$('#sXp').textContent=LV.next?`${LV.into}/${LV.next}`:'max';

export { AR, GEO, FS, FW, FH, WW, WH, MODE, byReg, hubs, HB, layoutHubs, DB, dishes, layoutDishes, discN };
