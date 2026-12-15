// @ts-nocheck
// Ported from the single-file page; types are added module by module (see PLAN.md).
import { st } from './state';
import { DB, FH, FS, FW, HB, MODE, discN, dishes, hubs } from './world';
import { INL, OWNI, idmap } from './land';
import { $, CNT, D, ING, REG, esc, hsl, pips } from './core';
import { V, boxOf, ch, clampS, cw, fly, viewFor } from './view';
import { dImg, iImg } from './sprites';
import { nextStar } from './game/rules';
/* Earth mode: put each dish on its own cuisine's land, spread out (farthest-point picks) */
function earthDishSlots(){hubs.forEach((H,hi)=>{H.dishes.forEach(o=>o.off=null);if(MODE!=='earth'||!H.disc)return;
 const r=H.IR*2.4,cand=[];const i0=Math.max(0,Math.floor((H.x-r)/FS)),i1=Math.min(FW,Math.ceil((H.x+r)/FS)),j0=Math.max(0,Math.floor((H.y-r)/FS)),j1=Math.min(FH,Math.ceil((H.y+r)/FS));
 for(let j=j0;j<j1;j+=4)for(let i=i0;i<i1;i+=4){const k=j*FW+i;if(!OWNI[k]||idmap[OWNI[k]-1]!==hi||INL[k]<5)continue;const x=i*FS+FS/2,y=j*FS+FS/2;if(Math.hypot(x-H.x,y-H.y)>r)continue;cand.push([x,y])}
 if(!cand.length)return;let cx=0,cy=0;cand.forEach(([x,y])=>{cx+=x;cy+=y});cx/=cand.length;cy/=cand.length;
 const chosen=[];for(const o of H.dishes){let best=null,bs=-1e9;for(const[x,y]of cand){let md=chosen.length?1e9:200;for(const[a,b]of chosen)md=Math.min(md,Math.hypot(a-x,(b-y)*1.2));const sc=Math.min(md,96)-.12*Math.hypot(x-cx,y-cy);if(sc>bs){bs=sc;best=[x,y]}}chosen.push(best);o.off=[best[0]-H.x,best[1]-H.y-14]}})}
/* layout toggle: stylized islands vs Earth-shaped */

/* legend */
const lg=$('#legend');
lg.innerHTML=`<div class="lgl">`+`<button class="rg" data-r="*"><i style="background:#fff4dc"></i>World</button>`+D.regions.map(r=>{const L=hubs.filter(H=>H.c.region===r.id);return `<button class="rg" data-r="${esc(r.id)}"><i style="background:${hsl(r.hue,50,63)}"></i>${esc(r.name)} <b>${L.filter(H=>H.disc).length}/${L.length}</b></button>`}).join('')+`</div><button class="rg lgt" aria-expanded="false"><span>Regions <b>${discN}/${hubs.length}</b></span><span class="cv">▴</span></button>`;
lg.addEventListener('click',e=>{const t=e.target.closest('.lgt');if(t){const o=lg.classList.toggle('open');t.setAttribute('aria-expanded',o);return}const b=e.target.closest('.rg');if(!b)return;lg.classList.remove('open');lg.querySelector('.lgt').setAttribute('aria-expanded','false');const r=b.dataset.r;fly(viewFor(boxOf(r==='*'?hubs:hubs.filter(H=>H.c.region===r),20)))});

/* card */
const card=$('#card');
function focusRegion(H){const b=H.tb||[H.x-H.IR,H.y-H.IR,H.x+H.IR,H.y+H.IR],w=b[2]-b[0],h=b[3]-b[1],wide=cw>640;
 const aw=wide?cw-400:cw,ah=wide?ch-20:ch*.42,S=clampS(Math.min(aw/(w*1.55),ah/(h*1.55)));
 let cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;if(wide)cx+=200/S;else cy+=ch*.29/S;fly({cx,cy,S})}
function focusOn(o){if(o&&o.kind==='hub'){focusRegion(o);return}const S=clampS(Math.max(V.S*1.15,2.4));let cx=o.x,cy=o.y;if(cw>640)cx+=180/S;else cy+=ch*.25/S;fly({cx,cy,S})}
const chip=f=>{const g=ING[f];return g?`<span class="chip">${iImg(f)}<span><b>${esc(g.name)}</b>${g.native?`<small>${esc(g.native)}</small>`:''}</span></span>`:''};
function dishCard(o){const d=o.d,H=o.H;
 return `<div class="ch" style="--c1:${hsl(H.h,60,93)};--c2:${hsl(H.h,45,32)}"><div class="big">${dImg(d.id)}</div><div class="tt"><h2>${esc(d.name)}</h2>${d.native&&d.native!==d.name?`<div class="nat">${esc(d.native)}</div>`:''}${d.roman?`<div class="rom">${esc(d.roman)}</div>`:''}<div class="en">${esc(d.english)}</div></div><button class="x" aria-label="Close">×</button></div>
 <div class="tags"><button class="tag" data-hub="${esc(H.id)}" style="border-color:${hsl(H.h,45,40)}">${esc(H.c.name)} ${esc(H.c.native)}</button><span class="tag">${pips(o.n)} ${CNT[o.n]}</span></div>
 <h3>Flavor ingredients</h3><div class="chips">${d.flavors.map(chip).join('')}</div>
 <h3>Also in it</h3><p class="also">${esc((d.also||[]).join(', '))}</p>
 ${(d.lineage||[]).length?`<h3>Lineage</h3><p>${esc(d.lineageNote||'')}</p><div class="tags">${d.lineage.map(id=>`<button class="tag" data-hub="${esc(id)}">→ ${esc(HB[id].c.name)}${HB[id].disc?'':' (uncharted)'}</button>`).join('')}</div>`:''}
 ${d.note?`<p class="note">${esc(d.note)}</p>`:''}`}
const row=o=>`<button class="dr" data-dish="${esc(o.d.id)}">${dImg(o.d.id)}<span class="t"><b>${esc(o.d.name)}</b><small>${esc(o.d.native!==o.d.name?o.d.native:o.d.english)}</small></span>${pips(o.n)}</button>`;
function starBlock(H){const cs=H.cs,nx=nextStar(H.c.size,cs);
 const need=nx?[nx.points?`${nx.points} more point${nx.points==1?'':'s'}`:'',nx.staples?`${nx.staples} more staple${nx.staples==1?'':'s'}`:''].filter(Boolean).join(' and '):'';
 return `<div class="stars"><span class="sr" aria-label="${cs.stars} of 5 stars">${'★'.repeat(cs.stars)}<i>${'★'.repeat(5-cs.stars)}</i></span><span class="pt">${cs.points} pts</span></div><p class="nx">${nx?`Star ${nx.star}: ${need}.`:'All five stars.'}</p>`}
function hubCard(H){const c=H.c,st=H.dishes.filter(o=>o.n>=3).length;
 return `<div class="ch" style="--c1:${hsl(H.h,55,H.disc?48:84)};--c2:${hsl(H.h,45,H.disc?26:45)}"><div class="big"><span class="badge" style="${H.disc?'':'color:'+hsl(H.h,30,40)}">${H.disc?H.dishes.length:'?'}</span></div><div class="tt"><h2>${esc(c.name)}</h2>${c.native?`<div class="nat">${esc(c.native)}</div>`:''}<div class="en">${esc(REG[c.region].name)}</div></div><button class="x" aria-label="Close">×</button></div>
 ${H.disc?starBlock(H):''}${H.disc?`<div class="tags"><span class="tag">${H.dishes.length} dish${H.dishes.length>1?'es':''}</span><span class="tag">${st} staple${st==1?'':'s'}</span></div><h3>Dishes</h3><div class="dl">${H.dishes.map(row).join('')}</div>`
 :`<div class="fog">Uncharted. Cook any dish from this cuisine to put it on your map.</div>`}
 ${c.pantryOwned.length?`<h3>Your pantry here</h3><div class="chips">${c.pantryOwned.map(chip).join('')}</div>`:''}
 ${H.links.length?`<h3>Lineage links from your dishes</h3><div class="dl">${H.links.map(row).join('')}</div>`:''}`}
function select(o){st.sel=o;if(!o){card.hidden=true;return}card.innerHTML=o.kind==='dish'?dishCard(o):hubCard(o);card.hidden=false;card.scrollTop=0}
card.addEventListener('click',e=>{
 if(e.target.closest('.x')){select(null);return}
 const h=e.target.closest('[data-hub]');if(h){const H=HB[h.dataset.hub];select(H);focusOn(H);return}
 const d=e.target.closest('[data-dish]');if(d){const o=DB[d.dataset.dish];select(o);focusOn(o)}
});

/* sprite sheet */
const sheet=$('#sheet');
function openSheet(){
 const used=new Set(dishes.flatMap(o=>o.d.flavors));
 sheet.innerHTML=`<header><h2>Sprite sheet</h2><button class="x" aria-label="Close">×</button></header><p>Every dish and ingredient sprite, drawn on a 24 × 24 pixel grid.</p>
 ${hubs.filter(H=>H.disc).map(H=>`<h3>${esc(H.c.name)} ${esc(H.c.native)}</h3><div class="grid">${H.dishes.map(o=>`<figure>${dImg(o.d.id)}<figcaption>${esc(o.d.name)}<small>${esc(o.d.native!==o.d.name?o.d.native:o.d.english)}</small></figcaption></figure>`).join('')}</div>`).join('')}
 <h3>Ingredients</h3><div class="grid">${D.ingredients.filter(i=>used.has(i.id)).map(i=>`<figure>${iImg(i.id)}<figcaption>${esc(i.name)}<small>${esc(i.native)}</small></figcaption></figure>`).join('')}</div>`;
 sheet.hidden=false;sheet.scrollTop=0;
}
$('#artBtn').onclick=()=>{if(!sheet.hidden)sheet.hidden=true;else openSheet()};
sheet.addEventListener('click',e=>{if(e.target.closest('.x'))sheet.hidden=true});
addEventListener('keydown',e=>{if(e.key==='Escape'){if(!sheet.hidden)sheet.hidden=true;else select(null)}});

export { earthDishSlots, lg, card, focusRegion, focusOn, chip, dishCard, row, hubCard, select, sheet, openSheet };
