// The pantry: a dark cupboard lit by one lantern. Each cuisine (or ingredient type) has a cubby,
// packed two deep: what you have cooked with stands lit in front, and everything else waits as a
// dark silhouette until its first use. Picking an ingredient pins a small note in the corner. Proficiency comes from the rules module (never stored).
import { D, esc } from './core';
import { DSPR as DSPR_, ISPR as ISPR_ } from './sprites';
import { dishes as dishes_ } from './world';
import { currentState } from './game/fromData';
import { imgHtml, up } from './pix';
import { closeX, lantern, silhouette } from './art';
import { loadDex, openBookAt, type Dex } from './book';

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
  const pic = imgHtml(up(on ? ISPR[id] : silhouette(typeOf(id), id)), 'spr up');
  // an unknown ingredient is only a shape on the shelf: no hover, no click
  if (!on) return `<span class="it unk${back ? ' bk' : ''}" aria-hidden="true">${pic}</span>`;
  return `<button class="it got${back ? ' bk' : ''}${picked === id ? ' on' : ''}" data-ing="${esc(id)}" data-name="${esc(name)}" aria-label="${esc(name)}">${pic}</button>`;
}

/** Two rows deep: used ingredients go to the front first, the rest fill in behind. With a cap, only
 *  that many unknown ingredients stand on the shelf. */
function stock(ids: string[], cap = Infinity): string {
  let sorted = [...ids].sort((a, b) => Number(used.has(b)) - Number(used.has(a)) || (GS.ingredients[b]?.score ?? 0) - (GS.ingredients[a]?.score ?? 0));
  const known = sorted.filter(i => used.has(i) && ISPR[i]).length, hidden = Math.max(0, sorted.length - known - cap);
  if (hidden) sorted = sorted.slice(0, sorted.length - hidden);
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
  // one continuous cupboard, no labels: each type starts on a fresh shelf
  // each type is its own shelf, so only the shelf you point at swaps its rows
  const groups = Object.keys(TYPE_NAMES).filter(t => byType.has(t)).map(t => `<div class="stock">${stock(byType.get(t)!, 8)}</div>`);
  return `<div class="cub whole">${groups.join('')}</div>`;
}

function info(): string {
  if (!dex || !picked) return '';
  const x = `<button class="x" aria-label="Close">×</button>`;
  const [name, native] = dex.ingredients[picked] ?? [picked, ''];
  const mine = cookedList.filter(o => o.d.flavors.includes(picked));
  if (!mine.length || !ISPR[picked])
    return '';
  const st = GS.ingredients[picked], lvl = st?.level ?? 0;
  // the note's frame shows the level band: wood, copper, silver, gold, then glowing gold from level 10
  const band = lvl >= 10 ? 5 : lvl >= 7 ? 4 : lvl >= 5 ? 3 : lvl >= 3 ? 2 : lvl >= 1 ? 1 : 0;
  const pct = st ? Math.round((st.into / st.next) * 100) : 0;
  return `<aside class="pnote nb band${band}">${x}<div class="pic">${imgHtml(up(ISPR[picked]), 'spr big')}</div><h3>${esc(name)}</h3>` +
    (native && native !== name ? `<p class="nat">${esc(native)}</p>` : '') +
    `<p class="lvl"><b>Lv ${lvl}</b><span class="bar"><i style="width:${pct}%"></i></span></p>` +
    (st ? `<p class="lxp">${st.into} / ${st.next} XP to Lv ${lvl + 1}</p>` : '') +
    `<div class="ings">${mine.map(o => `<button class="dsh" data-dish="${esc(o.d.id)}" data-name="${esc(o.d.name)}" aria-label="${esc(o.d.name)}">${imgHtml(DSPR[o.d.id], 'spr')}</button>`).join('')}</div></aside>`;
}

function render(): void {
  const p = $('#pantry');
  const keep = p.querySelector('.shelves')?.scrollTop ?? 0;
  p.innerHTML =
    `<div class="bh"><h2>Pantry</h2><div class="seg"><button class="${mode === 'cuisine' ? 'on' : ''}" data-mode="cuisine">Cuisine</button><button class="${mode === 'type' ? 'on' : ''}" data-mode="type">Type</button></div><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>` +
    `<div class="bb"><div class="room"><div class="shelves">${cubbies()}</div><div class="glow"></div>${imgHtml(lantern(), 'px lamp')}<span class="ptag" hidden></span>${info()}</div></div>`;
  const sh = p.querySelector('.shelves');
  if (sh) sh.scrollTop = keep;
}

export async function openPantry(): Promise<void> {
  const p = $('#pantry');
  if (!p.hidden) { p.hidden = true; return; }
  dex = await loadDex();
  render();
  p.hidden = false;
}

let pinned = '';      // clicked: stays until a click elsewhere
let swapTimer = 0;

/** Show one ingredient's note and outline it (or clear when id is empty). */
function show(id: string): void {
  const p = $('#pantry');
  if (id === picked && (!id || p.querySelector('.pnote'))) return;
  picked = id;
  p.querySelectorAll('.it.on').forEach(x => x.classList.remove('on'));
  p.querySelector('.pnote')?.remove();
  if (!id) return;
  p.querySelector(`.it[data-ing="${CSS.escape(id)}"]`)?.classList.add('on');
  p.querySelector('.room')?.insertAdjacentHTML('beforeend', info());
}

/** Bring a shelf's back row forward (or put every shelf back with null). */
function swapTo(st: HTMLElement | null, on: boolean): void {
  $('#pantry').querySelectorAll<HTMLElement>('.stock.swap').forEach(x => { if (x !== st) x.classList.remove('swap'); });
  st?.classList.toggle('swap', on);
}

/** Whether an item currently stands in the back row of its shelf. */
const behind = (el: HTMLElement) => el.classList.contains('bk') !== !!el.closest('.stock.swap');

/** Where the pinned ingredient stands (its shelf keeps the swap that showed it). */
const pinnedEl = () => pinned ? $('#pantry').querySelector<HTMLElement>(`.it[data-ing="${CSS.escape(pinned)}"]`) : null;

/** Back to the pinned state, or to nothing. */
function settle(): void {
  clearTimeout(swapTimer);
  show(pinned);
  const el = pinnedEl();
  if (!el) { swapTo(null, false); return; }
  const st = el.closest<HTMLElement>('.stock')!;
  swapTo(st, st.classList.contains('swap'));
}

function clear(): void { pinned = ''; settle(); swapTo(null, false); }

export function initPantry(): void {
  const p = $('#pantry');
  p.addEventListener('click', e => {
    const t = e.target as HTMLElement;
    if (t.closest('.pnote .x')) { clear(); return; }
    const dsh = t.closest<HTMLElement>('.pnote .dsh');
    // stop here so the book's own click-outside handler does not close the note it opens
    if (dsh) { e.stopPropagation(); p.hidden = true; clear(); void openBookAt(dsh.dataset.dish!); return; }
    if (t.closest('.x')) { p.hidden = true; clear(); return; }
    const m = t.closest<HTMLElement>('[data-mode]');
    if (m) { mode = m.dataset.mode as 'cuisine' | 'type'; picked = pinned = ''; render(); p.querySelector('.shelves')!.scrollTop = 0; return; }
    const j = t.closest<HTMLElement>('.it.got');
    if (j) {
      pinned = j.dataset.ing!;
      clearTimeout(swapTimer);
      if (behind(j)) { const st = j.closest<HTMLElement>('.stock')!; swapTo(st, !st.classList.contains('swap')); }
      show(pinned);
      return;
    }
    if (!t.closest('.pnote')) clear();
  });
  // a click anywhere outside the pantry clears it too
  document.addEventListener('click', e => { if (!p.hidden && pinned && !p.contains(e.target as Node)) clear(); });

  // hovering shows the name tag only; leaving puts the shelf back. A back-row item brings its row forward only after
  // the pointer rests on it, so the rows moving under the pointer can't make them flip back and forth.
  const tag = () => p.querySelector<HTMLElement>('.ptag');
  const placeTag = (it: HTMLElement) => {
    const tg = tag(), room = p.querySelector<HTMLElement>('.room');
    if (!tg || !room) return;
    const r = it.getBoundingClientRect(), R = room.getBoundingClientRect();
    tg.textContent = it.dataset.name!;
    tg.hidden = false;
    const half = tg.offsetWidth / 2, cx = r.left - R.left + r.width / 2;
    tg.style.left = `${Math.round(Math.max(half + 4, Math.min(R.width - half - 4, cx)))}px`;
    tg.style.top = `${Math.round(r.bottom - R.top + 4)}px`;
  };
  p.addEventListener('pointerover', e => {
    const dsh = (e.target as HTMLElement).closest<HTMLElement>('.pnote .dsh');
    if (dsh) { placeTag(dsh); return; }
    const it = (e.target as HTMLElement).closest<HTMLElement>('.it.got');
    if (!it) return;
    clearTimeout(swapTimer);
    placeTag(it);   // hover names it; only a click opens the note
    const st = it.closest<HTMLElement>('.stock')!;
    // after a swap the shelf holds still until the pointer leaves it
    if (behind(it) && !st.dataset.held) swapTimer = window.setTimeout(() => {
      swapTo(st, !st.classList.contains('swap'));
      st.dataset.held = '1';
      setTimeout(() => { if (tag()?.textContent === it.dataset.name && !tag()!.hidden) placeTag(it); }, 300);
    }, 280);
  });
  p.addEventListener('pointerout', e => {
    const from = (e.target as HTMLElement).closest<HTMLElement>('.it.got, .pnote .dsh');
    if (!from) return;
    const to = (e.relatedTarget as HTMLElement | null)?.closest?.('.it.got, .pnote .dsh');
    if (to) return;
    const tg = tag(); if (tg) tg.hidden = true;
    clearTimeout(swapTimer);
  });
  // a shelf goes back to normal once the pointer leaves it (unless it holds the pinned item)
  p.addEventListener('pointerout', e => {
    const st = (e.target as HTMLElement).closest<HTMLElement>('.stock');
    if (!st || st.contains(e.relatedTarget as Node)) return;
    delete st.dataset.held;
    if (st.classList.contains('swap') && pinnedEl()?.closest('.stock') !== st) st.classList.remove('swap');
  });
  p.addEventListener('pointerleave', () => { const tg = tag(); if (tg) tg.hidden = true; p.querySelectorAll<HTMLElement>('.stock[data-held]').forEach(x => delete x.dataset.held); settle(); });
}
