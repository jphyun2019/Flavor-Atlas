// The dish book: every signature dish of every cuisine as a numbered entry, like a field guide.
// Cooked dishes show their sprite; dishes not cooked yet stay dark and locked (their sprite is drawn
// only when first cooked). Rarity shows as the rim of the entry: plain, silver-blue, or gold, with gems.
// No completion percentage: stars already measure progress. All counts come from the rules module.
import { D, esc, shortLand } from './core';
import { ingName, ingPic, loadDex, type Dex } from './dex';
import { DSPR as DSPR_ } from './sprites';
import { dishes as dishes_ } from './world';
import { currentState, playerDishes, type CatalogRow } from './player';
import { imgHtml, up } from './pix';
import { iLock, iTally } from './kit';
import { closeX } from './art';
import { burst, mid } from './fx';
import { hop, play, pop, stagger } from './motion';
import { endTurn, turn } from './pages';
import { RM } from './rm';

const DSPR = DSPR_ as Record<string, HTMLCanvasElement>;
interface Cooked { d: { id: string; name: string; native: string; english?: string; roman?: string; flavors: string[]; cuisine: string; also?: string[]; lineage?: string[]; lineageNote?: string | null }; n: number }
const cookedList = dishes_ as unknown as Cooked[];
const GS = currentState();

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

const czName = (id: string) => (D.cuisines as CuisineInfo[]).find(c => c.id === id)?.name;
/** The preview note for a cooked dish. */
function infoHtml(e: Entry): string {
  const o = e.cooked!;
  const n = Math.min(3, o.n);
  const ings = o.d.flavors, also = o.d.also ?? [], line = (o.d.lineage ?? []).filter(id => czName(id));
  return `<aside class="bnote nb"><div class="bn"><div class="pic">${imgHtml(up(DSPR[o.d.id]), 'spr big')}</div><div class="bt">` +
    `<p class="no">No.${pad(e.no)}${e.rarity !== 'common' && RARITY[e.rarity] ? ` <span class="rar ${esc(e.rarity)}">${esc(RARITY[e.rarity])}</span>` : ''}</p>` +
    `<h3>${esc(e.name)}</h3>` + (e.native && e.native !== e.name ? `<p class="nat">${esc(e.native)}</p>` : '') +
    `<p class="cnt">${TALLY[n - 1]}</p></div></div>` +
    (ings.length ? `<div class="ings">${ings.map(f => `<span class="tg" data-tag="${esc(ingName(f))}">${imgHtml(ingPic(f), 'spr')}</span>`).join('')}</div>` : '')
    + (also.length ? `<h4>Also in it</h4><p>${esc(also.join(', '))}</p>` : '')
    + (line.length ? `<h4>Lineage</h4>${o.d.lineageNote ? `<p>${esc(o.d.lineageNote)}</p>` : ''}<div class="tags">${line.map(id => `<button class="tag" data-cu="${esc(id)}">${esc(czName(id)!)}</button>`).join('')}</div>` : '')
    + `</aside>`;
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
      return `<button class="cu${got ? '' : ' dim'}" data-cu="${esc(x.id)}"><span>${esc(shortLand(x.name))}</span>${got ? `<b>${got}</b>` : ''}</button>`;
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

/** Turn the page to a cuisine: a copy of the entries on show lies over the list while the list jumps
 *  underneath. Only the entries in view are copied, so the long list stays cheap. */
async function turnTo(id: string): Promise<void> {
  endTurn();
  const book = $('#book'), ents = book.querySelector<HTMLElement>('.ents'), h = book.querySelector<HTMLElement>(`.dexh[data-sec="${id}"]`);
  if (!ents || !h) return;
  const to = Math.min(h.offsetTop - ents.offsetTop, ents.scrollHeight - ents.clientHeight), from = ents.scrollTop;
  if (RM || Math.abs(to - from) < 60) { jumpTo(id); return; }
  const R = ents.getBoundingClientRect(), old = document.createElement('div');
  old.className = 'page';
  old.setAttribute('aria-hidden', 'true');
  old.style.cssText = `left:${ents.offsetLeft}px;top:${ents.offsetTop}px;width:${ents.clientWidth}px;height:${ents.clientHeight}px`;
  for (const e of ents.children) {
    const r = e.getBoundingClientRect();
    if (r.bottom < R.top || r.top > R.bottom) continue;
    const k = e.cloneNode(true) as HTMLElement;
    k.style.cssText = `position:absolute;margin:0;left:${r.left - R.left}px;top:${r.top - R.top}px;width:${r.width}px;height:${r.height}px`;
    old.append(k);
  }
  const forward = to > from;
  old.style.zIndex = forward ? '6' : '0';
  ents.parentElement!.append(old);
  jumpTo(id);
  if (!forward) ents.classList.add('over');
  await turn(forward ? old : ents, forward ? 'forward' : 'back', 420);
  old.remove();
  ents.classList.remove('over');
}
/** The entries in view arrive in a quick wave. */
function wave(): void {
  const ents = $('#book').querySelector<HTMLElement>('.ents');
  if (!ents || RM) return;
  const R = ents.getBoundingClientRect(), seen = [...ents.children].filter(e => { const r = e.getBoundingClientRect(); return r.bottom > R.top && r.top < R.bottom; });
  for (const e of seen) { const r = e.getBoundingClientRect(); void play(e, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 200, { delay: 60 + (r.left - R.left) * 0.12 + (r.top - R.top) * 0.25 }); }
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
  const note = book.querySelector('.bnote')!, tile = book.querySelector(`.ent[data-no="${e.no}"] img.spr`);
  void play(note, [{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'translateY(-4px)', opacity: 1, offset: 0.7 }, { transform: 'none' }], 220);
  void pop(note.querySelector('.big')!, 90);
  stagger(note.querySelectorAll('.tg'), 40);
  if (tile) { void hop(tile, 10); if (e.rarity !== 'common') { const p = mid(tile); burst(p.x, p.y, { n: 8, speed: 170, life: 0.45, from: 34 }); } }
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
  if (!book.classList.contains('turning')) wave();
}

export function initBook(): void {
  const book = $('#book');
  document.documentElement.style.setProperty('--a-lock', `url(${iLock().toDataURL()})`);
  book.addEventListener('click', e => {
    const t = e.target as HTMLElement;
    if (t.closest('.x')) { book.hidden = true; return; }
    const cu = t.closest<HTMLElement>('[data-cu]');
    if (cu) { if (cu.closest('.bnote')) { pinned = null; pick(null); } void turnTo(cu.dataset.cu!); return; }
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
