// The game HUD: level circle with a chosen icon, name, rank and XP, gold, the date, a small
// quest tracker, and the bottom dock. Every number shown here comes from the rules module.
import { D, esc } from './core';
import { DSPR as DSPR_, ISPR as ISPR_ } from './sprites';
import { dishes, hubs as hubs_ } from './world';
import { boxOf, fly, viewFor } from './view';
import { currentState } from './game/fromData';
import { clearLabels } from './landmark';
import {
  asEl, basketIcon, bookIcon, canvas, cardIcon, compassIcon, potIcon, scrollIcon,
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

/* ---------- smooth canvases at device resolution ---------- */
function hiCanvas(w: number, h: number): { cv: HTMLCanvasElement; c: CanvasRenderingContext2D } {
  const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1)), cv = document.createElement('canvas');
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  cv.style.width = w + 'px';
  cv.style.height = h + 'px';
  const c = cv.getContext('2d')!;
  c.scale(dpr, dpr);
  return { cv, c };
}

/** A gold coin, drawn smooth. */
function coinIcon(size = 22): HTMLCanvasElement {
  const { cv, c } = hiCanvas(size, size), r = size / 2 - 1, x = size / 2, y = size / 2;
  const g = c.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, '#fff0a6'); g.addColorStop(0.5, '#f0b232'); g.addColorStop(1, '#a8700f');
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = g; c.fill();
  c.lineWidth = 1.5; c.strokeStyle = '#5a3a0c'; c.stroke();
  c.beginPath(); c.arc(x, y, r * 0.62, 0, Math.PI * 2); c.strokeStyle = 'rgba(122,78,10,.75)'; c.lineWidth = 1.2; c.stroke();
  c.fillStyle = '#a8700f'; c.fillRect(x - 1, y - r * 0.35, 2, r * 0.7);
  return cv;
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
  const S = 84, cx = 42, cy = 42, R = 38, frac = LV.next ? LV.into / LV.next : 1;
  const { cv, c } = hiCanvas(S + 8, S + 8);
  c.fillStyle = 'rgba(40,22,8,.3)';
  c.beginPath(); c.arc(cx + 2, cy + 3, R, 0, Math.PI * 2); c.fill();
  // wood frame
  const wood = c.createLinearGradient(0, 0, S, S);
  wood.addColorStop(0, '#e2a868'); wood.addColorStop(0.5, '#b4702f'); wood.addColorStop(1, '#7a4219');
  c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fillStyle = wood; c.fill();
  c.lineWidth = 2; c.strokeStyle = '#4a2810'; c.stroke();
  // XP track and fill
  c.lineCap = 'round';
  c.lineWidth = 5; c.strokeStyle = '#5a3418';
  c.beginPath(); c.arc(cx, cy, R - 6, 0, Math.PI * 2); c.stroke();
  if (frac > 0) {
    c.strokeStyle = '#ffd23a';
    c.beginPath(); c.arc(cx, cy, R - 6, -Math.PI / 2, -Math.PI / 2 + Math.max(0.08, frac) * Math.PI * 2); c.stroke();
  }
  // inner disc and the chosen dish
  const ri = R - 10, g = c.createRadialGradient(cx - 8, cy - 10, 4, cx, cy, ri);
  g.addColorStop(0, '#fff6df'); g.addColorStop(1, '#e8cf9c');
  c.beginPath(); c.arc(cx, cy, ri, 0, Math.PI * 2); c.fillStyle = g; c.fill();
  c.lineWidth = 2; c.strokeStyle = '#7a4219'; c.stroke();
  c.imageSmoothingEnabled = false;
  c.drawImage(DSPR[chosenIcon()], cx - 24, cy - 25, 48, 48);
  // level badge
  const bx = cx + 27, by = cy + 27;
  c.beginPath(); c.arc(bx, by, 13, 0, Math.PI * 2);
  const rb = c.createLinearGradient(bx - 13, by - 13, bx + 13, by + 13);
  rb.addColorStop(0, '#e9766e'); rb.addColorStop(1, '#9e2630');
  c.fillStyle = rb; c.fill(); c.lineWidth = 2; c.strokeStyle = '#4a1414'; c.stroke();
  c.font = 'bold 12px Galmuri11'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = 3; c.strokeStyle = '#4a1414'; c.lineJoin = 'round';
  c.strokeText(String(LV.level), bx, by + 1); c.fillStyle = '#fff'; c.fillText(String(LV.level), bx, by + 1);
  $('#avatar').replaceChildren(cv);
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
  $('#questIcon').replaceChildren(asEl(scrollIcon(), '', 1));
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
  $('#goldIcon').replaceChildren(coinIcon());
  const d = new Date();
  $('#dateTxt').textContent = `${d.toLocaleString('en-US', { weekday: 'short' })} ${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`;
  drawAvatar();
  buildPicker();
  $('#avatar').onclick = () => only('#picker');
  buildQuests();
  buildTravel();
  buildDock();
  // Canvas text needs the pixel font loaded; redraw anything drawn before it arrived.
  Promise.all(["800 15px 'Alegreya Sans'", "700 13px 'Alegreya Sans'", "500 13px 'Alegreya Sans'", '12px Galmuri11'].map(f => document.fonts.load(f)))
    .then(() => { drawAvatar(); clearLabels(); }, () => {});
}
