// The game HUD: level circle with a chosen icon, name, rank and XP, gold, the date, a small
// quest tracker, and the bottom dock. Every number shown here comes from the rules module.
import { D, esc } from './core';
import { DSPR as DSPR_, ISPR as ISPR_ } from './sprites';
import { dishes, hubs as hubs_ } from './world';
import { boxOf, fly, viewFor } from './view';
import { currentState } from './game/fromData';
import { clearLabels } from './landmark';
import {
  RED, asEl, basketIcon, bookIcon, canvas, cardIcon, coin, compassIcon, counterBg, disc, discShadow,
  outlinedText, potIcon, put, scrollIcon,
} from './pix';

// sprites.ts and world.ts are still untyped; give their exports the shapes used here.
const DSPR = DSPR_ as Record<string, HTMLCanvasElement>;
const ISPR = ISPR_ as Record<string, HTMLCanvasElement>;
const hubs = hubs_ as unknown[];
const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
const GS = currentState();
const LV = GS.level;

/* ---------- toast for things that come in later phases ---------- */
let toastTimer = 0;
export function toast(msg: string): void {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (t.hidden = true), 2600);
}

/* ---------- counters: slanted dark backgrounds sized to their box ---------- */
function paintCounters(): void {
  document.querySelectorAll<HTMLElement>('.counter').forEach(el => {
    const w = Math.ceil(el.offsetWidth / 2), h = Math.ceil(el.offsetHeight / 2);
    if (w < 2 || h < 2) return;
    el.style.backgroundImage = `url(${counterBg(w, h)})`;
    el.style.backgroundSize = `${(w + 2) * 2}px ${(h + 2) * 2}px`;
  });
}

/* ---------- profile: chosen icon in a circle, XP as a ring, level in a badge ---------- */
const ICON_KEY = 'fa.icon';
const cooked = dishes.filter((o: { n: number }) => o.n > 0);
function chosenIcon(): string {
  const saved = localStorage.getItem(ICON_KEY);
  if (saved && DSPR[saved]) return saved;
  const top = [...cooked].sort((a: { n: number }, b: { n: number }) => b.n - a.n)[0];
  return top ? top.d.id : D.dishes[0].id;
}

function drawAvatar(): void {
  const R = 25, cx = 27, cy = 27, frac = LV.next ? LV.into / LV.next : 1, seg = 40, lit = Math.round(frac * seg);
  const { cv, c } = canvas(58, 58);
  const OUT = '#2a1a12';
  discShadow(c, cx, cy, R);
  for (let y = -R; y < R; y++)
    for (let x = -R; x < R; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      if (d > R) continue;
      const a = (Math.atan2(x + 0.5, -(y + 0.5)) + Math.PI * 2) % (Math.PI * 2), si = Math.floor((a / (Math.PI * 2)) * seg);
      let col: string | null = null;
      if (d > R - 1.2) col = OUT;
      else if (d > R - 5) col = si < lit ? (d > R - 2.4 ? '#ffe9a0' : '#f2b632') : d > R - 2.4 ? '#6b5a4a' : '#4f4034';
      else if (d > R - 6.2) col = OUT;
      if (col) put(c, cx + x, cy + y, col);
    }
  disc(c, cx, cy, R - 6, { k: OUT, d: '#8fb0c8', m: '#a9c8dc', l: '#c2dbea', h: '#dcecf5' });
  c.drawImage(DSPR[chosenIcon()], cx - 12, cy - 13);
  const bx = cx + 18, by = cy + 18;
  discShadow(c, bx, by, 9);
  disc(c, bx, by, 9, RED);
  const t = outlinedText(String(LV.level), 'bold 12px Galmuri11', '#ffffff', OUT);
  c.drawImage(t, bx - Math.floor(t.width / 2), by - Math.floor(t.height / 2));
  const btn = $('#avatar');
  btn.replaceChildren(asEl(cv));
}

function buildPicker(): void {
  const p = $('#picker');
  p.innerHTML = `<h3>Choose your icon</h3><div class="pick"></div>`;
  const grid = p.querySelector('.pick')!;
  for (const o of cooked) {
    const b = document.createElement('button');
    b.title = o.d.name;
    b.setAttribute('aria-label', o.d.name);
    const { cv, c } = canvas(24, 24);
    c.drawImage(DSPR[o.d.id], 0, 0);
    b.append(asEl(cv));
    b.onclick = () => {
      localStorage.setItem(ICON_KEY, o.d.id);
      drawAvatar();
      p.hidden = true;
    };
    grid.append(b);
  }
}

/* ---------- quests: a small chip that opens a short list ---------- */
// Quests are picked by the rules module in Phase 6; until then the list is a labelled preview.
const PREVIEW = [
  { text: 'Cook a noodle dish from Southeast Asia', n: 0, of: 1 },
  { text: 'Use sumac for the first time', n: 0, of: 1 },
  { text: 'Make doenjang-jjigae a staple', n: 2, of: 3 },
];
function buildQuests(): void {
  const done = PREVIEW.filter(q => q.n >= q.of).length;
  $('#questN').textContent = `${done}/${PREVIEW.length}`;
  $('#questIcon').replaceChildren(asEl(scrollIcon()));
  const month = new Date().toLocaleString('en-US', { month: 'long' });
  const list = $('#questList');
  list.innerHTML = `<h3>${esc(month)} quests <small>preview</small></h3>` + PREVIEW.map(q =>
    `<div class="q"><span>${esc(q.text)}</span><i><b style="width:${Math.round((q.n / q.of) * 100)}%"></b></i><em>${q.n}/${q.of}</em></div>`).join('');
  const chip = $('#questChip');
  chip.onclick = () => {
    list.hidden = !list.hidden;
    chip.setAttribute('aria-expanded', String(!list.hidden));
  };
}

/* ---------- travel: the list of world regions ---------- */
function buildTravel(): void {
  const t = $('#travel');
  type Hub = { c: { region: string }; disc: boolean };
  const rows = D.regions.map((r: { id: string; name: string; hue: number }) => {
    const L = (hubs as Hub[]).filter(H => H.c.region === r.id), n = L.filter(H => H.disc).length;
    return `<button data-r="${esc(r.id)}"><i style="background:hsl(${r.hue} 50% 55%)"></i><span>${esc(r.name)}</span><b>${n}/${L.length}</b></button>`;
  }).join('');
  t.innerHTML = `<h3>Travel</h3><div class="tl">${rows}<button data-r="*"><i style="background:#fff4dc"></i><span>Whole world</span><b>${(hubs as Hub[]).filter(H => H.disc).length}/${hubs.length}</b></button></div>`;
  t.onclick = e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-r]');
    if (!b) return;
    const r = b.dataset.r!;
    fly(viewFor(boxOf(r === '*' ? hubs : (hubs as Hub[]).filter(H => H.c.region === r), 20)));
    t.hidden = true;
  };
}

/* ---------- dock ---------- */
interface DockItem { key: string; label: string; icon: () => HTMLCanvasElement; act: () => void; main?: boolean; badge?: string }
let openSheet: () => void = () => {};
export function setSheetOpener(f: () => void): void {
  openSheet = f;
}
const popups = ['#picker', '#travel'];
function only(sel: string | null): void {
  for (const p of popups) if (p !== sel) $(p).hidden = true;
  if (sel) $(sel).hidden = !$(sel).hidden;
}
const ITEMS: DockItem[] = [
  { key: 'E', label: 'Log a cook', icon: potIcon, act: () => toast('Logging cooks arrives in Phase 2.'), main: true },
  { key: '1', label: 'Quests', icon: scrollIcon, act: () => $('#questChip').click() },
  { key: '2', label: 'Recipes', icon: bookIcon, act: () => openSheet() },
  { key: '3', label: 'Pantry', icon: () => {
    const { cv, c } = canvas(24, 24);
    const ing = D.ingredients.find((i: { id: string }) => i.id === 'gochujang') ?? D.ingredients[0];
    c.drawImage(ISPR[ing.id], 0, 0);
    return cv;
  }, act: () => toast('The pantry arrives in Phase 4.') },
  { key: '4', label: 'Travel', icon: compassIcon, act: () => only('#travel') },
  { key: '5', label: 'Share', icon: cardIcon, act: () => toast('Share cards arrive in Phase 8.') },
  { key: '6', label: 'Market', icon: basketIcon, act: () => toast('The market opens with gold in Phase 6.') },
];

function buildDock(): void {
  const dock = $('#dock');
  for (const it of ITEMS) {
    const b = document.createElement('button');
    b.className = 'dk' + (it.main ? ' main' : '');
    b.innerHTML = `<kbd>${it.key}</kbd><span class="ic"></span><span class="lb">${esc(it.label)}</span>`;
    b.querySelector('.ic')!.append(asEl(it.icon()));
    b.onclick = it.act;
    dock.append(b);
  }
  addEventListener('keydown', e => {
    if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
    const it = ITEMS.find(i => i.key.toLowerCase() === e.key.toLowerCase());
    if (it) it.act();
    if (e.key === 'Escape') only(null);
  });
}

/* ---------- build ---------- */
export function buildHud(): void {
  $('#rank').textContent = LV.rank;
  $('#xpFill').style.width = (LV.next ? (LV.into / LV.next) * 100 : 100) + '%';
  $('#me').title = LV.next ? `Level ${LV.level}: ${LV.into} of ${LV.next} XP` : `Level ${LV.level}`;
  $('#goldIcon').replaceChildren(asEl(coin()));
  const d = new Date();
  $('#dateTxt').textContent = `${d.toLocaleString('en-US', { weekday: 'short' })} ${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`;
  drawAvatar();
  buildPicker();
  $('#avatar').onclick = () => only('#picker');
  buildQuests();
  buildTravel();
  buildDock();
  paintCounters();
  new ResizeObserver(paintCounters).observe($('#hud'));
  // Canvas text needs the pixel font loaded; redraw anything drawn before it arrived.
  Promise.all(['12px Galmuri11', 'bold 12px Galmuri11', '10px Galmuri9', '8px Galmuri7'].map(f => document.fonts.load(f)))
    .then(() => { drawAvatar(); clearLabels(); paintCounters(); }, () => {});
}
export { paintCounters };
