// The travel page: a chart of the world for picking where to cook next. It suggests lands not
// charted yet, each with a common dish that is a good, fairly easy introduction to it; picking
// a land plots a course there and lists its dishes. Suggestions never touch points.
import { D, esc } from './core';
import { Chart } from './chart';
import { closeX } from './art';
import { ingName, ingPic, ingShadow, loadDex, type Dex } from './dex';
import { onFlagLoad } from './flags';
import { flagShort, starRow } from './flagpole';
import { ideasFor, voyages, type Idea, type Ideas } from './game/ideas';
import { hop, stagger } from './motion';
import { imgHtml } from './pix';
import { currentState, player } from './player';
import { MAP_H, MAP_W } from './minimap';
import { dishes as dishes_, hubs as hubs_ } from './world';

interface Hub { c: { id: string; name: string; native: string; region: string }; disc: boolean; ax: number; ay: number }
const hubs = hubs_ as unknown as Hub[];
const mine = dishes_ as unknown as { d: { id: string; cuisine: string; flavors: string[] }; n: number }[];
const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
const hubOf = (id: string) => hubs.find(h => h.c.id === id)!;
const regionName = (id: string) => (D.regions as { id: string; name: string }[]).find(r => r.id === id)?.name ?? '';

let act: { visit: (cuisine: string) => void; cook: (dish: string) => void };
let all: Ideas = {}, dex: Dex | null = null, plan: Idea[] = [], page = 0, dest: string | null = null, chart: Chart | null = null;
const used = new Set(mine.flatMap(o => o.d.flavors));
const names = new Map<string, [name: string, native: string]>();
const cooked = new Set<string>();

/** Signature ids already cooked: the player's own ids and what they match on the lists. */
function learn(): void {
  for (const o of mine) cooked.add(o.d.id);
  for (const c of Object.values(dex!.cuisines)) {
    for (const [id, name, native] of c.dishes) names.set(id, [name, native]);
    for (const [own, sig] of Object.entries(c.matches)) if (cooked.has(own)) cooked.add(sig);
  }
}

const ingsHtml = (i: Idea) => [...i.have.map(id => [id, true] as const), ...i.need.map(id => [id, false] as const)].slice(0, 5)
  .map(([id, on]) => `<span class="ti${on ? '' : ' new'}" title="${esc(ingName(id))}${on ? '' : ' (new to you)'}">${imgHtml(on ? ingPic(id) : ingShadow(id), 'spr')}</span>`).join('');
function cardHtml(i: Idea, place: boolean): string {
  const [name, native] = names.get(i.dish) ?? [i.dish, ''], H = hubOf(i.cuisine);
  return `<button class="tc" ${place ? `data-go="${esc(i.cuisine)}"` : `data-cook="${esc(i.dish)}"`}>`
    + (place ? `<span class="tf">${imgHtml(flagShort(i.cuisine), 'px')}<b>${esc(H.c.name)}</b></span>` : '')
    + `<span class="td">${esc(name)}</span>${!place && native && native !== name ? `<small>${esc(native)}</small>` : ''}<span class="tis">${ingsHtml(i)}</span></button>`;
}

function panel(): void {
  const el = $('#travel .tp');
  if (!dest) {
    const n = Math.max(1, Math.ceil(plan.length / 3)), three = plan.slice((page % n) * 3, (page % n) * 3 + 3);
    el.innerHTML = `<div class="th"><b>${three.length ? 'Chart a new course' : 'Every land is charted'}</b>${plan.length > 3 ? '<button class="mb sm" data-more>Other ideas</button>' : ''}</div>`
      + `<div class="tcs">${three.map(i => cardHtml(i, true)).join('')}</div>`;
    chart?.setMarks(three.map(i => i.cuisine));
  } else {
    const H = hubOf(dest), list = ideasFor(all, dest, used, cooked).slice(0, 3), stars = currentState().cuisines[dest]?.stars ?? 0;
    el.innerHTML = `<div class="th">${imgHtml(flagShort(dest), 'px')}<b>${esc(H.c.name)}</b><span class="soft">${H.disc ? imgHtml(starRow(stars), 'px').replace('alt=""', `alt="${stars} of 5 stars"`) : `Uncharted<i>, ${esc(regionName(H.c.region))}</i>`}</span>`
      + `<span class="tb2"><button class="mb sm" data-back>Back</button><button class="mb sm main" data-sail>Set sail</button></span></div>`
      + (list.length ? `<div class="tcs">${list.map(i => cardHtml(i, false)).join('')}</div>` : `<p class="soft">You have cooked every well-known dish here.</p>`);
    chart?.setMarks([]);
  }
  stagger(el.querySelectorAll('.tc'), 50);
}
function go(cuisine: string | null): void {
  dest = cuisine;
  chart?.plot(cuisine);
  panel();
}

/** The chart fills the page's width, but on short screens leaves room for the cards. */
function chartWidth(box: HTMLElement): number {
  const pad = 12, room = $('#stage').clientHeight - (innerWidth <= 640 ? 200 : 236) - 52 - 284;
  return Math.floor(Math.max(300, Math.min(box.clientWidth - pad, Math.max(280, (room * MAP_W) / MAP_H))) / 2);
}

/** `to`: a land to plot the course to right away. */
export async function openTravel(to?: string): Promise<void> {
  const el = $('#travel');
  el.innerHTML = `<div class="bh"><h2>Travel</h2><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>`
    + `<div class="cb tb"><div class="tm"><span class="mtag" hidden></span></div><div class="tp"></div></div>`;
  el.hidden = false;
  if (!dex) {
    const [d, i] = await Promise.all([loadDex(), import('./generated/ideas.json')]);
    dex = d;
    all = i.default as unknown as Ideas;
    learn();
    plan = voyages(all, hubs.filter(h => !h.disc).map(h => ({ id: h.c.id, region: h.c.region })), used, cooked);
  }
  dest = null;
  const box = el.querySelector<HTMLElement>('.tm')!, tag = box.querySelector<HTMLElement>('.mtag')!;
  chart = new Chart(chartWidth(el.querySelector('.tb')!), go, h => {
    tag.hidden = !h;
    if (!h) return;
    tag.textContent = h.name;
    const half = tag.offsetWidth / 2;
    tag.style.left = `${Math.max(half, Math.min(box.clientWidth - half, h.x))}px`;
    tag.style.top = `${h.y + (h.y > box.clientHeight - 48 ? -44 : 14)}px`;
  });
  chart.el.style.width = `${chart.el.width * 2}px`;
  box.prepend(chart.el);
  // courses start from home, or from the kitchen cooked in most
  const p = player().profile, n = new Map<string, number>();
  for (const o of mine) n.set(o.d.cuisine, (n.get(o.d.cuisine) ?? 0) + 1);
  const top = [...n].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (p?.homeX != null && p.homeY != null) chart.setHome(p.homeX, p.homeY);
  else if (top) chart.setHome(hubOf(top).ax, hubOf(top).ay);
  if (to) go(to); else panel();
  await chart.load();
}

export function initTravel(a: typeof act): void {
  act = a;
  const el = $('#travel');
  el.addEventListener('click', e => {
    const t = e.target as HTMLElement, q = (s: string) => t.closest<HTMLElement>(s);
    if (q('.x')) { el.hidden = true; return; }
    if (q('[data-more]')) { page++; panel(); return; }
    if (q('[data-back]')) { go(null); return; }
    if (q('[data-sail]') && dest) { const to = dest; el.hidden = true; act.visit(to); return; }
    const c = q('[data-go]');
    if (c) { void hop(c, 6); go(c.dataset.go!); return; }
    const d = q('[data-cook]');
    if (d) act.cook(d.dataset.cook!);
  });
  // flag pictures can arrive after the cards are drawn
  onFlagLoad(() => { if (!el.hidden && dex) panel(); });
}
