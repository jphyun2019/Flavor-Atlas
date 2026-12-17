// Sprite test page (admin only, open with ?spike): draws real AI sprite options for a few dishes
// next to their current sprite, so the drawing prompt can be judged before players use it.
// Nothing is saved: the options are held as an unpicked set and expire like any other.
import { esc } from './core';
import { ApiError, dishRow, queueSprite, type SpriteSet } from './player';
import { imgHtml, up } from './pix';
import { closeX } from './art';
import { spriteCanvas, stepsCanvas } from './spriteCanvas';

const START = ['kimchi_jjigae', 'japchae', 'pho_bo', 'pad_thai', 'tacos_al_pastor'];
interface Row { id: string; state: 'idle' | 'drawing' | 'done' | 'error'; secs?: number; set?: SpriteSet; err?: string }
let rows: Row[] = START.map(id => ({ id, state: 'idle' }));
const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;

export function openSpike(): void {
  let el = document.getElementById('spike');
  if (!el) {
    el = document.createElement('section');
    el.id = 'spike';
    el.className = 'paper';
    el.setAttribute('aria-label', 'Sprite test');
    document.body.appendChild(el);
    el.addEventListener('click', e => void onClick(e));
  }
  el.hidden = false;
  void render();
}

async function render(): Promise<void> {
  const el = $('#spike');
  const cards = await Promise.all(rows.map(async r => {
    const d = await dishRow(r.id).catch(() => null);
    const now = imgHtml(up(spriteCanvas(r.id, d?.sprite ?? null)), 'spr up2');
    const opts = r.set ? r.set.options.map(s => imgHtml(up(stepsCanvas(s, r.id)), 'spr up2')).join('') : '';
    const status = r.state === 'drawing' ? 'Drawing, about a minute...'
      : r.state === 'done' ? `${r.set?.options.length ?? 0} options in ${r.secs}s`
      : r.state === 'error' ? r.err ?? 'Failed' : '';
    return `<article class="qd" data-id="${esc(r.id)}"><div class="qa"><b>${esc(d?.name ?? r.id)}</b>`
      + `<button class="mb sm" data-a="draw"${r.state === 'drawing' ? ' disabled' : ''}>${r.set ? 'Draw again' : 'Draw'}</button>`
      + `<span class="soft">${esc(status)}</span></div>`
      + `<div class="opts"><figure>${now}<figcaption class="soft">now</figcaption></figure>${opts}</div></article>`;
  }));
  el.innerHTML = `<div class="bh"><h2>Sprite test</h2><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>`
    + `<div class="cb qb"><p class="soft">Each draw is one real sprite set (counts toward the daily $ cap). Nothing is saved to the dish.</p>`
    + `<div class="qa"><input class="tx" id="spAdd" placeholder="dish id, e.g. bibimbap" maxlength="60"><button class="mb sm" data-a="add">Add</button></div>`
    + cards.join('') + '</div>';
}

async function onClick(e: Event): Promise<void> {
  const t = e.target as HTMLElement;
  if (t.closest('.x')) { $('#spike').hidden = true; return; }
  const a = t.closest<HTMLElement>('[data-a]')?.dataset.a;
  if (a === 'add') {
    const id = $<HTMLInputElement>('#spAdd').value.trim().toLowerCase();
    if (/^[a-z0-9_]{2,60}$/.test(id) && !rows.some(r => r.id === id)) rows = [{ id, state: 'idle' }, ...rows];
    void render();
    return;
  }
  if (a !== 'draw') return;
  const r = rows.find(x => x.id === t.closest<HTMLElement>('.qd')?.dataset.id);
  if (!r) return;
  r.state = 'drawing';
  void render();
  const t0 = Date.now();
  try {
    r.set = await queueSprite(r.id, {});
    r.state = 'done';
  } catch (err) {
    r.state = 'error';
    r.err = err instanceof ApiError ? `${err.status}: ${err.message}` : 'Could not reach the server.';
  }
  r.secs = Math.round((Date.now() - t0) / 1000);
  void render();
}
