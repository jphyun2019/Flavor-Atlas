// Visiting another chef's map (/@name): the bar at the top, what stands there when the map is not open, and the
// question that opens a chef's own map to others. What a visitor may see is decided in game/publicSave.ts.
import { esc } from './core';
import { askReport } from './report';
import { openCard } from './post';
import { follow, onePost, setBlock } from './social';
import { cover, nameProblem, onWho, suggestUsername, whoHtml } from './menu';
import { ApiError, player, saveProfile, type Look } from './player';
import { toast } from './hud';
import { fly as fly_ } from './view';
import { hubs as hubs_ } from './world';

const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;

export function initVisit(): void {
  const v = player().visiting!, mine = v.viewer ? 'Your map' : 'Start your own';
  $('#app').classList.add('visit');
  if (v.chef) {
    const title = `${v.chef.chefName}'s map`, bar = $('#visit');
    document.title = `${title}, Flavor Atlas`;
    bar.setAttribute('aria-label', title);
    const l = v.look, name = v.chef.chefName, at = v.chef.username;
    const draw = () => {
      bar.innerHTML = `<b>${esc(title)}</b>${l && !l.me ? (l.blocked ? '<button class="mb sm" data-a="unblock">Unblock</button>'
        : `<button class="mb sm${l.follows ? '' : ' main'}" data-a="follow">${l.follows ? 'Following' : 'Follow'}</button><button class="mb sm dots" data-a="more" aria-label="${l.canBlock ? 'Report or block' : 'Report'} ${esc(name)}"><i></i></button>`) : ''}<a class="mb sm" href="/">${mine}</a>`;
    };
    bar.onclick = async e => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-a]');
      if (!b || !l) return;
      if (b.dataset.a === 'more') { askReport({ name, username: at, canBlock: l.canBlock, blocked: () => { l.blocked = true; l.follows = false; draw(); } }); return; }
      b.disabled = true;
      try {
        if (b.dataset.a === 'unblock') { await setBlock(at, false); l.blocked = false; }
        else { Object.assign(l, await follow(at, !l.follows, l.follows)); if (l.follows) toast(`You follow ${name}. New cooks come to your Post page.`); }
      } catch (x) { toast(x instanceof ApiError && x.status === 429 ? 'That is enough following for today.' : 'That did not save. Try again.'); }
      draw();
    };
    draw();
    bar.hidden = false;
    return;
  }
  // no chef: the plain map behind a note, and the way out
  document.title = 'Flavor Atlas';
  const n = $('#note');
  if (v.look?.closed && !v.failed) { closedNote(n, v.username, v.look, mine); return; }
  n.innerHTML = `<div class="bh"><h2>${v.failed ? 'The map did not load' : 'No chef here'}</h2></div><div class="cb">`
    + `<p class="ink">${v.failed ? 'Check your connection and try again.' : v.username ? `There is no public map at @${esc(v.username)}.${v.viewer ? '' : ' If it is private, sign in to ask to follow.'}` : 'That is not a chef\'s address.'}</p>`
    + `<div class="ff"><span class="grow"></span>${v.failed ? '<button class="mb" data-a="again">Try again</button>' : ''}<a class="mb main" href="/">${mine}</a></div></div>`;
  n.querySelector<HTMLElement>('[data-a="again"]')?.addEventListener('click', () => location.reload());
  n.hidden = false;
  cover(true);
}

/** A private chef's address, for someone they have not accepted: their name and a way to ask. */
function closedNote(n: HTMLElement, at: string, l: Look, mine: string): void {
  let err = '';
  const draw = () => {
    n.innerHTML = `<div class="bh"><h2>${esc(l.name)}'s map is private</h2></div><div class="cb"><p class="ink">${l.blocked ? 'You blocked this chef.' : l.asked ? `You asked to follow ${esc(l.name)}. The map opens once they accept.` : 'Only followers they accept can see it.'}</p>`
      + `<div class="ff"><p class="ferr" role="status">${err}</p><button class="mb${l.blocked || l.asked ? '' : ' main'}" data-a="ask">${l.blocked ? 'Unblock' : l.asked ? 'Take back' : 'Ask to follow'}</button><a class="mb" href="/">${mine}</a></div></div>`;
    n.querySelector<HTMLButtonElement>('[data-a="ask"]')!.onclick = async e => {
      (e.currentTarget as HTMLButtonElement).disabled = true;
      err = '';
      try {
        if (l.blocked) { await setBlock(at, false); l.blocked = false; } else Object.assign(l, await follow(at, !l.asked, false));
        // they opened their map in the meantime
        if (l.follows) { location.reload(); return; }
      } catch (x) { err = x instanceof ApiError && x.status === 429 ? 'That is enough for today.' : 'That did not save. Try again.'; }
      draw();
    };
  };
  draw();
  n.hidden = false;
  cover(true);
}

interface Hub { x: number; y: number; dishes: unknown[]; cs: { stars: number; points: number } }
/** From the whole world to the land the chef knows best, so a small screen does not open on an empty continent. */
/** The postcard a link points at, over its chef's map. */
export async function showLinked(): Promise<void> {
  const v = player().visiting;
  if (!v?.card || !v.chef) return;
  const p = await onePost(v.card).catch(() => null);
  if (p?.chef.username === v.chef.username) openCard(p); else toast('That postcard is gone.');
}
export function flyToBest(): void {
  const best = (hubs_ as unknown as Hub[]).filter(h => h.dishes.length).sort((a, b) => b.cs.stars - a.cs.stars || b.cs.points - a.cs.points || b.dishes.length - a.dishes.length)[0];
  if (best) (fly_ as (v: { cx: number; cy: number; S: number }) => void)({ cx: best.x, cy: best.y, S: innerWidth < 700 ? 0.6 : 0.8 });
}

/** Asks a chef who signed up before maps could be visited, once, when nothing else is on the screen. */
export function askVisits(): void {
  const p = player(), prof = p.profile;
  if (!p.signedIn || p.loadFailed || !prof?.onboardedAt || prof.visibility !== null || !$('#note').hidden || !$('#party').hidden || !$('#signup').hidden || !$('#menu').hidden) return;
  const n = $('#note');
  let open = true;
  n.onclick = null;
  n.innerHTML = `<div class="bh"><h2>Who sees your map?</h2></div><form class="cb cf ask" novalidate>`
    + `<p class="ink">Others see your map, dishes and stars under this name. Followers get a postcard of each new cook, with its note and photo, unless you keep it private. Your home stays hidden.</p>`
    + `<label class="fr"><span class="fl1">Name</span><input name="n" maxlength="24" autocomplete="off" spellcheck="false" value="${esc(prof.chefName ?? '')}"></label>`
    + `<label class="fr"><span class="fl1">Username</span><span class="at"><i>@</i><input name="u" maxlength="20" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(prof.username ?? suggestUsername(prof.chefName ?? ''))}"></span></label>`
    + `<div class="fr visf"><span class="fl1">Profile</span>${whoHtml(open)}</div>`
    + `<div class="ff"><p class="ferr" role="alert"></p><button class="mb main sm">Save</button></div></form>`;
  const form = n.querySelector('form')!, field = (k: string) => form.querySelector<HTMLInputElement>(`input[name=${k}]`)!, bad = form.querySelector('.ferr')!;
  onWho(n, on => { open = on; });
  let busy = false;
  form.onsubmit = async e => {
    e.preventDefault();
    if (busy) return;
    const chefName = field('n').value.trim().replace(/\s+/g, ' '), username = field('u').value.trim().toLowerCase(), wrong = nameProblem(chefName, username);
    if (wrong) { bad.textContent = wrong.text; field(wrong.at).focus(); return; }
    busy = true;
    bad.textContent = '';
    try {
      const saved = await saveProfile({ chefName, username, visibility: open ? 'public' : 'private' });
      $('#chefName').textContent = saved.chefName ?? 'Chef';
      n.hidden = true;
      cover(false);
      toast(open ? 'Your map is public. Its link is on your profile.' : 'Your profile is private. Requests to follow come to the Post page.');
    } catch (x) {
      bad.textContent = x instanceof ApiError && x.status === 409 ? 'That username is taken. Try another.' : 'Could not save. Try again.';
    } finally { busy = false; }
  };
  n.hidden = false;
  cover(true);
}
