// Monthly quests: the short list that drops down under the player's name, and the quests page.
// Quests are picked by the rules module in Phase 6; until then both show the same labelled preview.
import { esc } from './core';
import { closeX } from './art';
import { canvas, imgHtml, put, sprite } from './pix';
import { fillBar, play, stagger } from './motion';

const PREVIEW = [
  { text: 'Cook a noodle dish from Southeast Asia', n: 0, of: 1 },
  { text: 'Use sumac for the first time', n: 0, of: 1 },
  { text: 'Make doenjang-jjigae a staple', n: 2, of: 3 },
];
const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
const month = () => new Date().toLocaleString('en-US', { month: 'long' });
export const questCount = (): string => `${PREVIEW.filter(q => q.n >= q.of).length}/${PREVIEW.length}`;
const rows = () => PREVIEW.map(q =>
  `<div class="q"><span>${esc(q.text)}</span><i><b style="width:${Math.round((q.n / q.of) * 100)}%"></b></i><em>${q.n}/${q.of}</em></div>`).join('');
const heading = () => `<h3>${esc(month())} quests <small>preview</small></h3>`;
export const questListHtml = (): string => heading() + rows();
/** The rows drop in and their bars fill. */
export function questsIn(el: HTMLElement): void {
  stagger(el.querySelectorAll('h3, .q'), 45);
  el.querySelectorAll<HTMLElement>('.q i b').forEach((b, i) => fillBar(b, 160 + i * 60));
}

/** A notice board going up: two posts, a striped plank, a half-nailed board, a hammer and planks. 64 x 44. */
function site(): HTMLCanvasElement {
  const { cv, c } = canvas(64, 44), K = '#2a160c', W = '#a8703c', L = '#d09a5c', D = '#7a4a24';
  const plank = (x: number, y: number, w: number, h: number) => { put(c, x, y, K, w, h); put(c, x + 1, y + 1, W, w - 2, h - 2); put(c, x + 1, y + 1, L, w - 2, 1); put(c, x + 1, y + h - 2, D, w - 2, 1); };
  // ground
  put(c, 2, 40, '#17100c', 60, 2); put(c, 6, 42, '#17100c', 50, 1);
  // posts
  for (const x of [11, 47]) { put(c, x, 2, K, 6, 39); put(c, x + 1, 3, W, 4, 37); put(c, x + 1, 3, L, 1, 37); put(c, x + 4, 3, D, 1, 37); }
  // striped plank across the top, amber and dark, slanting
  put(c, 4, 5, K, 56, 9);
  for (let y = 0; y < 7; y++) for (let x = 0; x < 54; x++) put(c, 5 + x, 6 + y, (x + y) % 12 < 6 ? (y === 0 ? '#ffe48a' : y === 6 ? '#c98a1a' : '#f2b632') : (y === 0 ? '#5a4232' : '#3a2a20'));
  // boards under it, the last one still short
  plank(8, 17, 48, 7); plank(8, 25, 30, 7);
  for (const [x, y] of [[13, 20], [49, 20], [13, 28]]) { put(c, x, y, '#e3ecea', 2, 1); put(c, x, y + 1, K, 2, 1); }
  // spare planks and a hammer on the ground
  plank(24, 36, 30, 5); plank(28, 32, 24, 5);
  sprite(c, ['.kkkkkk.', 'kLSSSSDk', 'kLSSSSDk', '.kkhhkk.', '...hd...', '...hd...', '...hd...', '...hd...', '...hd...', '...kk...'], { k: K, L: '#ffffff', S: '#b7c0c8', D: '#6f7a84', h: '#e0a85c', d: '#8a5630' }, 0, 31);
  return cv;
}

export async function openQuests(): Promise<void> {
  const el = $('#questRoom');
  el.innerHTML = `<div class="bh"><h2>Quests</h2><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>`
    + `<div class="cb qpage">${questListHtml()}<div class="qsite">${imgHtml(site(), 'px')}<b>Building in progress</b></div></div>`;
  const pic = el.querySelector<HTMLImageElement>('.qsite img')!;
  pic.width = 128; pic.height = 88;
  el.hidden = false;
  questsIn(el);
  void play(el.querySelector('.qsite')!, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], 240, { delay: 220 });
}
export function initQuests(): void {
  $('#questRoom').addEventListener('click', e => { if ((e.target as HTMLElement).closest('.x')) $('#questRoom').hidden = true; });
}
