// @ts-nocheck
// Ported from the single-file page; types are added module by module (see PLAN.md).
import { makePrivate, postedCooks } from './social';
import { st } from './state';
import { DB, FH, FS, FW, HB, MODE, dishes, hubs } from './world';
import { INL, OWNI, idmap } from './land';
import { $, CNT, D, REG, esc } from './core';
import { V, ch, clampS, cw, fly } from './view';
import { DSPR, ISPR, dImg, iImg } from './sprites';
import { nextStar } from './game/rules';
import { flagPole, starSlot } from './flagpole';
import { onFlagLoad } from './flags';
import { imgHtml } from './pix';
import { closeX } from './art';
import { UNLOCKS } from './game/unlocks';
import { bunting, flagBoat } from './unlocks';
import { house } from './houses';
import { WSPR } from './land';
import { iTally } from './kit';
import { buildHud, cookAgain, setLook, setSheetOpener, setVisit, toast } from './hud';
import { ingName, ingNative, ingPic } from './dex';
import { cookHistory, player, reloadKeepingView, removeCook } from './player';
import { photoSlot, wirePhotos } from './photo';
import { dust, mid } from './fx';
import { fillBar, play, pop, stagger } from './motion';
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
 const aw=wide?cw-460:cw,ah=wide?ch-120:ch*.4,S=clampS(Math.min(2.2,aw/(w*1.45),ah/(h*1.45))); // small regions stop at a set zoom
 let cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;if(wide)cx+=220/S;else cy+=ch*.27/S;fly({cx,cy,S})}
function focusOn(o){if(o&&o.kind==='hub'){focusRegion(o);return}const S=clampS(Math.max(V.S,2.4));let cx=o.x,cy=o.y;if(wideLayout())cx+=200/S;else cy+=ch*.25/S;fly({cx,cy,S})}
/* Cards use the dark linen panel of the rooms, with light ink. */
const CLIP='';
function head(title,nat,sub,hue,right=''){return `${CLIP}<div class="ph"><div class="tt"><h2>${esc(title)}</h2>${nat?`<span class="nat">${esc(nat)}</span>`:''}${sub?`<p class="sub">${esc(sub)}</p>`:''}</div>${right}<button class="x" aria-label="Close">${imgHtml(closeX(),'px')}</button></div>`}
/* tally marks for how often a dish was cooked (1 to 3; three is a staple, in red) */
const TALLY=[1,2,3].map(n=>imgHtml(iTally(n),'tally'));
function tally(n){return `<span class="tl3" title="${esc(CNT[Math.min(3,n)]||'')}">${TALLY[Math.min(3,Math.max(1,n))-1]}</span>`}
const row=o=>`<button class="row" data-dish="${esc(o.d.id)}">${dImg(o.d.id)}<span class="nm"><b>${esc(o.d.name)}</b>${o.d.native&&o.d.native!==o.d.name?`<small>${esc(o.d.native)}</small>`:''}</span>${tally(o.n)}</button>`;
const iPic=f=>imgHtml(ingPic(f),'spr');
const ingRow=f=>`<div class="row ing">${iPic(f)}<span class="nm"><b>${esc(ingName(f))}</b>${ingNative(f)?`<small>${esc(ingNative(f))}</small>`:''}</span></div>`;
const ingDot=f=>`<span class="ingd" data-tip="${esc(ingName(f))}">${iPic(f)}</span>`;
const flagOf=H=>imgHtml(flagPole(H.id,H.disc),'flag');
// flag pictures load on first use, so an open card swaps its flag in when the picture arrives
onFlagLoad(()=>{const el=card.querySelector('.ph .flag');if(el&&st.sel?.kind==='hub')el.src=flagPole(st.sel.id,st.sel.disc).toDataURL();
 const ul=card.querySelector('.unl');if(ul&&st.sel?.kind==='hub')ul.outerHTML=unlocksOf(st.sel)});
/* the five stars, each under a picture of what it unlocks; the ones to come are dark shapes */
const unlockPic=(H,id)=>id==='boat'?flagBoat(H.id,WSPR.boat,false,0):id==='bunting'?bunting([H.id],40):id==='flag'?flagPole(H.id,true,0,true):house(H.c.region,id==='market'?2:3).cv;
const unlocksOf=H=>`<div class="unl" role="group" aria-label="${H.cs.stars} of 5 stars">${UNLOCKS.map(u=>{const on=H.cs.stars>=u.star;
 return `<span class="ul${on?'':' off'}" data-tip="${esc(u.all)}" role="img" aria-label="${u.star} star${u.star>1?'s':''}: ${esc(u.all)}${on?'':', not yet'}"><span class="up">${imgHtml(unlockPic(H,u.id))}</span>${imgHtml(starSlot(on),'us')}</span>`}).join('')}</div>`;
function hubCard(H){const c=H.c,cs=H.cs;
 if(!H.disc)return head(c.name,c.native,REG[c.region].name,H.h,flagOf(H))+`<p class="ink">Uncharted.${player().visiting?'':` Cook any ${esc(c.name)} dish to put it on the map.`}</p>`+
  (H.links.length?`<h3>Dishes linked here</h3><div class="rows">${H.links.map(row).join('')}</div>`:'');
 // progress toward the next star: region points on a bar, plus any staples still needed
 const nx=nextStar(c.size,cs),goal=nx?cs.points+nx.points:0;
 return head(c.name,c.native,REG[c.region].name,H.h,flagOf(H))+unlocksOf(H)+(player().signedIn?`<button class="mb sm lshr" data-land="${esc(H.id)}">Share</button>`:'')+
 (player().visiting?'':nx?`<div class="rprog"><span class="bar"><i style="width:${Math.round(goal?cs.points/goal*100:100)}%"></i></span><p>${cs.points} / ${goal} points to ${nx.star} ★${nx.staples?` <span class="soft">and ${nx.staples} more staple${nx.staples==1?'':'s'}</span>`:''}</p></div>`:`<p class="rprog">All 5 ★</p>`)+
 `<div class="rows">${H.dishes.map(row).join('')}</div>`+
 (c.pantryOwned.length&&!player().visiting?`<h3>Pantry</h3><div class="ings">${c.pantryOwned.map(ingDot).join('')}</div>`:'')+
 (H.links.length?`<h3>Linked from other cuisines</h3><div class="rows">${H.links.map(row).join('')}</div>`:'')}
/* under the title: how the name is read, unless the name already says it, and what it means */
const plain=s=>s.normalize('NFD').replace(/[^\p{L}\p{N}]/gu,'').toLowerCase();
const under=d=>[d.roman&&plain(d.roman)!==plain(d.name)?d.roman:'',d.english&&plain(d.english)!==plain(d.name)?d.english:''].filter(Boolean).join(', ');
function dishCard(o){const d=o.d,H=o.H;
 return head(d.name,d.native&&d.native!==d.name?d.native:'',under(d),H.h)+
 `<div class="dh"><span class="big">${dImg(d.id)}</span><div><button class="tag" data-hub="${esc(H.id)}">${esc(H.c.name)} <span class="nat">${esc(H.c.native)}</span></button><p class="cnt">${tally(o.n)} ${esc(CNT[Math.min(3,o.n)]||'')}</p>${player().signedIn&&d.status!=='rejected'?`<button class="mb sm main" data-again="${esc(d.id)}">Cooked it again</button>`:''}</div></div>`+
 `<h3>Flavor ingredients</h3><div class="rows">${d.flavors.map(ingRow).join('')}</div>`+
 ((d.also||[]).length?`<h3>Also in it</h3><p class="ink">${esc(d.also.join(', '))}</p>`:'')+
 ((d.lineage||[]).length?`<h3>Lineage</h3><p class="ink">${esc(d.lineageNote||'')}</p><div class="tags">${d.lineage.map(id=>`<button class="tag" data-hub="${esc(id)}">${esc(HB[id].c.name)}${HB[id].disc?'':' (uncharted)'}</button>`).join('')}</div>`:'')+
 (d.note?`<p class="ink">${esc(d.note)}</p>`:'')+
 (player().signedIn?`<h3>Your cooks</h3>${d.status==='rejected'?'<p class="soft">Not approved: these cooks stay here but never count.</p>':d.status==='pending'?'<p class="soft">Waiting for approval: these cooks count once it is approved.</p>':''}<div class="hist" data-hist="${esc(d.id)}"><p class="soft">Loading...</p></div>`:'')}
const day=s=>s?new Date(s).toLocaleString('en-US',{month:'short',day:'numeric',year:'numeric'}):'Imported';
function fillHistory(id){const el=card.querySelector(`[data-hist="${CSS.escape(id)}"]`);if(!el)return;
 cookHistory(id).then(rows=>{if(!el.isConnected)return;
  el.innerHTML=rows.length?rows.map(c=>`<div class="hrow" data-row="${esc(c.id)}">${photoSlot(c)}<span class="hd">${esc(day(c.cookedAt))}${c.note?`<span class="hnote">${esc(c.note)}</span>`:''}${c.private?'<span class="soft">Private</span>':''}</span>${st.sel?.d?.status==='rejected'?'':`<button class="mb sm hshr" data-share="${esc(c.id)}">Share</button>`}${c.imported?'':`<button class="mb sm hdel" data-del="${esc(c.id)}">Delete</button>`}</div>`).join(''):'<p class="soft">No cooks yet.</p>';void wirePhotos(el,rows,DB[id]?.d.name||'',toast);
  // a cook that followers can see says so, and can be taken back
  if(player().profile?.visibility&&rows.some(r=>!r.imported&&!r.private))postedCooks(id).then(ids=>{for(const cook of ids){const hd=el.querySelector(`[data-row="${CSS.escape(cook)}"] .hd`);if(hd)hd.insertAdjacentHTML('beforeend',`<span class="hpub"><span class="soft">Followers see it</span><button class="lnk" data-hush="${esc(cook)}">Make private</button></span>`)}},()=>{});
  // rows come newest first with undated ones last, so a cook's number counts from the end
  el.querySelectorAll('[data-share]').forEach(b=>b.addEventListener('click',()=>{const i=rows.findIndex(r=>r.id===b.dataset.share),o=DB[id];void import('./sharesheet').then(m=>m.shareCook(o.d,o.spr,rows[i],rows.length-i))}))},
  ()=>{el.innerHTML='<p class="soft">Could not load your cooks.</p>'})}
/* the card's parts arrive in order: picture first, then its rows, then bars fill */
function cardIn(o){const pic=card.querySelector('.big img, .ph .flag');if(pic)pop(pic,80);
 stagger(card.querySelectorAll('.ul, .row, h3, .ings, .rprog'),24,14);fillBar(card.querySelector('.rprog .bar i'),260);
 if(o.kind==='dish'){const t=card.querySelector('.cnt .tl3');if(t)play(t,[{transform:'scale(2.2)',opacity:0},{transform:'scale(1)',opacity:1}],160,{delay:220,easing:'ease-in'})}}
function select(o){st.sel=o;if(!o){card.hidden=true;return}card.innerHTML=o.kind==='dish'?dishCard(o):hubCard(o);card.hidden=false;card.scrollTop=0;cardIn(o);if(o.kind==='dish'&&player().signedIn)fillHistory(o.d.id)}
// one name tag for things in the card that only show an icon
const tip=document.createElement('span');tip.className='ctag';tip.hidden=true;document.getElementById('stage').append(tip);
card.addEventListener('pointerover',e=>{const t=e.target.closest('[data-tip]');if(!t){tip.hidden=true;return}
 tip.textContent=t.dataset.tip;tip.hidden=false;const r=t.getBoundingClientRect(),S=document.getElementById('stage').getBoundingClientRect();
 // kept inside the page: the card sits against its edge, and a long name is wider than its icon
 const half=tip.offsetWidth/2+4;tip.style.left=`${Math.round(Math.max(half,Math.min(S.width-half,r.left-S.left+r.width/2)))}px`;tip.style.top=`${Math.round(r.bottom-S.top+2)}px`});
card.addEventListener('pointerleave',()=>{tip.hidden=true});
card.addEventListener('scroll',()=>{tip.hidden=true});
card.addEventListener('click',e=>{
 if(e.target.closest('.x')){select(null);return}
 const ls=e.target.closest('[data-land]');if(ls){void import('./sharesheet').then(m=>m.shareLand(ls.dataset.land));return}
 const ag=e.target.closest('[data-again]');if(ag){cookAgain(ag.dataset.again);return}
 const hu=e.target.closest('[data-hush]');if(hu){hu.disabled=true;makePrivate(hu.dataset.hush).then(()=>{hu.closest('.hpub').outerHTML='<span class="soft">Private</span>'},()=>{hu.disabled=false;hu.textContent='Try again'});return}
 const del=e.target.closest('[data-del]');if(del){
  // first click asks, second deletes; points follow the log, earned XP stays
  if(!del.classList.contains('sure')){del.classList.add('sure');del.textContent='Delete?';return}
  del.disabled=true;removeCook(del.dataset.del).then(async()=>{const r=del.closest('.hrow'),p=mid(r);dust(p.x,p.y,8);await play(r,[{transform:'none',opacity:1},{transform:'translateX(24px)',opacity:0}],200,{fill:'forwards'});reloadKeepingView(V)},()=>{del.disabled=false;del.textContent='Try again'});return}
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
setLook(at=>fly({cx:at.x,cy:at.y,S:clampS(Math.max(V.S,1.6))}));
setVisit(id=>{const H=HB[id];select(H);focusOn(H)});
buildHud();
void DSPR;void ISPR;

export { earthDishSlots, card, focusRegion, focusOn, dishCard, hubCard, select, sheet, openSheet };
