// @ts-nocheck
// Ported from the single-file page; types are added module by module (see PLAN.md).
import { st } from './state';
import { D, hash } from './core';
import { ch } from './view';
import { SZ, OUT, G, px, at, cf, el, rc, hx, sh, inE, rng, seedOf, scat, strands, dot, swirl, mound, K, bowl, pot, plate, curryPlate, tray, outline } from './sprite/engine';
import { drawSteps } from './sprite/steps';
import { DA, bottle, wine, tub, jar, pile, sprig, fruit, pods, root, P, IA } from './sprite/hand';
function toCanvas(g,w=SZ,h=SZ){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d'),im=x.createImageData(w,h);g.forEach((v,i)=>{if(!v)return;const[r,gg,b]=hx(v);im.data[i*4]=r;im.data[i*4+1]=gg;im.data[i*4+2]=b;im.data[i*4+3]=255});x.putImageData(im,0,0);return c}
function makeSprite(fn,id){const g=G();try{fn(g,rng(seedOf(id)))}catch(e){console.warn('sprite',id,e);pile(g,rng(1),{c:'#bbbbbb'})}return toCanvas(outline(g))}
const DSPR={},ISPR={},URL_={};
D.dishes.forEach(d=>DSPR[d.id]=d.sprite?.v===1?toCanvas(drawSteps(d.sprite.steps,d.sprite.seed??seedOf(d.id))):makeSprite(DA[d.id]||(g=>plate(g)),d.id));
new Set([...D.ingredients.map(i=>i.id),...Object.keys(IA)]).forEach(id=>ISPR[id]=makeSprite(IA[id]||P.c('#bbbbbb',[]),id));
const urlOf=(c,k)=>URL_[k]??=c.toDataURL();
const dImg=id=>`<img class="spr" alt="" src="${urlOf(DSPR[id],'d'+id)}">`;
const iImg=id=>`<img class="spr" alt="" src="${urlOf(ISPR[id],'i'+id)}">`;

export { SZ, OUT, G, px, at, cf, el, rc, hx, sh, inE, rng, scat, strands, dot, swirl, mound, K, bowl, pot, plate, curryPlate, tray, DA, bottle, wine, tub, jar, pile, sprig, fruit, pods, root, P, IA, outline, toCanvas, seedOf, makeSprite, DSPR, ISPR, URL_, urlOf, dImg, iImg };
