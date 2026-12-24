// The reward scene after a cook is saved: the dome lifts off the dish, then every award (the cook,
// a staple, a new cuisine, stars, ingredient levels) is stamped on a list and pours its XP into the
// bar as the region and ingredients fill up; a level up takes the screen at the end. A click anywhere
// (or Enter) jumps to the end; the button then goes back to the map. Every number comes from the
// two snapshots the server returned (game/party.ts); this module only shows them.
import { D, ING as ING_, esc } from './core';
import { ISPR as ISPR_ } from './sprites';
import type { Award, BarRun, Gain, MeterRun, Party } from './game/party';
import type { Size } from './game/types';
import type { SavedProgress } from './player';
import { asEl, canvas, imgHtml, levelDisc, up } from './pix';
import { dome } from './icons';
import { ingPic, loadDex, type Dex } from './dex';
import { onFlagLoad } from './flags';
import { flagShort } from './flagpole';
import { coinHtml, goalText, signHtml } from './quests';
import { landName } from './course';
import { PUFF, STAR, STEAM_T, burst, confetti, dust, mid, orbs, steam } from './fx';
import { OUT, SPRING, hop, play, pop, tween, stagger } from './motion';
import { RM } from './rm';
import { UNLOCKS } from './game/unlocks';
import { openedBetween, type Opening } from './game/levels';
import { mapRewardHtml, openedHtml } from './opens';

const ISPR = ISPR_ as Record<string, HTMLCanvasElement>;
const ING = ING_ as Record<string, { name: string }>;
const czName = (id: string) => (D.cuisines as { id: string; name: string }[]).find(c => c.id === id)?.name ?? id;
const num = (n: number) => n.toLocaleString('en-US');
const $ = <T extends HTMLElement = HTMLElement>(s: string): T => document.querySelector(s) as T;
/** Cuisine sizes, which set how many points each star needs. */
export const SIZES: Record<string, Size> = Object.fromEntries((D.cuisines as { id: string; size: Size }[]).map(c => [c.id, c.size]));
/** More gains than this are counted, not listed. */
const MAX_GAINS = 10;

export interface Reward { id: string; name: string; pending: boolean; /** Its dish just left the queue, so cooks logged earlier pay now. */ approved?: boolean; before: SavedProgress | null; after: SavedProgress }

/* ---------- light rays: a slow pixel sunburst behind the dish ---------- */
const RAY = 150;
let rayMap: { a: Float32Array; r: Float32Array } | null = null;
function rays(gold: boolean): { el: HTMLCanvasElement; stop: () => void } {
  const { cv, c } = canvas(RAY, RAY), im = c.createImageData(RAY, RAY), d = im.data;
  if (!rayMap) {
    rayMap = { a: new Float32Array(RAY * RAY), r: new Float32Array(RAY * RAY) };
    for (let y = 0; y < RAY; y++) for (let x = 0; x < RAY; x++) {
      const dx = x - RAY / 2 + 0.5, dy = y - RAY / 2 + 0.5;
      rayMap.a[y * RAY + x] = (Math.atan2(dy, dx) / (Math.PI * 2)) * 12;
      rayMap.r[y * RAY + x] = Math.hypot(dx, dy) / (RAY / 2);
    }
  }
  const m = rayMap, [R, G, B] = gold ? [255, 206, 84] : [243, 226, 190];
  const draw = (turn: number) => {
    for (let k = 0; k < RAY * RAY; k++) {
      const r = m.r[k], on = r < 1 && (((m.a[k] + turn) % 1) + 1) % 1 < 0.5;
      // three flat steps of light instead of a smooth fade
      d[k * 4] = R; d[k * 4 + 1] = G; d[k * 4 + 2] = B;
      d[k * 4 + 3] = !on ? 0 : r < 0.5 ? 110 : r < 0.75 ? 66 : 30;
    }
    c.putImageData(im, 0, 0);
  };
  draw(0);
  let i = 0;
  const t = RM ? 0 : window.setInterval(() => draw(++i * 0.03), 80);
  return { el: asEl(cv, 'rays', 3), stop: () => clearInterval(t) };
}

/** A bar whose old part keeps its colour while the new part is laid on in a lighter one. */
const barHtml = (r: { from: number; to: number }) => `<span class="bar"><i class="add" style="width:${r.to}%"></i><i class="old" style="width:${r.from}%"></i></span>`;
const setBar = (bar: Element, from: number, to: number) => {
  (bar.children[0] as HTMLElement).style.width = to + '%';
  (bar.children[1] as HTMLElement).style.width = from + '%';
};
const starsText = (n: number) => '★'.repeat(n);
/** A quest or a course: one bar, finished at its end. */
const oneBar = (g: Gain): g is Extract<Gain, { kind: 'quest' | 'course' }> => g.kind === 'quest' || g.kind === 'course';
const valueText = (g: Gain, n: number) => g.kind === 'course' ? (n ? 'Course finished' : '') : g.kind === 'quest' ? (n ? 'Ready to claim' : g.set === 'bounty' ? 'Bounty' : '') : g.kind === 'ingredient' ? `Lv ${n}` : starsText(n);
/** The numbers beside a gain's bar: how far it is, or the staples a full bar still waits for. */
function countText(g: Gain, r: MeterRun = g.runs.at(-1)!, at = r.at): string {
  if (r.goal === null) return '';
  if (r === g.runs.at(-1) && g.kind === 'cuisine' && g.staplesLeft && at >= r.goal) return `${g.staplesLeft} more staple${g.staplesLeft === 1 ? '' : 's'}`;
  return `${at} / ${r.goal}`;
}
/** The number a gain stood at before this cook, and stands at now: a star, a level, or 1 for a finished quest or course. */
const wasAt = (g: Gain) => (oneBar(g) ? 0 : g.was);
const nowAt = (g: Gain) => (oneBar(g) ? Number(g.done) : g.kind === 'ingredient' ? g.level : g.stars);
const ingName = (id: string, dex: Dex) => ING[id]?.name ?? dex.ingredients[id]?.[0] ?? id.replace(/_/g, ' ');
const NTH = ['First', 'Second', 'Third'];
/** What an award was for, in a few words. */
function awardText(a: Award, dex: Dex): string {
  switch (a.kind) {
    case 'cook': return a.n <= 3 ? `${NTH[a.n - 1]} cook` : 'Cooked again';
    case 'course': return 'On course';
    case 'coursedone': return 'Course finished';
    case 'staple': return 'New staple';
    case 'cuisine': return `${czName(a.id)} charted`;
    case 'star': return `${czName(a.id)} ${starsText(a.n)}`;
    case 'inglevel': return `${ingName(a.id, dex)} Lv\u00a0${a.n}`;
    default: return 'Cooked it';
  }
}
/** Column spans (of 6) that spread n tiles over even rows of at most `most`, so every row fills the width. */
function spans(n: number, most = 3): number[] {
  const rows = Math.ceil(n / most), out: number[] = [];
  for (let i = 0; i < rows; i++) {
    const k = Math.ceil((n - out.length) / (rows - i));
    for (let j = 0; j < k; j++) out.push(6 / k);
  }
  return out;
}
const awardHtml = (a: Award, dex: Dex, span: number) => `<div class="aw" style="--s:${span}" data-k="${a.kind}"><i></i><span>${esc(awardText(a, dex))}${a.kind === 'star' ? `<small>${esc(UNLOCKS[a.n - 1]?.name ?? '')}</small>` : ''}</span><span class="am">${a.xp ? `<b>+${num(a.xp)}</b>` : ''}${a.coin ? coinHtml(a.coin) : ''}</span></div>`;
function gainHtml(g: Gain, dex: Dex, span: number): string {
  const name = g.kind === 'course' ? `${landName(g.id)} course` : g.kind === 'quest' ? goalText(g.goal) : g.kind === 'ingredient' ? ingName(g.id, dex) : czName(g.id);
  const pic = g.kind === 'ingredient' ? imgHtml(up(ingPic(g.id)), 'spr up') : g.kind === 'quest' ? signHtml(g.set) : '';
  return `<div class="pz" style="--s:${span}" data-k="${g.kind}"${g.kind === 'quest' ? ` data-set="${g.set}"` : ''}><span class="pi">${pic}</span><span class="pb"><span class="pt"><b>${esc(name)}</b>${g.add && !oneBar(g) ? `<em>+${g.add}</em>` : ''}</span>${barHtml(g.runs.at(-1)!)}`
    + `<span class="pt"><span class="pv">${valueText(g, nowAt(g))}</span><small>${countText(g)}</small></span></span></div>`;
}

const drawFlag = (pi: HTMLElement) => pi.replaceChildren(asEl(flagShort(pi.dataset.flag!), 'bdgc'));
// flag pictures can arrive after the scene has opened
onFlagLoad(() => document.querySelectorAll<HTMLElement>('#party [data-flag]').forEach(drawFlag));

/** Runs the scene; resolves when the player closes it. `share` opens the share sheet over it. */
export async function celebrate(r: Reward, p: Party, sprite: HTMLCanvasElement, share?: () => Promise<void>): Promise<void> {
  const box = $('#party'), dex = await loadDex().catch(() => ({ ingredients: {} }) as Dex);
  const big = !r.pending && (p.firstCook || p.staple || r.approved === true || p.awards.some(a => a.kind === 'coursedone'));
  const tag = r.pending ? 'Waits for approval' : r.approved ? 'Approved' : p.staple ? 'Staple' : p.firstCook ? 'New dish' : 'Cooked again';
  const light = rays(big);
  const shown = p.gains.slice(0, MAX_GAINS), more = p.gains.length - shown.length;
  // long names need the width of half a row
  const awardSpans = spans(p.awards.length, innerWidth < 640 && p.awards.some(a => awardText(a, dex).length > 16) ? 2 : 3), gainSpans = spans(shown.filter(g => g.kind === 'ingredient').length);
  // the course and quests go two to a row, the odd one across
  const quests = shown.filter(oneBar), questSpan = (g: Gain) => (quests.length % 2 && g === quests[0] ? 6 : 3);
  const first: BarRun | undefined = p.runs[0], last = p.runs.at(-1);
  const opened = p.levelUp ? openedBetween(first!.level, p.levelUp.level) : [];
  box.innerHTML = `<div class="pin"><div class="serve"><span class="sp">${imgHtml(up(sprite), 'spr')}</span><span class="dm"></span></div>`
    + `<p class="ptg${big ? ' gold' : ''}">${tag}</p><h2>${esc(r.name)}</h2>`
    + (!r.pending && p.cooks ? `<p class="ptl" aria-label="Cooked ${p.cooks} of 3 toward a staple">${[1, 2, 3].map(n => `<i class="${n <= p.cooks ? 'on' : ''}"></i>`).join('')}</p>` : '')
    + (first ? `<div class="pxp"><span class="pl"></span>${barHtml(last!)}<span class="pn">+${num(p.xp)} XP</span></div>` : '')
    + (p.coins ? `<p class="pcn">+${coinHtml(p.coins)}</p>` : '')
    + (!first ? `<p class="pno">${r.pending ? 'It counts once the dish is approved.' : p.paid ? 'Logged in your history.' : 'Five of five rewarded cooks today. This one is saved without a reward.'}</p>` : '')
    + (p.awards.length ? `<div class="aws">${p.awards.map((a, i) => awardHtml(a, dex, awardSpans[i])).join('')}</div>` : '')
    + (shown.length ? `<div class="pzs">${shown.map(g => gainHtml(g, dex, g.kind === 'ingredient' ? gainSpans.shift()! : oneBar(g) ? questSpan(g) : 6)).join('')}</div>` : '')
    + (more > 0 ? `<span class="pmore">+${more}</span>` : '')
    + (opened.length ? `<div class="pops"><b>Now open</b>${openedHtml(opened)}</div>` : '')
    + (p.map.length ? `<div class="pops"><b>New on the map</b>${p.map.map(mapRewardHtml).join('')}</div>` : '')
    + `<div class="pgo">${share ? '<button class="mb" data-a="share">Share</button>' : ''}<button class="mb main" data-a="go">To the map</button></div></div><div class="plu" hidden></div>`;
  const q = <T extends HTMLElement = HTMLElement>(s: string) => box.querySelector<T>(s)!;
  const serve = q('.serve'), dish = q('.sp'), cover = q('.dm'), go = q<HTMLButtonElement>('[data-a="go"]');
  serve.prepend(light.el);
  cover.append(asEl(dome(), '', 4));
  if (first) q('.pl').append(asEl(levelDisc(last!.level), '', 2));
  shown.forEach((z, i) => {
    if (z.kind !== 'cuisine' && z.kind !== 'course') return;
    const pi = box.querySelectorAll<HTMLElement>('.pz')[i].querySelector<HTMLElement>('.pi')!;
    pi.dataset.flag = z.id;
    drawFlag(pi);
  });

  /* ---------- the timeline: skipping finishes whatever is playing and every wait after it ---------- */
  let skipped = RM, over = false;
  const wakes = new Set<() => void>();
  const skip = () => { skipped = true; [...wakes].forEach(f => f()); box.getAnimations({ subtree: true }).forEach(a => { if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish(); }); };
  const wait = (ms: number) => skipped ? Promise.resolve() : new Promise<void>(res => { const f = () => { clearTimeout(t); wakes.delete(f); res(); }, t = setTimeout(f, ms); wakes.add(f); });
  const act = (el: Element, k: Keyframe[], ms: number, o?: KeyframeAnimationOptions) => skipped ? Promise.resolve() : play(el, k, ms, o);
  const at = (el: Element) => mid(el);
  // pieces that arrive later are held invisible until their turn
  const later = [...box.querySelectorAll<HTMLElement>('.ptg, h2, .ptl, .pxp, .pcn, .pno, .aw, .pz, .pmore, .pops, .pgo')];
  if (!skipped) { later.forEach(e => e.classList.add('wait')); dish.classList.add('wait'); light.el.classList.add('wait'); cover.classList.add('wait'); } else cover.hidden = true;
  const showEl = (e: Element | null) => e?.classList.remove('wait');

  box.hidden = false;
  // the XP counts up from 0: hold its final width so the bar beside it keeps its length
  if (first) {
    const n = q('.pn'), now = n.textContent;
    n.textContent = `+${num(p.xp)} XP`;
    n.style.minWidth = Math.ceil(n.getBoundingClientRect().width) + 'px';
    n.textContent = now;
  }
  box.focus();
  const closed = new Promise<void>(res => {
    const end = () => {
      if (over) return;
      over = true;
      removeEventListener('keydown', key, true);
      res();
    };
    const click = (e: Event) => {
      if (!skipped) { skip(); return; }
      if ((e.target as HTMLElement).closest('[data-a="go"]')) end();
      if ((e.target as HTMLElement).closest('[data-a="share"]')) share?.().catch(x => console.error(x));
    };
    // keys must not reach the toolbar underneath
    const key = (e: KeyboardEvent) => {
      // the share sheet over the scene has its own keys, and its button is pressed like any other
      if (e.key === 'Tab' || !$('#share').hidden) return;
      e.stopPropagation();
      if (skipped && e.key !== 'Escape' && document.activeElement?.closest('[data-a="share"]')) return;
      if (!['Enter', ' ', 'Escape'].includes(e.key) || e.repeat) return;
      e.preventDefault();
      if (!skipped) skip(); else end();
    };
    box.onclick = click;
    addEventListener('keydown', key, true);
  });

  await wait(180);
  showEl(cover);
  // the dome drops in, rattles, and lifts off
  await act(cover, [{ transform: 'translateY(-60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 200, { easing: 'ease-in' });
  if (!skipped) { const s = at(cover); dust(s.x, s.y + s.h * 0.38, 6, STEAM_T); }
  if (big) {
    await wait(160);
    for (const n of [4, 6]) await act(cover, [{ transform: 'none' }, { transform: `translateX(-${n}px)` }, { transform: `translateX(${n}px)` }, { transform: 'none' }], 180, { easing: 'steps(6)' });
  }
  await wait(120);
  showEl(dish); showEl(light.el);
  void act(light.el, [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 380);
  if (!skipped) {
    const s = at(serve);
    steam(s.x, s.y + 10, 90, 9);
    burst(s.x, s.y, { n: big ? 18 : 10, speed: big ? 420 : 300, life: 0.6, from: 40 });
    burst(s.x, s.y + 20, { n: 8, frames: PUFF, tone: STEAM_T, speed: 220, life: 0.5, from: 30 });
    if (big) burst(s.x, s.y, { n: 7, frames: STAR, speed: 360, life: 0.8, from: 50 });
    void act(cover, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-170px)', opacity: 1, offset: 0.75 }, { transform: 'translateY(-210px)', opacity: 0 }], 300, { easing: 'ease-in' }).then(() => { cover.hidden = true; });
    await act(dish, [
      { transform: 'scale(.7,.5)' }, { transform: 'translateY(-26px) scale(.92,1.14)', offset: 0.4 }, { transform: 'scale(1.16,.84)', offset: 0.7 }, { transform: 'scale(.97,1.04)', offset: 0.85 }, { transform: 'none' },
    ], 420, { easing: 'ease-out' });
  }
  cover.hidden = true;
  const puffing = skipped && RM ? 0 : window.setInterval(() => { if (!$('#share').hidden) return; const s = at(dish); steam(s.x, s.y - s.h * 0.3, 60, 2); }, 700);

  const tagEl = q('.ptg'), nameEl = q('h2');
  showEl(tagEl); if (!skipped) void pop(tagEl);
  showEl(nameEl); void act(nameEl, [{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 200);
  await wait(160);
  const tl = box.querySelector('.ptl');
  if (tl) {
    showEl(tl);
    const on = tl.querySelectorAll('i.on'), lastPip = on[on.length - 1];
    if (!skipped && lastPip) {
      await act(lastPip, [{ transform: 'scale(4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 160, { easing: 'ease-in' });
      if (!skipped) { const s = at(lastPip); burst(s.x, s.y, { n: 6, speed: 130, life: 0.35 }); }
    }
    if (p.staple) { tl.classList.add('full'); if (!skipped) { const s = at(tl); burst(s.x, s.y, { n: 14, speed: 260, life: 0.6 }); } }
  }
  await wait(140);

  // XP: every award is stamped on the list and pours its own orbs into the bar. Payments queue up,
  // so the bar and the total keep climbing while the next awards land.
  const rowEls = [...box.querySelectorAll<HTMLElement>('.aw')], unpaid = new Map(p.awards.map((a, i) => [a.key, i]));
  let xpShown = 0, xpDue = 0, run = 0, runStart = 0, hits = 0, pouring: Promise<void> = Promise.resolve();
  const arriving: Promise<void>[] = [];
  const bar = box.querySelector('.pxp .bar'), n = box.querySelector('.pxp .pn'), disc = box.querySelector('.pxp .pl');
  const setLevel = (lv: number) => disc!.replaceChildren(asEl(levelDisc(lv), '', 2));
  const showXp = (v: number) => {
    // a full bar rolls over into the next level
    while (run < p.runs.length - 1 && v > runStart + p.runs[run].xpTo - p.runs[run].xpFrom) {
      runStart += p.runs[run].xpTo - p.runs[run].xpFrom;
      setLevel(p.runs[++run].level);
      if (skipped) continue;
      const s = at(disc!);
      burst(s.x, s.y, { n: 14, speed: 280, life: 0.55, from: 14 });
      void hop(disc!, 14);
      bar!.classList.add('flash');
      setTimeout(() => bar!.classList.remove('flash'), 120);
    }
    const b = p.runs[run], span = b.xpTo - b.xpFrom;
    setBar(bar!, b.from, span ? b.from + ((b.to - b.from) * Math.min(span, v - runStart)) / span : b.to);
    n!.textContent = `+${num(Math.round(v))} XP`;
    xpShown = v;
  };
  const pour = (xp: number) => {
    xpDue += xp;
    const to = xpDue;
    pouring = pouring.then(() => { const from = xpShown; return tween(skipped ? 0 : 240, u => showXp(from + (to - from) * (1 - (1 - u) ** 2)), () => skipped); });
    if (!skipped) void act(n!, [{ transform: 'scale(1.4)' }, { transform: 'scale(1)' }], 180);
  };
  const pay = (key: string) => {
    const i = unpaid.get(key);
    if (i === undefined || skipped) return;
    unpaid.delete(key);
    const el = rowEls[i], a = p.awards[i], size = Math.min(1, a.xp / 60);
    showEl(el);
    el.scrollIntoView({ block: 'nearest' });
    void act(el, [{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'scale(.96)', opacity: 1, offset: 0.7 }, { transform: 'none' }], 170, { easing: 'ease-in' });
    const amount = el.querySelector('.am')!;
    hits++;
    arriving.push(wait(110).then(async () => {
      if (skipped) return;
      const s = at(amount);
      // each hit in the chain is a little louder than the last
      burst(s.x, s.y, { n: 8 + Math.min(8, hits), speed: 200 + 140 * size, life: 0.45, from: 14 });
      if (a.kind !== 'cook' && a.kind !== 'inglevel') burst(s.x, s.y, { n: 6, frames: STAR, speed: 260, life: 0.7, from: 16 });
      void act(dish, [{ transform: 'scale(1.06,.94)' }, { transform: 'translateY(-6px) scale(.98,1.03)' }, { transform: 'none' }], 200);
      orbs(s, () => { const b = bar!.getBoundingClientRect(), r = p.runs[run]; return { x: b.left + (b.width * r.from) / 100, y: b.top + b.height / 2 }; }, 4 + Math.round(a.xp / 5), () => {});
      await wait(620);
      if (!skipped) { const t = bar!.getBoundingClientRect(); burst(t.left + parseFloat((bar!.children[0] as HTMLElement).style.width) / 100 * t.width, t.top + t.height / 2, { n: 6, speed: 160, life: 0.3 }); }
      pour(a.xp);
    }));
  };
  const beat = () => wait(Math.max(130, 330 - hits * 30));
  if (first) {
    if (!skipped) { setBar(bar!, first.from, first.from); n!.textContent = '+0 XP'; setLevel(first.level); }
    showEl(q('.pxp'));
    await act(q('.pxp'), [{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 160);
    for (const a of p.awards) if (a.kind === 'cook' || a.kind === 'staple' || a.kind === 'other') { pay(a.key); await beat(); }
  } else showEl(box.querySelector('.pno'));

  // the region, then the ingredients: each lands with its old bar, the new part fills in, and every
  // star or level it reaches pays its award
  const fills: Promise<void>[] = [];
  for (const [i, el] of [...box.querySelectorAll<HTMLElement>('.pz')].entries()) {
    showEl(el);
    if (skipped) continue;
    el.scrollIntoView({ block: 'nearest' });
    const g = shown[i];
    void act(el, [{ transform: 'translateY(18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 160);
    void pop(el.querySelector('.pi')!, 60);
    if (g.kind === 'cuisine' && g.fresh) pay(`cuisine:${g.id}`);
    if (g.kind === 'course') pay(`course:${g.id}:${g.runs[0].at}`);
    const fill = fillGain(el, g, act, () => skipped, k => { if (g.kind === 'course') pay(`coursedone:${g.id}`); else if (g.kind !== 'quest') pay(`${g.kind === 'cuisine' ? 'star' : 'inglevel'}:${g.id}:${k}`); });
    fills.push(fill);
    // regions take their turn; ingredients follow each other closely
    if (g.kind === 'cuisine') { await fill; await wait(120); } else await wait(170);
  }
  await Promise.all(fills);
  for (const key of [...unpaid.keys()]) { pay(key); if (!skipped) await beat(); }
  await Promise.all(arriving);
  await pouring;
  const coins = box.querySelector('.pcn');
  if (coins) {
    showEl(coins);
    if (!skipped) { void act(coins, [{ transform: 'scale(1.6)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: 0.7 }, { transform: 'none' }], 220); const s = at(coins); burst(s.x, s.y, { n: 12, speed: 240, life: 0.5, from: 24 }); }
  }
  if (first) {
    setLevel(last!.level);
    setBar(bar!, last!.from, last!.to);
    n!.textContent = `+${num(p.xp)} XP`;
    if (!skipped) {
      // the total takes a bow, bigger for bigger hauls
      const s = at(n!), c = at(bar!);
      void act(n!, [{ transform: 'scale(1)' }, { transform: 'scale(1.5)', offset: 0.4 }, { transform: 'scale(1)' }], 320);
      burst(s.x, s.y, { n: 14, speed: 300, life: 0.6, from: 20 });
      if (p.xp >= 50) { confetti(c.x - 200, c.y, 20 + Math.min(40, p.xp / 5)); confetti(c.x + 200, c.y, 20 + Math.min(40, p.xp / 5)); }
      await wait(420);
    }
    if (p.levelUp && !skipped) await levelBand(q('.plu'), p.levelUp, opened, wait, act, () => skipped);
  }
  for (const news of box.querySelectorAll('.pops')) { showEl(news); if (!skipped) { news.scrollIntoView({ block: 'nearest' }); void pop(news); } }
  showEl(box.querySelector('.pmore'));
  const foot = q('.pgo');
  showEl(foot);
  if (!skipped) void act(foot, [{ transform: 'translateY(12px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 180, { easing: SPRING });
  skipped = true;
  later.forEach(e => e.classList.remove('wait'));
  go.focus({ preventScroll: true });
  await closed;
  clearInterval(puffing);
  light.stop();
}

/** Fills one gain's bar, star by star or level by level, and stamps each one reached. */
async function fillGain(el: HTMLElement, g: Gain, act: Act, skipped: () => boolean, reached: (n: number) => void): Promise<void> {
  const bar = el.querySelector('.bar')!, val = el.querySelector('.pv')!, pic = el.querySelector('.pi')!, num = el.querySelector('small')!;
  const first: MeterRun = g.runs[0];
  const count = (r: MeterRun, pct: number) => { num.textContent = pct >= r.to ? countText(g, r) : countText(g, r, Math.round(((r.goal ?? 0) * pct) / 100)); };
  setBar(bar, first.from, first.from);
  count(first, first.from);
  const add = el.querySelector('em');
  if (add) void act(add, [{ transform: 'translateY(10px) scale(1.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], 200, { delay: 160 }).then(() => { if (!skipped()) { const s = mid(add); burst(s.x, s.y, { n: 6, speed: 150, life: 0.35, from: 8 }); } });
  val.textContent = valueText(g, wasAt(g));
  await tween(200, () => {}, skipped);
  for (const [i, run] of g.runs.entries()) {
    if (run.to > run.from) await tween(g.runs.length > 1 ? 300 : 420, u => { const now = run.from + (run.to - run.from) * (1 - (1 - u) ** 2); setBar(bar, run.from, now); count(run, now); }, skipped);
    setBar(bar, run.from, run.to);
    count(run, run.to);
    // a quest or course has one bar, and is finished at its end; stars and levels go on into the next bar
    if (oneBar(g) ? !g.done : i === g.runs.length - 1) break;
    val.textContent = valueText(g, wasAt(g) + i + 1);
    if (skipped()) continue;
    reached(wasAt(g) + i + 1);
    const region = g.kind === 'cuisine', s = mid(region ? pic : val);
    burst(s.x, s.y, region ? { n: 8, frames: STAR, speed: 230, life: 0.6, from: 24 } : { n: 8, speed: 160, life: 0.4, from: 10 });
    if (g.kind === 'course') { confetti(s.x, s.y, 40, 640); burst(s.x, s.y, { n: 10, frames: STAR, speed: 360, life: 0.8, from: 30 }); }
    void hop(pic, 10);
    await act(val, [{ transform: 'scale(2.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 160, { easing: 'ease-in' });
  }
}

type Wait = (ms: number) => Promise<void>;
type Act = (el: Element, k: Keyframe[], ms: number, o?: KeyframeAnimationOptions) => Promise<void>;
/** The level-up band on its own, over whatever page is open; `was` is the level before. */
export async function levelUp(l: { level: number; rank: string; newRank: boolean }, was: number): Promise<void> {
  const el = document.createElement('div');
  el.className = 'plu over';
  $('#stage').append(el);
  await levelBand(el, l, openedBetween(was, l.level), ms => tween(ms, () => {}), play, () => false);
  el.remove();
}
/** Level up: a patterned band opens across the screen with the new level and what it opened, then closes. */
async function levelBand(el: HTMLElement, l: { level: number; rank: string; newRank: boolean }, opened: Opening[], wait: Wait, act: Act, skipped: () => boolean): Promise<void> {
  el.innerHTML = `<div class="lub"><span class="lul">Level up</span><span class="lun">${l.level}</span><b>${esc(l.rank)}</b></div>${opened.length ? `<div class="luo"><b>Now open</b><div>${openedHtml(opened)}</div></div>` : ''}`;
  el.classList.toggle('rank', l.newRank);
  el.hidden = false;
  const band = el.firstElementChild!, n = el.querySelector('.lun')!, b = el.querySelector('b')!;
  void act(band, [{ clipPath: 'inset(50% 0 50% 0)' }, { clipPath: 'inset(0 0 0 0)' }], 180);
  void act(el.querySelector('.lul')!, [{ transform: 'translateX(-60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220, { delay: 60 });
  void act(b, [{ transform: 'translateX(60px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 220, { delay: l.newRank ? 420 : 60 });
  await act(n, [{ transform: 'scale(3)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 200, { delay: 120, easing: 'ease-in' });
  if (!skipped()) {
    const s = mid(n);
    burst(s.x, s.y, { n: 16, speed: 460, life: 0.6, from: 40 });
    burst(s.x, s.y, { n: 8, frames: STAR, speed: 380, life: 0.8, from: 40 });
    confetti(s.x - 160, s.y, 26); confetti(s.x + 160, s.y, 26);
    void act(band, [{ transform: 'translateY(4px)' }, { transform: 'translateY(-4px)' }, { transform: 'none' }], 160, { easing: 'steps(3)' });
  }
  if (l.newRank) {
    await wait(420);
    if (!skipped()) { const s = mid(b); burst(s.x, s.y, { n: 14, speed: 300, life: 0.6, from: 40 }); confetti(s.x, s.y, 40, 640); void hop(b, 8); }
  }
  const news = el.querySelector<HTMLElement>('.luo');
  if (news && !skipped()) {
    news.classList.add('in');
    void act(news, [{ transform: 'translateY(-20px)', opacity: 0 }, { transform: 'translateY(3px)', opacity: 1, offset: 0.7 }, { transform: 'none' }], 220);
    stagger(news.querySelectorAll('.op'), 70);
    await wait(900 + 350 * news.querySelectorAll('.op').length);
  }
  await wait(l.newRank ? 1300 : 900);
  if (news) void act(news, [{ opacity: 1 }, { transform: 'translateY(-12px)', opacity: 0 }], 150, { easing: OUT });
  await act(band, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(50% 0 50% 0)' }], 150, { easing: OUT });
  el.hidden = true;
}

