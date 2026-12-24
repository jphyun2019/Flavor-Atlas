// The note to report a postcard or a chef, or to block them.
import { closeX } from './art';
import { esc } from './core';
import { imgHtml } from './pix';
import { report, setBlock } from './social';

const REASONS: [string, string][] = [['photo', 'The photo'], ['words', 'The words'], ['person', 'Who it is'], ['other', 'Something else']];

export function askReport(o: { name: string; username: string; /** The postcard it is about; left out for the whole chef. */ post?: string; /** Blocking is for private profiles. */ canBlock: boolean; blocked: () => void; /** Set for a follower who can be taken away. */ remove?: () => Promise<void> }): void {
  const n = document.querySelector<HTMLElement>('#note')!, back = document.activeElement as HTMLElement | null, who = esc(o.name);
  const close = () => { n.hidden = true; n.onclick = null; removeEventListener('keydown', key, true); back?.focus(); };
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const list = o.post ? REASONS : REASONS.filter(([k]) => k !== 'photo' && k !== 'words');
  const remove = o.remove ? `<h4>They will have to ask again to see your map and postcards.</h4><button class="mb sm" data-remove>Remove follower</button>` : '';
  n.innerHTML = `<div class="bh"><h2>${!o.post ? who : o.canBlock ? 'Report or block' : 'Report'}</h2><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>`
    + `<div class="cb rpt">${remove}<h4>${o.post ? `What is wrong with ${who}'s postcard?` : `What is wrong with this profile?`}</h4>`
    + list.map(([k, t]) => `<button class="mb sm" data-why="${k}">${t}</button>`).join('')
    + (o.canBlock ? `<h4>You will not see each other's postcards or profile.</h4><button class="mb sm" data-block>Block ${who}</button>` : '<p class="soft">Only private profiles can block chefs.</p>') + `<p class="ferr" role="status"></p></div>`;
  const say = (t: string) => { n.querySelector('.ferr')!.textContent = t; };
  n.onclick = async e => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.classList.contains('x')) { close(); return; }
    const block = b.dataset.block !== undefined, away = b.dataset.remove !== undefined;
    b.disabled = true;
    try {
      if (away) await o.remove!(); else if (block) await setBlock(o.username, true); else await report(o.post ? { post: o.post } : { name: o.username }, b.dataset.why!);
    } catch { b.disabled = false; say('That did not go through. Try again.'); return; }
    if (away) { close(); return; }
    if (block) { close(); o.blocked(); return; }
    n.querySelector('.cb')!.innerHTML = '<p class="ink">Thank you. Your report was sent and someone will look at it.</p><div class="ff"><span class="grow"></span><button class="mb x2">Close</button></div>';
    n.querySelector<HTMLElement>('.x2')!.onclick = close;
  };
  addEventListener('keydown', key, true);
  n.hidden = false;
  n.querySelector<HTMLButtonElement>('.x')!.focus();
}
