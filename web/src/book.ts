// The dish book: every signature dish of every cuisine as a numbered entry, like a field guide.
// Cooked dishes show their sprite; dishes not cooked yet stay dark and locked (their sprite is drawn
// only when first cooked). Rarity shows as the rim of the entry: plain, silver-blue, or gold, with gems.
// No completion percentage: stars already measure progress. All counts come from the rules module.
import { D, ING, esc } from './core';
const ingName = (f: string): string => (ING as Record<string, { name: string }>)[f]?.name ?? f;
import { DSPR as DSPR_, ISPR as ISPR_ } from './sprites';
import { dishes as dishes_ } from './world';
import { currentState, playerDishes, type CatalogRow } from './player';
import { imgHtml, up } from './pix';
import { iLock, iTally } from './kit';
import { closeX } from './art';

const DSPR = DSPR_ as Record<string, HTMLCanvasElement>;
const ISPR = ISPR_ as Record<string, HTMLCanvasElement>;
interface Cooked { d: { id: string; name: string; native: string; english?: string; roman?: string; flavors: string[]; cuisine: string }; n: number }
const cookedList = dishes_ as unknown as Cooked[];
const GS = currentState();

export interface Dex {
  cuisines: Record<string, { dishes: [string, string, string, string, string, string, string[]?][]; matches: Record<string, string>; pantry: string[] }>;
  ingredients: Record<string, [string, string, string]>;
}
let dexP: Promise<Dex> | null = null;
/** The signature lists, loaded on first use (about 250 KB). */
export function loadDex(): Promise<Dex> {
  if (!dexP) dexP = import('./generated/dex.json').then(m => m.default as unknown as Dex);
  return dexP;
}

interface Entry {
  no: number; id: string; name: string; native: string; roman: string; rarity: string; category: string;
  cooked: Cooked | null; offList: boolean;
}
interface CuisineInfo { id: string; name: string; native: string; region: string }

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
const pad = (n: number) => String(n).padStart(4, '0');
const TALLY = [1, 2, 3].map(n => imgHtml(iTally(n)));
const RARITY: Record<string, string> = { common: 'Common', rare: 'Rare', legendary: 'Legendary' };

function entriesFor(dex: Dex, added: CatalogRow[] = []): Map<string, Entry[]> {
  const out = new Map<string, Entry[]>();
  let no = 0;
  const byId = new Map(cookedList.map(o => [o.d.id, o]));
  for (const c of D.cuisines as CuisineInfo[]) {
    const s = dex.cuisines[c.id];
    if (!s) continue;
    const back = new Map(Object.entries(s.matches).map(([cookedId, sigId]) => [sigId, cookedId]));
    const list: Entry[] = s.dishes.map(([id, name, native, roman, rarity, category]) => {
      const cid = back.get(id);
      return { no: ++no, id, name, native, roman, rarity, category, cooked: (cid && byId.get(cid)) || null, offList: false };
    });
    // dishes you cooked that are not on the list get entries too, after the list
    for (const o of cookedList)
      if (o.d.cuisine === c.id && !s.matches[o.d.id])
        list.push({ no: ++no, id: o.d.id, name: o.d.name, native: o.d.native, roman: o.d.roman ?? '', rarity: 'common', category: '', cooked: o, offList: true });
    // dishes other chefs added and Jonny approved, still to be cooked here
    for (const d of added)
      if (d.cuisine === c.id && d.status === 'live' && !byId.has(d.id))
        list.push({ no: ++no, id: d.id, name: d.name, native: d.native ?? '', roman: d.roman ?? '', rarity: 'common', category: d.category ?? '', cooked: null, offList: true });
    out.set(c.id, list);
  }
  return out;
}

let entries: Map<string, Entry[]> | null = null;
let current = '';
let picked: Entry | null = null;
const byNo = new Map<number, Entry>();

function entryHtml(e: Entry): string {
  const rim = RARITY[e.rarity] ? e.rarity : 'common';
  // undiscovered entries stay dark and locked: number only, no name, rarity or picture, not clickable.
  // Cooked ones show the dish and one pip per cook, up to the staple.
  if (!e.cooked) return `<span class="ent locked" aria-label="Undiscovered"><span class="no">${e.no}</span><i class="lk"></i></span>`;
  const n = Math.min(3, e.cooked.n);
  return `<button class="ent r-${rim} got" data-no="${e.no}" aria-label="${esc(e.name)}">` +
    `<span class="no">${e.no}</span>${imgHtml(up(DSPR[e.cooked.d.id]), 'spr up')}<span class="pips${n === 3 ? ' full' : ''}">${'<i></i>'.repeat(n)}</span></button>`;
}

/** The preview note for a cooked dish. */
function infoHtml(e: Entry): string {
  const o = e.cooked!;
  const n = Math.min(3, o.n);
  const ings = o.d.flavors.filter(f => ISPR[f]);
  return `<aside class="bnote nb"><div class="pic">${imgHtml(up(DSPR[o.d.id]), 'spr big')}</div>` +
    `<p class="no">No.${pad(e.no)}${e.rarity !== 'common' && RARITY[e.rarity] ? ` <span class="rar ${esc(e.rarity)}">${esc(RARITY[e.rarity])}</span>` : ''}</p>` +
    `<h3>${esc(e.name)}</h3>` + (e.native && e.native !== e.name ? `<p class="nat">${esc(e.native)}</p>` : '') +
    `<p class="cnt">${TALLY[n - 1]}</p>` +
    (ings.length ? `<div class="ings">${ings.map(f => `<span class="tg" data-tag="${esc(ingName(f))}">${imgHtml(ISPR[f], 'spr')}</span>`).join('')}</div>` : '') + `</aside>`;
}

/** Every cuisine's entries in one scroll, each under its own heading, in the side list's order. */
function render(): void {
  if (!entries) return;
  const book = $('#book');
  const regions = D.regions as { id: string; name: string }[];
  const cs = (D.cuisines as CuisineInfo[]).filter(c => entries!.has(c.id));
  const ordered = regions.flatMap(r => cs.filter(x => x.region === r.id));
  const side = regions.map(r => {
    const mine = cs.filter(x => x.region === r.id);
    if (!mine.length) return '';
    return `<h4>${esc(r.name)}</h4>` + mine.map(x => {
      const got = entries!.get(x.id)!.filter(e => e.cooked).length;
      return `<button class="cu${got ? '' : ' dim'}" data-cu="${esc(x.id)}"><span>${esc(x.name)}</span>${got ? `<b>${got}</b>` : ''}</button>`;
    }).join('');
  }).join('');
  const sections = ordered.map(c => {
    const list = entries!.get(c.id)!, got = list.filter(e => e.cooked).length;
    return `<div class="dexh" data-sec="${esc(c.id)}"><h3>${esc(c.name)}</h3><span class="soft">${got} / ${list.length}</span></div>` + list.map(entryHtml).join('');
  }).join('');
  book.innerHTML =
    `<div class="bh"><h2>Dish book</h2><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>` +
    `<div class="bb"><nav class="cus">${side}</nav><section class="dex"><div class="ents">${sections}</div></section><span class="btag" hidden></span></div>`;
}

/** Mark the cuisine whose section is at the top of the scroll. */
function spy(): void {
  const book = $('#book'), ents = book.querySelector<HTMLElement>('.ents');
  if (!ents) return;
  const top = ents.getBoundingClientRect().top + 8;
  let id = '';
  for (const h of ents.querySelectorAll<HTMLElement>('.dexh')) { if (h.getBoundingClientRect().top <= top) id = h.dataset.sec!; else break; }
  if (!id) id = ents.querySelector<HTMLElement>('.dexh')?.dataset.sec ?? '';
  if (id === current && book.querySelector('.cu.on')) return;
  current = id;
  book.querySelectorAll('.cu.on').forEach(b => b.classList.remove('on'));
  const b = book.querySelector<HTMLElement>(`.cu[data-cu="${id}"]`);
  if (b) { b.classList.add('on'); const nav = book.querySelector<HTMLElement>('.cus')!; if (b.offsetTop < nav.scrollTop || b.offsetTop > nav.scrollTop + nav.clientHeight - 28) nav.scrollTop = b.offsetTop - 60; }
}

function jumpTo(id: string): void {
  const book = $('#book'), ents = book.querySelector<HTMLElement>('.ents'), h = book.querySelector<HTMLElement>(`.dexh[data-sec="${id}"]`);
  if (ents && h) ents.scrollTop = h.offsetTop - ents.offsetTop;
  spy();
}

let pinned: Entry | null = null;   // clicked: stays until a click elsewhere

function pick(e: Entry | null): void {
  if (e === picked && (!e || $('#book').querySelector('.bnote'))) return;
  picked = e;
  const book = $('#book');
  book.querySelectorAll('.ent.on').forEach(x => x.classList.remove('on'));
  book.querySelector('.bnote')?.remove();
  if (!e) return;
  book.querySelector(`.ent[data-no="${e.no}"]`)?.classList.add('on');
  book.querySelector('.bb')!.insertAdjacentHTML('beforeend', infoHtml(e));
}

/** Open the book on one cooked dish, with its note open. */
export async function openBookAt(dishId: string): Promise<void> {
  const book = $('#book');
  book.hidden = true;
  await openBook();
  const e = [...byNo.values()].find(x => x.cooked?.d.id === dishId);
  if (!e) return;
  const el = book.querySelector<HTMLElement>(`.ent[data-no="${e.no}"]`), ents = book.querySelector<HTMLElement>('.ents');
  if (el && ents) ents.scrollTop = el.offsetTop - ents.offsetTop - 60;
  pinned = e;
  pick(e);
}

export async function openBook(cuisine?: string): Promise<void> {
  const book = $('#book');
  if (!book.hidden && !cuisine) { book.hidden = true; return; }
  const dex = await loadDex();
  if (!entries) {
    entries = entriesFor(dex, await playerDishes().catch(() => []));
    for (const l of entries.values()) for (const e of l) byNo.set(e.no, e);
    render();
  }
  if (!cuisine && !current) {
    // start at the cuisine you have cooked the most dishes from
    let bestN = -1;
    for (const [id, l] of entries) { const n = l.filter(e => e.cooked).length; if (n > bestN) { cuisine = id; bestN = n; } }
  }
  book.hidden = false;
  pinned = null;
  pick(null);
  if (cuisine) jumpTo(cuisine);
}

export function initBook(): void {
  const book = $('#book');
  document.documentElement.style.setProperty('--a-lock', `url(${iLock().toDataURL()})`);
  book.addEventListener('click', e => {
    const t = e.target as HTMLElement;
    if (t.closest('.x')) { book.hidden = true; return; }
    const cu = t.closest<HTMLElement>('[data-cu]');
    if (cu) { jumpTo(cu.dataset.cu!); return; }
    const en = t.closest<HTMLElement>('.ent[data-no]');
    if (en) { pinned = byNo.get(Number(en.dataset.no)) ?? null; pick(pinned); return; }
    if (!t.closest('.bnote')) { pinned = null; pick(null); }
  });
  // hovering a found dish (or an ingredient in the note) shows a name tag; only a click opens the note
  book.addEventListener('pointerover', e => {
    const t = e.target as HTMLElement, tg = book.querySelector<HTMLElement>('.btag'), bb = book.querySelector<HTMLElement>('.bb');
    if (!tg || !bb) return;
    const en = t.closest<HTMLElement>('.ent[data-no], .bnote .tg');
    if (!en) { tg.hidden = true; return; }
    tg.textContent = en.dataset.tag ?? byNo.get(Number(en.dataset.no))?.name ?? '';
    tg.hidden = false;
    const r = en.getBoundingClientRect(), R = bb.getBoundingClientRect(), half = tg.offsetWidth / 2, cx = r.left - R.left + r.width / 2;
    tg.style.left = `${Math.round(Math.max(half + 4, Math.min(R.width - half - 4, cx)))}px`;
    tg.style.top = `${Math.round(r.bottom - R.top + 4)}px`;
  });
  book.addEventListener('pointerleave', () => { const tg = book.querySelector<HTMLElement>('.btag'); if (tg) tg.hidden = true; });
  book.addEventListener('scroll', spy, true);
  // a click anywhere outside the book also clears the preview
  document.addEventListener('click', e => { if (!book.hidden && !book.contains(e.target as Node)) { pinned = null; pick(null); } });
}
