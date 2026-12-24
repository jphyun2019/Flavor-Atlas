// Jonny's queue (admin only): dishes players proposed, likely copies grouped together. Approve (after
// optional edits), merge into another dish, reject, or redraw the sprite as often as wanted.
// The server checks every action and recomputes the players it touches.
import { D, esc } from './core';
import { ApiError, pendingQueue, queueAct, queueSprite, settleReport, type QueueAction, type QueueDish, type Reported, type SpriteSet } from './player';
import { imgHtml, up } from './pix';
import { closeX } from './art';
import { spriteCanvas, stepsCanvas } from './spriteCanvas';
import { fillFlags, flagIcon } from './menu';
import { onFlagLoad } from './flags';
import { burst, dust, mid } from './fx';
import { painting, simmer } from './icons';
import { play, pop, stagger } from './motion';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
interface Cuisine { id: string; name: string }
const CUISINES = [...(D.cuisines as Cuisine[])].sort((a, b) => a.name.localeCompare(b.name));
const czName = (id: string) => CUISINES.find(c => c.id === id)?.name ?? id;

let groups: QueueDish[][] = [], reports: Reported[] = [];
let redraw: { id: string; set: SpriteSet } | null = null;
let busy = '';
let changed: (n: number) => void = () => {};

export function initQueue(onCount: (n: number) => void): void {
  changed = onCount;
  const el = $('#queue');
  el.addEventListener('click', e => void onClick(e));
  onFlagLoad(() => fillFlags(el));
}

export async function openQueue(): Promise<void> {
  const el = $('#queue');
  el.innerHTML = head() + '<div class="cb"><p class="ink wait">Loading the queue...</p></div>';
  el.hidden = false;
  el.querySelector('.cb')!.prepend(simmerWrap());
  try { ({ groups, reports } = await pendingQueue()); } catch { groups = []; el.innerHTML = head() + '<div class="cb"><p class="ferr">Could not load the queue.</p></div>'; return; }
  render();
  stagger(el.querySelectorAll('.qd'), 60);
}
function simmerWrap(): HTMLElement { const d = document.createElement('div'); d.className = 'wv'; d.append(simmer()); return d; }

function head(): string {
  return `<div class="bh"><h2>Dish queue</h2><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>`;
}

function dishHtml(d: QueueDish, others: QueueDish[]): string {
  const p = d.proposal, open = redraw?.id === d.id;
  return `<article class="qd" data-id="${esc(d.id)}">`
    + `<div class="dc">${imgHtml(up(spriteCanvas(d.id, d.sprite)), 'spr up')}<div>`
    + `<input class="tx qname" value="${esc(d.name)}" maxlength="80" aria-label="Name">`
    + `<input class="tx qnat" value="${esc(d.native ?? '')}" maxlength="80" placeholder="Native name" aria-label="Native name">`
    + `<span class="cz">${flagIcon(d.cuisine)}<select class="tx qland" aria-label="Cuisine">${CUISINES.map(c => `<option value="${c.id}"${c.id === d.cuisine ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></span>`
    + `</div></div>`
    + `<p class="ink">Typed: "${esc(p.input.name)}"${p.input.description ? `, ${esc(p.input.description)}` : ''}</p>`
    + (p.reason ? `<p class="soft">Check: ${esc(p.reason)}</p>` : '')
    + (p.close?.length ? `<p class="soft">Close to: ${p.close.map(esc).join(', ')}</p>` : '')
    + `<p class="soft">${d.category ? `${esc(d.category)}, ` : ''}${d.ingredients.map(i => esc(i.replace(/_/g, ' '))).join(', ') || 'no tracked ingredients'}. ${d.players} chef${d.players === 1 ? '' : 's'} cooked it.</p>`
    + (open && redraw ? `<div class="opts">${redraw.set.options.map((s, i) => `<button class="opt" data-o="${i}">${imgHtml(up(stepsCanvas(s, d.id)), 'spr up2')}</button>`).join('')}</div>` : '')
    + `<div class="qa"><button class="mb sm main" data-a="approve">Approve</button>`
    + `<select class="tx qinto" aria-label="Merge into">${others.map(o => `<option value="${esc(o.id)}">${esc(o.name)}</option>`).join('')}<option value="">Other dish id...</option></select>`
    + `<button class="mb sm" data-a="merge">Merge</button><button class="mb sm" data-a="reject">Reject</button><button class="mb sm" data-a="redraw">Redraw</button></div>`
    + `</article>`;
}

const REASON: Record<string, string> = { photo: 'the photo', words: 'the words', person: 'the chef', other: 'something else' };
function reportHtml(r: Reported): string {
  const why = [...new Set(r.reasons)].map(x => `${REASON[x] ?? x} (${r.reasons.filter(y => y === x).length})`).join(', ');
  return `<article class="qd qrep" data-report="${esc(r.id)}"><p class="ink"><a href="/@${esc(r.username)}">${esc(r.chef)}</a>${r.dish ? `, postcard of ${esc(r.dish)}` : ', whole profile'}</p>`
    + (r.photo ? `<img class="qph" src="${esc(r.photo)}" alt="Reported photo">` : '') + (r.note ? `<p class="ink">"${esc(r.note)}"</p>` : '')
    + `<p class="soft">Reported for ${esc(why)}.${r.hidden ? ' Hidden until you decide.' : ''}</p>`
    + `<div class="qa"><button class="mb sm main" data-r="hide">Hide it</button><button class="mb sm" data-r="keep">Keep it</button></div></article>`;
}

function render(err = ''): void {
  const el = $('#queue');
  const n = groups.reduce((a, g) => a + g.length, 0) + reports.length;
  el.innerHTML = head() + `<div class="cb qb">${err ? `<p class="ferr">${esc(err)}</p>` : ''}${busy ? `<p class="soft">${esc(busy)}</p>` : ''}`
    + (reports.length ? `<section class="qg"><h4>Reported</h4>${reports.map(reportHtml).join('')}</section>` : '')
    + (n ? groups.map(g => `<section class="qg">${g.length > 1 ? '<h4>Likely copies</h4>' : ''}${g.map(d => dishHtml(d, g.filter(o => o.id !== d.id))).join('')}</section>`).join('')
      : '<div class="pne"><p class="ink">Nothing waiting.</p></div>')
    + '</div>';
  fillFlags(el);
  changed(n);
}

/** Ink a verdict on the card, then fold the card away. */
async function stamp(card: HTMLElement, text: string): Promise<void> {
  const s = document.createElement('span');
  s.className = 'stamp' + (text === 'Rejected' ? ' no' : '');
  s.textContent = text;
  card.append(s);
  await play(s, [{ transform: 'translate(-50%,-50%) scale(2.6)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], 150, { easing: 'ease-in' });
  const p = mid(s);
  dust(p.x, p.y + 16, 6);
  if (text === 'Approved') burst(p.x, p.y, { n: 14, speed: 300, life: 0.6, from: 60 });
  void play(card, [{ translate: '0 4px' }, { translate: '0 -2px' }, { translate: '0 0' }], 140, { easing: 'steps(3)' });
  await play(card, [{ opacity: 1 }, { opacity: 1 }], 520);
  await play(card, [{ height: card.offsetHeight + 'px', opacity: 1, overflow: 'hidden' }, { height: '0px', opacity: 0, overflow: 'hidden' }], 200, { easing: 'ease-in', fill: 'forwards' });
}

async function onClick(e: Event): Promise<void> {
  const t = e.target as HTMLElement;
  if (t.closest('.x')) { $('#queue').hidden = true; return; }
  const card = t.closest<HTMLElement>('.qd'), decide = t.closest<HTMLButtonElement>('[data-r]');
  if (card?.dataset.report && !decide) return;
  if (card && decide) {
    const r = reports.find(x => x.id === card.dataset.report)!, action = decide.dataset.r as 'hide' | 'keep';
    if (busy) return;
    decide.disabled = true;
    try { await settleReport(r, action); } catch { render('That did not save. Try again.'); return; }
    await stamp(card, action === 'hide' ? 'Hidden' : 'Kept');
    reports = reports.filter(x => x !== r);
    render();
    return;
  }
  if (!card || busy) return;
  const id = card.dataset.id!, d = groups.flat().find(x => x.id === id)!;
  const opt = t.closest<HTMLElement>('.opt[data-o]');
  const a = opt ? 'pick' : t.closest<HTMLElement>('[data-a]')?.dataset.a;
  if (!a) return;
  try {
    if (a === 'redraw') {
      busy = `Drawing three sprites for ${d.name}...`; render();
      const el = $('#queue').querySelector(`.qd[data-id="${CSS.escape(id)}"] .qa`), w = document.createElement('div');
      w.className = 'opts';
      w.append(...[0, 1, 2].map(k => { const t = document.createElement('span'); t.className = 'opt'; t.append(painting(k)); return t; }));
      el?.before(w);
      redraw = { id, set: await queueSprite(id, {}) };
      requestAnimationFrame(() => $('#queue').querySelectorAll('.opts img').forEach((o, i) => void pop(o, i * 160)));
    } else if (a === 'pick' && redraw?.id === id) {
      await queueSprite(id, { draftId: redraw.set.draftId, option: Number(opt!.dataset.o) });
      redraw = null;
    } else {
      let act: QueueAction;
      if (a === 'approve') {
        const name = card.querySelector<HTMLInputElement>('.qname')!.value.trim(), nat = card.querySelector<HTMLInputElement>('.qnat')!.value.trim();
        const cz = card.querySelector<HTMLSelectElement>('.qland')!.value;
        const edits: NonNullable<Extract<QueueAction, { action: 'approve' }>['edits']> = {};
        if (name !== d.name) edits.name = name;
        if (nat !== (d.native ?? '')) edits.native = nat || null;
        if (cz !== d.cuisine) edits.cuisines = [cz];
        act = { action: 'approve', edits };
      } else if (a === 'merge') {
        let into = card.querySelector<HTMLSelectElement>('.qinto')!.value;
        if (!into) into = (prompt('Merge into which dish id?') ?? '').trim();
        if (!into) return;
        act = { action: 'merge', into };
      } else if (a === 'reject') {
        if (!confirm(`Reject ${d.name}? Its cooks stay saved but never count.`)) return;
        act = { action: 'reject' };
      } else return;
      busy = 'Working...'; card.classList.add('busy');
      await queueAct(id, act);
      await stamp(card, act.action === 'approve' ? 'Approved' : act.action === 'merge' ? 'Merged' : 'Rejected');
    }
    busy = '';
    ({ groups, reports } = await pendingQueue());
    render();
  } catch (x) {
    busy = '';
    render(x instanceof ApiError ? `${czName(d.cuisine)} ${d.name}: ${x.message}` : 'Could not reach the server.');
  }
}
