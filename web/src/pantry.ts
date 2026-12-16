// The pantry: a dark cupboard lit by one lantern. Each cuisine (or ingredient type) has a cubby,
// packed two deep: what you have cooked with stands lit in front, and everything else waits as a
// dark silhouette until its first use. Proficiency comes from the rules module (never stored).
import { D, esc } from './core';
import { DSPR as DSPR_, ISPR as ISPR_ } from './sprites';
import { dishes as dishes_ } from './world';
import { currentState } from './game/fromData';
import { imgHtml } from './pix';
import { closeX, lantern, silhouette } from './art';
import { loadDex, type Dex } from './book';

const ISPR = ISPR_ as Record<string, HTMLCanvasElement>;
const DSPR = DSPR_ as Record<string, HTMLCanvasElement>;
interface Cooked { d: { id: string; name: string; flavors: string[]; cuisine: string }; n: number }
const cookedList = dishes_ as unknown as Cooked[];
const GS = currentState();
const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;

const TYPE_NAMES: Record<string, string> = {
  spice: 'Spices', sauce: 'Sauces', paste: 'Pastes', fat: 'Oils', stock: 'Stocks', herb: 'Herbs',
  aromatic: 'Aromatics', citrus: 'Sour', pickle: 'Pickles', sweetener: 'Sweet', nut: 'Nuts',
  cheese: 'Cheese', dairy: 'Dairy', cured_meat: 'Cured', garnish: 'Garnish', other: 'Other',
};
const LEVELS = ['New', 'Familiar', 'Regular', 'Trusted', 'Well known', 'Signature'];

let dex: Dex | null = null;
let mode: 'cuisine' | 'type' = 'cuisine';
let picked = '';
const used = new Set(cookedList.flatMap(o => o.d.flavors));
const typeOf = (id: string) => {
  const t = dex!.ingredients[id]?.[2]?.replace(' ', '_') ?? 'other';
  return TYPE_NAMES[t] ? t : 'other';
};

function item(id: string, back: boolean): string {
  const name = dex!.ingredients[id]?.[0] ?? id, on = used.has(id) && ISPR[id];
  const pic = on ? imgHtml(ISPR[id], 'spr') : imgHtml(silhouette(typeOf(id)), 'spr');
  return `<button class="it${on ? ' got' : ''}${back ? ' bk' : ''}${picked === id ? ' on' : ''}" data-ing="${esc(id)}" data-name="${esc(on ? name : '?')}" aria-label="${esc(on ? name : 'Unknown ingredient')}">${pic}</button>`;
}

/** Two rows deep: used ingredients go to the front first, the rest fill in behind. */
function stock(ids: string[]): string {
  const sorted = [...ids].sort((a, b) => Number(used.has(b)) - Number(used.has(a)) || (GS.ingredients[b]?.score ?? 0) - (GS.ingredients[a]?.score ?? 0));
  const nf = Math.ceil(sorted.length / 2), front = sorted.slice(0, nf), back = sorted.slice(nf);
  const out: string[] = [];
  for (let i = 0; i < nf; i++) {
    out.push(item(front[i], false));
    if (back[i]) out.push(item(back[i], true));
  }
  return out.join('');
}

function cubby(label: string, ids: string[]): string {
  return `<div class="cub"><span class="lab">${esc(label)}</span><div class="stock">${stock(ids)}</div></div>`;
}

function cubbies(): string {
  if (!dex) return '';
  if (mode === 'cuisine') {
    const cs = (D.cuisines as { id: string; name: string }[]).filter(c => dex!.cuisines[c.id]);
    const mine = (id: string) => dex!.cuisines[id].pantry.filter(i => used.has(i)).length;
    const cookedIn = (id: string) => cookedList.filter(o => o.d.cuisine === id).length;
    cs.sort((a, b) => cookedIn(b.id) - cookedIn(a.id) || mine(b.id) - mine(a.id));
    return cs.map(c => cubby(c.name, dex!.cuisines[c.id].pantry)).join('');
  }
  const byType = new Map<string, string[]>();
  for (const id of Object.keys(dex.ingredients)) {
    const t = typeOf(id);
    if (!byType.has(t)) byType.set(t, []);
    byType.get(t)!.push(id);
  }
  return Object.keys(TYPE_NAMES).filter(t => byType.has(t)).map(t => cubby(TYPE_NAMES[t], byType.get(t)!)).join('');
}

function info(): string {
  if (!dex || !picked) return '';
  const [name, native, type] = dex.ingredients[picked] ?? [picked, '', 'other'];
  const mine = cookedList.filter(o => o.d.flavors.includes(picked));
  if (!mine.length || !ISPR[picked])
    return `<div class="pic"><span class="dark big">${imgHtml(silhouette(type), 'spr')}</span></div><h3 class="soft">Not found yet</h3>`;
  const lvl = GS.ingredients[picked]?.stars ?? 0;
  return `<div class="pic">${imgHtml(ISPR[picked], 'spr big')}</div><h3>${esc(name)}</h3>` +
    (native && native !== name ? `<p class="nat">${esc(native)}</p>` : '') +
    `<p class="lvl"><span class="bar">${[0, 1, 2, 3, 4].map(i => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</span>${esc(LEVELS[lvl])}</p>` +
    `<div class="ings">${mine.map(o => imgHtml(DSPR[o.d.id], 'spr').replace('alt=""', `alt="${esc(o.d.name)}" title="${esc(o.d.name)}"`)).join('')}</div>`;
}

function render(): void {
  const p = $('#pantry');
  const keep = p.querySelector('.shelves')?.scrollTop ?? 0;
  p.innerHTML =
    `<div class="bh"><h2>Pantry</h2><div class="seg"><button class="${mode === 'cuisine' ? 'on' : ''}" data-mode="cuisine">Cuisine</button><button class="${mode === 'type' ? 'on' : ''}" data-mode="type">Type</button></div><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>` +
    `<div class="bb"><div class="room"><div class="shelves">${cubbies()}</div><div class="glow"></div>${imgHtml(lantern(), 'px lamp')}<span class="ptag" hidden></span></div>` +
    `<aside class="info nb">${info()}</aside></div>`;
  const sh = p.querySelector('.shelves');
  if (sh) sh.scrollTop = keep;
}

export async function openPantry(): Promise<void> {
  const p = $('#pantry');
  if (!p.hidden) { p.hidden = true; return; }
  dex = await loadDex();
  if (!picked) picked = [...used].filter(i => ISPR[i]).sort((a, b) => (GS.ingredients[b]?.score ?? 0) - (GS.ingredients[a]?.score ?? 0))[0] ?? '';
  render();
  p.hidden = false;
}

export function initPantry(): void {
  const p = $('#pantry');
  p.addEventListener('click', e => {
    const t = e.target as HTMLElement;
    if (t.closest('.x')) { p.hidden = true; return; }
    const m = t.closest<HTMLElement>('[data-mode]');
    if (m) { mode = m.dataset.mode as 'cuisine' | 'type'; render(); p.querySelector('.shelves')!.scrollTop = 0; return; }
    const j = t.closest<HTMLElement>('[data-ing]');
    if (j) { picked = j.dataset.ing!; render(); }
  });
  // one name tag for the room, placed over the hovered item (above the lantern light)
  p.addEventListener('pointerover', e => {
    const tg = p.querySelector<HTMLElement>('.ptag'), room = p.querySelector<HTMLElement>('.room');
    const it = (e.target as HTMLElement).closest<HTMLElement>('.it');
    if (!tg || !room) return;
    if (!it || it.dataset.name === '?') { tg.hidden = true; return; }
    const r = it.getBoundingClientRect(), R = room.getBoundingClientRect();
    tg.textContent = it.dataset.name!;
    tg.hidden = false;
    const half = tg.offsetWidth / 2, cx = r.left - R.left + r.width / 2;
    tg.style.left = `${Math.round(Math.max(half + 4, Math.min(R.width - half - 4, cx)))}px`;
    tg.style.top = `${Math.round(r.bottom - R.top + 4)}px`;
  });
  p.addEventListener('pointerleave', () => { const tg = p.querySelector<HTMLElement>('.ptag'); if (tg) tg.hidden = true; });
}
