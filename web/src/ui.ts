// @ts-nocheck
// Ported from the single-file page; types are added module by module (see PLAN.md).
import { st } from './state';
import { DB, FH, FS, FW, HB, MODE, dishes, hubs } from './world';
import { INL, OWNI, idmap } from './land';
import { $, CNT, D, ING, REG, esc } from './core';
import { V, ch, clampS, cw, fly } from './view';
import { DSPR, ISPR, dImg, iImg } from './sprites';
import { nextStar } from './game/rules';
import { TIER_NAMES, badge, badgeBox, tierOf } from './landmark';
import { buildHud, setSheetOpener } from './hud';
/* Earth mode: put each dish on its own cuisine's land, spread out (farthest-point picks) */
function earthDishSlots(){hubs.forEach((H,hi)=>{H.dishes.forEach(o=>o.off=null);if(MODE!=='earth'||!H.disc)return;
 const r=H.IR*2.4,cand=[];const i0=Math.max(0,Math.floor((H.x-r)/FS)),i1=Math.min(FW,Math.ceil((H.x+r)/FS)),j0=Math.max(0,Math.floor((H.y-r)/FS)),j1=Math.min(FH,Math.ceil((H.y+r)/FS));
 for(let j=j0;j<j1;j+=4)for(let i=i0;i<i1;i+=4){const k=j*FW+i;if(!OWNI[k]||idmap[OWNI[k]-1]!==hi||INL[k]<5)continue;const x=i*FS+FS/2,y=j*FS+FS/2;if(Math.hypot(x-H.x,y-H.y)>r)continue;cand.push([x,y])}
 if(!cand.length)return;let cx=0,cy=0;cand.forEach(([x,y])=>{cx+=x;cy+=y});cx/=cand.length;cy/=cand.length;
 const chosen=[];for(const o of H.dishes){let best=null,bs=-1e9;for(const[x,y]of cand){let md=chosen.length?1e9:200;for(const[a,b]of chosen)md=Math.min(md,Math.hypot(a-x,(b-y)*1.2));const sc=Math.min(md,96)-.12*Math.hypot(x-cx,y-cy);if(sc>bs){bs=sc;best=[x,y]}}chosen.push(best);o.off=[best[0]-H.x,best[1]-H.y-14]}})}

/* the panel: paper with a header band and a brush-stroke title in the cuisine's colour */
const card=$('#card');
const wideLayout=()=>cw>700;
function focusRegion(H){const b=H.tb||[H.x-H.IR,H.y-H.IR,H.x+H.IR,H.y+H.IR],w=b[2]-b[0],h=b[3]-b[1],wide=wideLayout();
 const aw=wide?cw-460:cw,ah=wide?ch-120:ch*.4,S=clampS(Math.min(aw/(w*1.45),ah/(h*1.45)));
 let cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;if(wide)cx+=220/S;else cy+=ch*.27/S;fly({cx,cy,S})}
function focusOn(o){if(o&&o.kind==='hub'){focusRegion(o);return}const S=clampS(Math.max(V.S*1.15,2.4));let cx=o.x,cy=o.y;if(wideLayout())cx+=200/S;else cy+=ch*.25/S;fly({cx,cy,S})}
const TIER=TIER_NAMES;
function head(title,nat,sub,hue){return `<div class="ph" style="--hue:${hue}"><div class="tt"><h2>${esc(title)}</h2>${nat?`<span class="nat">${esc(nat)}</span>`:''}</div><button class="x" aria-label="Close">×</button></div>${sub?`<p class="sub">${esc(sub)}</p>`:''}`}
function starsEl(n){return `<span class="stars" aria-label="${n} of 5 stars">${[0,1,2,3,4].map(i=>`<i class="${i<n?'on':''}">★</i>`).join('')}</span>`}
const tile=o=>`<button class="tile${o.n>=3?' staple':''}" data-dish="${esc(o.d.id)}" title="${esc(o.d.name)}">${dImg(o.d.id)}<b>${o.n}</b></button>`;
const ingTile=f=>{const g=ING[f];return g?`<span class="tile ing" title="${esc(g.name)}${g.native?' '+esc(g.native):''}">${iImg(f)}</span>`:''};
function landmarkEl(H){const t=tierOf(H.disc,H.cs.stars),D=64,B=badgeBox(D),top=H.dishes[0],cv=badge(H.h,t,top?top.spr:null,D,top?top.d.id:'');return {img:`<img class="badge" src="${cv.toDataURL()}" width="${B.w}" height="${B.h}" alt="">`,name:TIER[t],next:t>0&&t<6?TIER[t+1]:null}}
function hubCard(H){const c=H.c,cs=H.cs,lm=landmarkEl(H);
 if(!H.disc)return head(c.name,c.native,REG[c.region].name,H.h)+`<div class="lm">${lm.img}<p>Uncharted. Cook any ${esc(c.name)} dish to raise a marker here.</p></div>`+
  (H.links.length?`<h3>Your dishes linked here</h3><div class="tiles">${H.links.map(tile).join('')}</div>`:'');
 const nx=nextStar(c.size,cs),need=nx?[nx.points?`${nx.points} more point${nx.points==1?'':'s'}`:'',nx.staples?`${nx.staples} more staple${nx.staples==1?'':'s'}`:''].filter(Boolean).join(' and '):'';
 return head(c.name,c.native,REG[c.region].name,H.h)+
 `<div class="lm">${lm.img}<div><div class="st">${starsEl(cs.stars)}<b>${cs.points} pts</b></div><p class="tn">${esc(lm.name)}</p><p class="nx">${nx?`${esc(need)} to reach the ${esc(lm.next.toLowerCase())}.`:'The badge is fully upgraded.'}</p></div></div>`+
 `<h3>Dishes <small>${H.dishes.length} cooked, ${cs.staples} staple${cs.staples==1?'':'s'}</small></h3><div class="tiles">${H.dishes.map(tile).join('')}</div>`+
 (c.pantryOwned.length?`<h3>Your pantry here</h3><div class="tiles small">${c.pantryOwned.map(ingTile).join('')}</div>`:'')+
 (H.links.length?`<h3>Linked from other cuisines</h3><div class="tiles">${H.links.map(tile).join('')}</div>`:'')}
function dishCard(o){const d=o.d,H=o.H;
 return head(d.name,d.native&&d.native!==d.name?d.native:'',d.roman?`${d.roman}, ${d.english}`:d.english,H.h)+
 `<div class="dh"><span class="tile big${o.n>=3?' staple':''}">${dImg(d.id)}</span><div><button class="tag" data-hub="${esc(H.id)}">${esc(H.c.name)} <span class="nat">${esc(H.c.native)}</span></button><p class="cnt">${esc(CNT[o.n])}</p></div></div>`+
 `<h3>Flavor ingredients</h3><div class="tiles small">${d.flavors.map(ingTile).join('')}</div>`+
 ((d.also||[]).length?`<h3>Also in it</h3><p class="also">${esc(d.also.join(', '))}</p>`:'')+
 ((d.lineage||[]).length?`<h3>Lineage</h3><p class="also">${esc(d.lineageNote||'')}</p><div class="tags">${d.lineage.map(id=>`<button class="tag" data-hub="${esc(id)}">${esc(HB[id].c.name)}${HB[id].disc?'':' (uncharted)'}</button>`).join('')}</div>`:'')+
 (d.note?`<p class="also">${esc(d.note)}</p>`:'')}
function select(o){st.sel=o;if(!o){card.hidden=true;return}card.innerHTML=o.kind==='dish'?dishCard(o):hubCard(o);card.hidden=false;card.scrollTop=0}
card.addEventListener('click',e=>{
 if(e.target.closest('.x')){select(null);return}
 const h=e.target.closest('[data-hub]');if(h){const H=HB[h.dataset.hub];select(H);focusOn(H);return}
 const d=e.target.closest('[data-dish]');if(d){const o=DB[d.dataset.dish];select(o);focusOn(o)}
});

/* sprite sheet (the recipe book stands in for it until Phase 5) */
const sheet=$('#sheet');
function openSheet(){
 if(!sheet.hidden){sheet.hidden=true;return}
 const used=new Set(dishes.flatMap(o=>o.d.flavors));
 sheet.innerHTML=head('Recipes','','Every dish and ingredient sprite you have unlocked, drawn on a 24 x 24 pixel grid.',30)+
 hubs.filter(H=>H.disc).map(H=>`<h3>${esc(H.c.name)} <span class="nat">${esc(H.c.native)}</span></h3><div class="grid">${H.dishes.map(o=>`<figure>${dImg(o.d.id)}<figcaption>${esc(o.d.name)}<small>${esc(o.d.native!==o.d.name?o.d.native:o.d.english)}</small></figcaption></figure>`).join('')}</div>`).join('')+
 `<h3>Ingredients</h3><div class="grid">${D.ingredients.filter(i=>used.has(i.id)).map(i=>`<figure>${iImg(i.id)}<figcaption>${esc(i.name)}<small>${esc(i.native)}</small></figcaption></figure>`).join('')}</div>`;
 sheet.hidden=false;sheet.scrollTop=0;
}
sheet.addEventListener('click',e=>{if(e.target.closest('.x'))sheet.hidden=true});
addEventListener('keydown',e=>{if(e.key==='Escape'){if(!sheet.hidden)sheet.hidden=true;else select(null)}});
setSheetOpener(openSheet);
buildHud();
void DSPR;void ISPR;

export { earthDishSlots, card, focusRegion, focusOn, dishCard, hubCard, select, sheet, openSheet };
