// The pantry: a room with shelves. Shelves hold each cuisine's typical pantry, or every ingredient
// grouped by type. Ingredients you have cooked with stand as their own sprites; the rest are
// outline jars until first used. Proficiency comes from the rules module (never stored).
import { D, esc } from './core';
import { ISPR as ISPR_ } from './sprites';
import { dishes as dishes_ } from './world';
import { currentState } from './game/fromData';
import { imgHtml } from './pix';
import { iChilies, iGarlic, iJarOutline, iWindow } from './kit';
import { loadDex, type Dex } from './book';

const ISPR = ISPR_ as Record<string, HTMLCanvasElement>;
interface Cooked { d: { id: string; name: string; flavors: string[]; cuisine: string }; n: number }
const cookedList = dishes_ as unknown as Cooked[];
const GS = currentState();
const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;

const TYPE_NAMES: Record<string, string> = {
  spice: 'Spices', sauce: 'Sauces', paste: 'Pastes', fat: 'Fats and oils', stock: 'Stocks', herb: 'Herbs',
  aromatic: 'Aromatics', citrus: 'Citrus and sour', pickle: 'Pickles', sweetener: 'Sweeteners', nut: 'Nuts and seeds',
  cheese: 'Cheeses', dairy: 'Dairy', cured_meat: 'Cured meats', garnish: 'Garnishes', other: 'Other',
};
const LEVELS = ['New', 'Familiar', 'Regular', 'Trusted', 'Well known', 'Signature'];

let dex: Dex | null = null;
let mode: 'cuisine' | 'type' = 'cuisine';
let picked = '';
const used = new Set(cookedList.flatMap(o => o.d.flavors));
const JAR = imgHtml(iJarOutline(), 'spr');

function item(id: string): string {
  const name = dex!.ingredients[id]?.[0] ?? id, on = used.has(id) && ISPR[id];
  return `<button class="jar${on ? ' got' : ''}${picked === id ? ' on' : ''}" data-ing="${esc(id)}" title="${esc(name)}">${on ? imgHtml(ISPR[id], 'spr') : JAR}</button>`;
}

function shelves(): string {
  if (!dex) return '';
  const out: string[] = [];
  if (mode === 'cuisine') {
    const cs = (D.cuisines as { id: string; name: string }[]).filter(c => dex!.cuisines[c.id]);
    const mine = (id: string) => dex!.cuisines[id].pantry.filter(i => used.has(i)).length;
    // your cuisines first (most dishes cooked), then by how much of their pantry you have used
    const cookedIn = (id: string) => cookedList.filter(o => o.d.cuisine === id).length;
    cs.sort((a, b) => cookedIn(b.id) - cookedIn(a.id) || mine(b.id) - mine(a.id));
    for (const c of cs) {
      const list = dex.cuisines[c.id].pantry;
      out.push(`<div class="shelf"><span class="lbl">${esc(c.name)}${mine(c.id) ? ` <b>${mine(c.id)}</b>` : ''}</span><div class="line">${list.map(item).join('')}</div></div>`);
    }
  } else {
    const byType = new Map<string, string[]>();
    for (const [id, [, , type]] of Object.entries(dex.ingredients)) {
      const t = TYPE_NAMES[type] ? type : 'other';
      if (!byType.has(t)) byType.set(t, []);
      byType.get(t)!.push(id);
    }
    for (const t of Object.keys(TYPE_NAMES)) {
      const list = byType.get(t);
      if (!list) continue;
      list.sort((a, b) => Number(used.has(b)) - Number(used.has(a)) || dex!.ingredients[a][0].localeCompare(dex!.ingredients[b][0]));
      const n = list.filter(i => used.has(i)).length;
      out.push(`<div class="shelf"><span class="lbl">${esc(TYPE_NAMES[t])}${n ? ` <b>${n}</b>` : ''}</span><div class="line">${list.map(item).join('')}</div></div>`);
    }
  }
  return out.join('');
}

function info(): string {
  if (!dex || !picked) return `<p class="hint">Pick a jar to read about it.</p>`;
  const [name, native, type] = dex.ingredients[picked] ?? [picked, '', 'other'];
  const mine = cookedList.filter(o => o.d.flavors.includes(picked));
  const cuisines = new Set(mine.map(o => o.d.cuisine));
  const typical = (D.cuisines as { id: string; name: string }[]).filter(c => dex!.cuisines[c.id]?.pantry.includes(picked)).map(c => c.name);
  const st = GS.ingredients[picked];
  const lvl = st ? st.stars : 0;
  const pic = used.has(picked) && ISPR[picked] ? imgHtml(ISPR[picked], 'spr big') : imgHtml(iJarOutline(), 'spr big');
  return `<div class="pic">${pic}</div><h3>${esc(name)}</h3>${native ? `<p class="nat">${esc(native)}</p>` : ''}` +
    `<p class="meta">${esc((TYPE_NAMES[type] ?? 'Other').replace(/s$/, '').replace(/ and .*/, ''))}</p>` +
    (mine.length
      ? `<p class="lvl"><span class="bar">${[0, 1, 2, 3, 4].map(i => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('')}</span> ${esc(LEVELS[lvl])}</p>` +
        `<p class="soft">In ${mine.length} of your dishes, from ${cuisines.size} cuisine${cuisines.size === 1 ? '' : 's'}.</p>` +
        `<h4>Your dishes</h4><p>${mine.map(o => esc(o.d.name)).join(', ')}</p>`
      : `<p class="soft">Not used yet. The jar fills in the first time you cook with it.</p>`) +
    (typical.length ? `<h4>Typical in</h4><p>${typical.map(esc).join(', ')}</p>` : '');
}

function render(): void {
  const p = $('#pantry');
  const keep = p.querySelector('.room')?.scrollTop ?? 0;
  p.innerHTML =
    `<div class="bh"><h2>Pantry</h2><div class="seg"><button class="${mode === 'cuisine' ? 'on' : ''}" data-mode="cuisine">By cuisine</button><button class="${mode === 'type' ? 'on' : ''}" data-mode="type">By type</button></div><button class="x" aria-label="Close">×</button></div>` +
    `<div class="bb"><div class="room"><div class="deco">${imgHtml(iChilies(), 'px c1')}${imgHtml(iGarlic(), 'px g1')}${imgHtml(iWindow(), 'px w1')}${imgHtml(iChilies(), 'px c2')}</div>${shelves()}</div>` +
    `<aside class="info nb">${info()}</aside></div>`;
  const room = p.querySelector('.room');
  if (room) room.scrollTop = keep;
}

export async function openPantry(): Promise<void> {
  const p = $('#pantry');
  if (!p.hidden) { p.hidden = true; return; }
  dex = await loadDex();
  if (!picked) picked = [...used].sort((a, b) => (GS.ingredients[b]?.score ?? 0) - (GS.ingredients[a]?.score ?? 0))[0] ?? '';
  render();
  p.hidden = false;
}

export function initPantry(): void {
  const p = $('#pantry');
  p.addEventListener('click', e => {
    const t = e.target as HTMLElement;
    if (t.closest('.x')) { p.hidden = true; return; }
    const m = t.closest<HTMLElement>('[data-mode]');
    if (m) { mode = m.dataset.mode as 'cuisine' | 'type'; render(); p.querySelector('.room')!.scrollTop = 0; return; }
    const j = t.closest<HTMLElement>('[data-ing]');
    if (j) { picked = j.dataset.ing!; render(); }
  });
}
