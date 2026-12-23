// The pantry: a dark cupboard lit by one lantern. Each cuisine (or ingredient type) has a cubby,
// packed two deep: what you have cooked with stands lit in front, and everything else waits as a
// dark silhouette until its first use. Picking an ingredient pins a small note in the corner. Proficiency comes from the rules module (never stored).
import { D, esc } from './core';
import { DSPR as DSPR_, ISPR as ISPR_ } from './sprites';
import { dishes as dishes_ } from './world';
import { currentState } from './player';
import { imgHtml, up } from './pix';
import { closeX, lantern } from './art';
import { openBookAt } from './book';
import { ingPic, ingShadow, loadDex, type Dex } from './dex';
import { burst, mid } from './fx';
import { fillBar, hop, play, pop, stagger } from './motion';
import { endTurn, turn } from './pages';
import { RM } from './rm';
import { unlocked } from './game/unlocks';
import { jarOf } from './unlocks';
import { onFlagLoad } from './flags';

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
  const name = dex!.ingredients[id]?.[0] ?? id, on = used.has(id);
  const pic = imgHtml(up(on ? ingPic(id) : ingShadow(id)), 'spr up');
  // an unknown ingredient is only a shape on the shelf: no hover, no click
  if (!on) return `<span class="it unk${back ? ' bk' : ''}" aria-hidden="true">${pic}</span>`;
  return `<button class="it got${back ? ' bk' : ''}${picked === id ? ' on' : ''}" data-ing="${esc(id)}" data-name="${esc(name)}" aria-label="${esc(name)}">${pic}</button>`;
}

/** Two rows deep: used ingredients go to the front first, the rest fill in behind. With a cap, only
 *  that many unknown ingredients stand on the shelf. */
function stock(ids: string[], cap = Infinity): string {
  let sorted = [...ids].sort((a, b) => Number(used.has(b)) - Number(used.has(a)) || (GS.ingredients[b]?.score ?? 0) - (GS.ingredients[a]?.score ?? 0));
  const known = sorted.filter(i => used.has(i)).length, hidden = Math.max(0, sorted.length - known - cap);
  if (hidden) sorted = sorted.slice(0, sorted.length - hidden);
  const nf = Math.ceil(sorted.length / 2), front = sorted.slice(0, nf), back = sorted.slice(nf);
  const out: string[] = [];
  for (let i = 0; i < nf; i++) {
    out.push(item(front[i], false));
    if (back[i]) out.push(item(back[i], true));
  }
  return out.join('');
}

/** Three stars: a jar in the cuisine's colours at the head of its shelf. */
const keepsake = (id: string, name: string): string => unlocked('jar', GS.cuisines[id]?.stars ?? 0)
  ? `<button class="it keep" data-jar="${esc(id)}" data-name="${esc(name)} jar" aria-label="${esc(name)} jar">${imgHtml(up(jarOf(id)), 'spr up')}</button>` : '';
// flag pictures load on first use, so a jar takes its colours when they arrive
onFlagLoad(() => document.querySelectorAll<HTMLElement>('#pantry [data-jar]').forEach(b => { b.innerHTML = imgHtml(up(jarOf(b.dataset.jar!)), 'spr up'); }));

function cubby(id: string, label: string, ids: string[]): string {
  return `<div class="cub"><span class="lab">${esc(label)}</span><div class="stock">${keepsake(id, label)}${stock(ids)}</div></div>`;
}

function cubbies(): string {
  if (!dex) return '';
  if (mode === 'cuisine') {
    const cs = (D.cuisines as { id: string; name: string }[]).filter(c => dex!.cuisines[c.id]);
    const mine = (id: string) => dex!.cuisines[id].pantry.filter(i => used.has(i)).length;
    const cookedIn = (id: string) => cookedList.filter(o => o.d.cuisine === id).length;
    cs.sort((a, b) => cookedIn(b.id) - cookedIn(a.id) || mine(b.id) - mine(a.id));
    return cs.map(c => cubby(c.id, c.name, dex!.cuisines[c.id].pantry)).join('');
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
  if (!mine.length) return '';
  const st = GS.ingredients[picked], lvl = st?.level ?? 0;
  // the note's frame shows the level band: wood, copper, silver, gold, then glowing gold from level 10
  const band = lvl >= 10 ? 5 : lvl >= 7 ? 4 : lvl >= 5 ? 3 : lvl >= 3 ? 2 : lvl >= 1 ? 1 : 0;
  const pct = st ? Math.round((st.into / st.next) * 100) : 0;
  return `<aside class="pnote nb band${band}">${x}<div class="pic">${imgHtml(up(ingPic(picked)), 'spr big')}</div><h3>${esc(name)}</h3>` +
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
  if (!p.classList.contains('turning')) stockUp();
}

/** Opens at one ingredient, with its note out. */
export async function openPantryAt(id: string): Promise<void> {
  const p = $('#pantry');
  p.hidden = true;
  await openPantry();
  const jar = p.querySelector<HTMLElement>(`.it.got[data-ing="${CSS.escape(id)}"]`);
  if (!jar) return;
  jar.scrollIntoView({ block: 'center' });
  pinned = id;
  pinnedJar = jar;
  if (behind(jar)) swapTo(jar.closest<HTMLElement>('.stock'), true);
  show(id);
}

/** The jars you know drop onto their shelves, left to right. */
function stockUp(): void {
  const sh = $('#pantry').querySelector<HTMLElement>('.shelves');
  if (!sh || RM) return;
  const R = sh.getBoundingClientRect();
  for (const e of sh.querySelectorAll<HTMLElement>('.it.got, .it.keep')) {
    const r = e.getBoundingClientRect();
    if (r.top > R.bottom) continue;
    void play(e.firstElementChild!, [{ transform: 'translateY(-40px)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.55 }, { transform: 'translateY(-6px)', offset: 0.75 }, { transform: 'none' }], 300, { delay: 60 + (r.left - R.left) * 0.2 + (r.top - R.top) * 0.35, easing: 'ease-in' });
  }
}

/** Cuisine and type are two sides of one cupboard: turn between them. */
async function flipMode(to: 'cuisine' | 'type'): Promise<void> {
  if (to === mode) return;
  endTurn();
  const p = $('#pantry'), old = p.querySelector<HTMLElement>('.room')!;
  mode = to; picked = pinned = '';
  render();
  const now = p.querySelector<HTMLElement>('.room')!;
  p.querySelector('.shelves')!.scrollTop = 0;
  if (RM) return;
  const forward = to === 'type';
  old.classList.add('oldroom');
  now.parentElement!.append(old);
  old.style.zIndex = forward ? '2' : '0';
  await turn(forward ? old : now, forward ? 'forward' : 'back');
  old.remove();
}

let pinned = '';      // clicked: stays until a click elsewhere
/** The jar that was clicked. Soy sauce and the like stand on many cuisine shelves, so an id is not enough. */
let pinnedJar: HTMLElement | null = null;
let swapTimer = 0;

/** A clicked jar jumps and sparks, also when its note is already open. */
function bounce(jar: HTMLElement): void {
  const pic = jar.querySelector('img')!, r = mid(pic);
  void hop(pic, 14);
  burst(r.x, r.y - r.h * 0.3, { n: 5, speed: 120, arc: 1, life: 0.35 });
}

/** Show one ingredient's note and outline it (or clear when id is empty). */
function show(id: string): void {
  const p = $('#pantry');
  if (id === picked && (!id || (p.querySelector('.pnote') && pinnedEl()?.classList.contains('on')))) return;
  const open = id === picked && !!p.querySelector('.pnote');   // the same ingredient on another shelf keeps its note
  picked = id;
  p.querySelectorAll('.it.on').forEach(x => x.classList.remove('on'));
  if (!open) p.querySelector('.pnote')?.remove();
  if (!id) return;
  pinnedEl()?.classList.add('on');
  if (open) return;
  p.querySelector('.room')?.insertAdjacentHTML('beforeend', info());
  const note = p.querySelector('.pnote');
  if (note) {
    void play(note, [{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'translateY(-4px)', opacity: 1, offset: 0.7 }, { transform: 'none' }], 220);
    void pop(note.querySelector('.big')!, 90);
    fillBar(note.querySelector<HTMLElement>('.lvl .bar i'), 160);
    stagger(note.querySelectorAll('.dsh'), 40);
  }
}

/** Bring a shelf's back row forward (or put every shelf back with null). */
function swapTo(st: HTMLElement | null, on: boolean): void {
  $('#pantry').querySelectorAll<HTMLElement>('.stock.swap').forEach(x => { if (x !== st) x.classList.remove('swap'); });
  st?.classList.toggle('swap', on);
}

/** Whether an item currently stands in the back row of its shelf. */
const behind = (el: HTMLElement) => el.classList.contains('bk') !== !!el.closest('.stock.swap');

/** Where the pinned ingredient stands (its shelf keeps the swap that showed it). */
const pinnedEl = () => pinned && pinnedJar?.isConnected ? pinnedJar : null;

/** Back to the pinned state, or to nothing. */
function settle(): void {
  clearTimeout(swapTimer);
  show(pinned);
  const el = pinnedEl();
  if (!el) { swapTo(null, false); return; }
  const st = el.closest<HTMLElement>('.stock')!;
  swapTo(st, st.classList.contains('swap'));
}

function clear(): void { pinned = ''; pinnedJar = null; settle(); swapTo(null, false); }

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
    if (m) { void flipMode(m.dataset.mode as 'cuisine' | 'type'); return; }
    const k = t.closest<HTMLElement>('.it.keep');
    if (k) { clear(); bounce(k); return; }
    const j = t.closest<HTMLElement>('.it.got');
    if (j) {
      pinned = j.dataset.ing!;
      pinnedJar = j;
      clearTimeout(swapTimer);
      if (behind(j)) { const st = j.closest<HTMLElement>('.stock')!; swapTo(st, !st.classList.contains('swap')); }
      show(pinned);
      bounce(j);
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
    const it = (e.target as HTMLElement).closest<HTMLElement>('.it.got, .it.keep');
    if (!it) return;
    clearTimeout(swapTimer);
    placeTag(it);   // hover names it; only a click opens the note
    if (it.classList.contains('keep')) return;
    const st = it.closest<HTMLElement>('.stock')!;
    // after a swap the shelf holds still until the pointer leaves it
    if (behind(it) && !st.dataset.held) swapTimer = window.setTimeout(() => {
      swapTo(st, !st.classList.contains('swap'));
      st.dataset.held = '1';
      setTimeout(() => { if (tag()?.textContent === it.dataset.name && !tag()!.hidden) placeTag(it); }, 300);
    }, 280);
  });
  p.addEventListener('pointerout', e => {
    const from = (e.target as HTMLElement).closest<HTMLElement>('.it.got, .it.keep, .pnote .dsh');
    if (!from) return;
    const to = (e.relatedTarget as HTMLElement | null)?.closest?.('.it.got, .it.keep, .pnote .dsh');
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
