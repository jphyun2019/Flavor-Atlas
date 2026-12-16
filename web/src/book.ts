// The dish book: every signature dish of every cuisine as a numbered entry, like a field guide.
// Cooked dishes show their sprite; dishes not cooked yet show a blank frame with the name (their
// sprite is drawn only when first cooked). Rarity shows as the rim of the entry: plain, blue, gold.
// No completion percentage: stars already measure progress. All counts come from the rules module.
import { D, esc } from './core';
import { DSPR as DSPR_, ISPR as ISPR_ } from './sprites';
import { dishes as dishes_ } from './world';
import { currentState } from './game/fromData';
import { imgHtml } from './pix';
import { iTally } from './kit';

const DSPR = DSPR_ as Record<string, HTMLCanvasElement>;
const ISPR = ISPR_ as Record<string, HTMLCanvasElement>;
interface Cooked { d: { id: string; name: string; native: string; english?: string; roman?: string; flavors: string[]; cuisine: string }; n: number }
const cookedList = dishes_ as unknown as Cooked[];
const GS = currentState();

export interface Dex {
  cuisines: Record<string, { dishes: [string, string, string, string, string, string][]; matches: Record<string, string>; pantry: string[] }>;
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
const COUNT = ['', 'Cooked once', 'Cooked twice', 'Staple'];

function entriesFor(dex: Dex): Map<string, Entry[]> {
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
    out.set(c.id, list);
  }
  return out;
}

let entries: Map<string, Entry[]> | null = null;
let current = '';
let picked: Entry | null = null;

function entryHtml(e: Entry): string {
  const rim = e.rarity === 'legendary' ? ' leg' : e.rarity === 'rare' ? ' rare' : '';
  const art = e.cooked ? imgHtml(DSPR[e.cooked.d.id], 'spr') : '<span class="blank"></span>';
  return `<button class="ent${rim}${e.cooked ? ' got' : ''}${picked === e ? ' on' : ''}" data-no="${e.no}">` +
    `<span class="no">No.${pad(e.no)}</span>${art}<span class="nm">${esc(e.name)}</span></button>`;
}

function infoHtml(e: Entry | null, c: CuisineInfo): string {
  if (!e) return `<p class="hint">Pick an entry to read about it.</p>`;
  const o = e.cooked, ds = o ? GS.dishes[o.d.id] : null;
  const art = o ? imgHtml(DSPR[o.d.id], 'spr big') : '<span class="blank big"></span>';
  const rows: string[] = [];
  if (o) {
    const n = Math.min(3, o.n);
    rows.push(`<p class="cnt">${TALLY[n - 1]} ${COUNT[n]}</p>`);
    rows.push(`<p class="soft">${ds && ds.first ? `First cooked ${esc(new Date(ds.first).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }))}` : 'Cooked before the log began'}</p>`);
    if (o.d.flavors.length)
      rows.push(`<h4>Flavor ingredients</h4><div class="ings">${o.d.flavors.map(f => ISPR[f] ? `<span title="${esc(f)}">${imgHtml(ISPR[f], 'spr')}</span>` : '').join('')}</div>`);
  } else rows.push(`<p class="soft">Not cooked yet. Its picture appears here the first time you cook it.</p>`);
  return `<div class="pic">${art}</div><p class="no">No.${pad(e.no)}${e.offList ? ' (your own)' : ''}</p>` +
    `<h3>${esc(e.name)}</h3>${e.native && e.native !== e.name ? `<p class="nat">${esc(e.native)}</p>` : ''}` +
    `${e.roman && e.roman.toLowerCase() !== e.name.toLowerCase() ? `<p class="soft">${esc(e.roman)}</p>` : ''}` +
    `<p class="meta"><span class="rar ${esc(e.rarity)}">${esc(RARITY[e.rarity] ?? e.rarity)}</span>${e.category ? ` ${esc(e.category)}` : ''} from ${esc(c.name)}</p>` +
    rows.join('');
}

function render(): void {
  if (!entries) return;
  const book = $('#book');
  const cs = (D.cuisines as CuisineInfo[]).filter(c => entries!.has(c.id));
  const c = cs.find(x => x.id === current) ?? cs[0];
  const list = entries.get(c.id)!;
  const regions = D.regions as { id: string; name: string }[];
  const side = regions.map(r => {
    const mine = cs.filter(x => x.region === r.id);
    if (!mine.length) return '';
    return `<h4>${esc(r.name)}</h4>` + mine.map(x => {
      const got = entries!.get(x.id)!.filter(e => e.cooked).length;
      return `<button class="cu${x.id === c.id ? ' on' : ''}${got ? '' : ' dim'}" data-cu="${esc(x.id)}"><span>${esc(x.name)}</span>${got ? `<b>${got}</b>` : ''}</button>`;
    }).join('');
  }).join('');
  const got = list.filter(e => e.cooked).length;
  book.innerHTML =
    `<div class="bh"><h2>Dish book</h2><button class="x" aria-label="Close">×</button></div>` +
    `<div class="bb"><nav class="cus">${side}</nav>` +
    `<section class="dex"><div class="dexh"><h3>${esc(c.name)} <span class="nat">${esc(c.native)}</span></h3><span class="soft">${list.length} dishes, ${got} cooked</span></div>` +
    `<div class="ents">${list.map(entryHtml).join('')}</div></section>` +
    `<aside class="info nb">${infoHtml(picked && list.includes(picked) ? picked : null, c)}</aside></div>`;
  current = c.id;
}

export async function openBook(cuisine?: string): Promise<void> {
  const book = $('#book');
  if (!book.hidden && !cuisine) { book.hidden = true; return; }
  const dex = await loadDex();
  if (!entries) entries = entriesFor(dex);
  if (cuisine) current = cuisine;
  else if (!current) {
    // start at the cuisine you have cooked the most dishes from
    let best = '', bestN = -1;
    for (const [id, l] of entries) { const n = l.filter(e => e.cooked).length; if (n > bestN) { best = id; bestN = n; } }
    current = best;
  }
  picked = entries.get(current)?.find(e => e.cooked) ?? null;
  render();
  book.hidden = false;
}

export function initBook(): void {
  const book = $('#book');
  book.addEventListener('click', e => {
    const t = e.target as HTMLElement;
    if (t.closest('.x')) { book.hidden = true; return; }
    const cu = t.closest<HTMLElement>('[data-cu]');
    const keep = () => { const n = book.querySelector('.cus')!.scrollTop, m = book.querySelector('.ents')!.scrollTop; return (sameCuisine: boolean) => { book.querySelector('.cus')!.scrollTop = n; if (sameCuisine) book.querySelector('.ents')!.scrollTop = m; }; };
    if (cu) { const k = keep(); current = cu.dataset.cu!; picked = entries?.get(current)?.find(x => x.cooked) ?? null; render(); k(false); return; }
    const en = t.closest<HTMLElement>('[data-no]');
    if (en && entries) {
      const no = Number(en.dataset.no);
      picked = entries.get(current)!.find(x => x.no === no) ?? null;
      const k = keep();
      render();
      k(true);
    }
  });
}
