// @ts-nocheck
// Ported from the single-file page; types are added module by module (see PLAN.md).
import DATA from '../../data/cuisine_data.json';
import { st } from './state';
import { player } from './player';
import { hash } from './sprite/engine';
import { RM } from './rm';
const D={...DATA,dishes:player().dishes};
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hsl=(h,s,l,a=1)=>`hsla(${h},${s}%,${l}%,${a})`;
function hslRgb(h,s,l){s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return[Math.round(f(0)*255),Math.round(f(8)*255),Math.round(f(4)*255)]}
const REG=Object.fromEntries(D.regions.map(r=>[r.id,r]));
const ING=Object.fromEntries(D.ingredients.map(i=>[i.id,i]));
const CNT={1:'Cooked once',2:'Cooked twice',3:'Staple (3+)'};
const pips=n=>`<span class="pips">${[1,2,3].map(i=>`<i class="${i<=n?'on':''}"></i>`).join('')}</span>`;

/** A cuisine's name for narrow lists: without the note in brackets. */
const shortLand=name=>name.replace(/ \(.*\)$/,'');

export { shortLand, D, $, esc, hsl, hslRgb, hash, RM, REG, ING, CNT, pips };
