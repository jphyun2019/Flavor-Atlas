// Photos on cooks: choosing one, shrinking it here before it is sent, the little picture beside each
// cook on a dish card, and the panel that shows it large. Photos never change points.
// Spec: docs/superpowers/specs/2026-12-22-cook-photos-design.md
import { closeX } from './art';
import { esc } from './core';
import { iCamera, iLock } from './kit';
import { open } from './opens';
import { FEATURE_LEVEL } from './game/tables';
import { pop } from './motion';
import { imgHtml } from './pix';
import { photoUrls, setCookPhoto, type HistoryRow } from './player';

/** Longest side kept: a share card is 1080 px wide, so this leaves room to crop. */
const SIDE = 1600;
/** Try lower qualities until the file is under this (the server refuses more than 2 MB). */
const TARGET = 1.5 * 1024 * 1024;
export const CANT_OPEN = 'This browser can\'t open that picture. Try a JPEG or PNG.';

/** Opens the system's photo picker; null when the player changes their mind. */
export function choosePhoto(): Promise<File | null> {
  return new Promise(res => {
    const i = document.createElement('input');
    i.type = 'file'; i.accept = 'image/*'; i.hidden = true;
    const end = (f: File | null) => { i.remove(); res(f); };
    i.addEventListener('change', () => end(i.files?.[0] ?? null));
    i.addEventListener('cancel', () => end(null));
    // in the page while it is open: some phones drop a loose input before it answers
    document.body.append(i);
    i.click();
  });
}

/** The picture redrawn as a JPEG of at most SIDE pixels, the right way up. Throws when it can't be opened. */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.round(img.naturalWidth * k));
    cv.height = Math.max(1, Math.round(img.naturalHeight * k));
    const c = cv.getContext('2d')!;
    c.fillStyle = '#fff';   // see-through pictures get a white ground
    c.fillRect(0, 0, cv.width, cv.height);
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, 0, 0, cv.width, cv.height);
    let out: Blob | null = null;
    for (const q of [0.82, 0.7, 0.5]) {
      out = await new Promise<Blob | null>(res => cv.toBlob(res, 'image/jpeg', q));
      if (out && out.size <= TARGET) break;
    }
    if (!out) throw new Error('could not read the picture');
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* ---------- the cooks on a dish card ---------- */
const when = (s: string | null) => s ? new Date(s).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Imported';

/** The slot at the start of a cook's row: its photo, or a camera to add one. */
export const photoSlot = (r: HistoryRow): string => !r.photo && !open('photos')
  ? `<button class="hph" disabled data-tip="Photos open at level ${FEATURE_LEVEL.photos}" aria-label="Photos open at level ${FEATURE_LEVEL.photos}">${imgHtml(iLock(true), 'px')}</button>`
  : `<button class="hph" data-photo="${esc(r.id)}" aria-label="${r.photo ? 'Open the photo' : 'Add a photo'}">${imgHtml(iCamera(), 'px')}</button>`;

/** Fills the slots with their photos and makes them work. `name` heads the large view. */
export async function wirePhotos(box: HTMLElement, rows: HistoryRow[], name: string, toast: (m: string) => void): Promise<void> {
  const urls = new Map<string, string>();
  const slot = (r: HistoryRow) => box.querySelector<HTMLButtonElement>(`[data-photo="${CSS.escape(r.id)}"]`);
  const draw = (r: HistoryRow, land = false) => {
    const b = slot(r), url = r.photo ? urls.get(r.photo) : undefined;
    if (!b) return;
    b.classList.toggle('on', !!url);
    b.setAttribute('aria-label', r.photo ? 'Open the photo' : 'Add a photo');
    if (!url) { b.innerHTML = imgHtml(iCamera(), 'px'); return; }
    const img = document.createElement('img');
    img.alt = ''; img.loading = 'lazy'; img.src = url;
    b.replaceChildren(img);
    if (land) void pop(b);
  };
  const link = async (paths: string[]) => { for (const [p, u] of await photoUrls(paths)) urls.set(p, u); };
  const change = async (r: HistoryRow, jpeg: Blob | null) => {
    r.photo = (await setCookPhoto(r.id, jpeg)).photo;
    if (r.photo && jpeg) urls.set(r.photo, URL.createObjectURL(jpeg));   // already here: no need to fetch it back
    draw(r, !!jpeg);
  };
  /** Picks and saves a photo; true once it is saved. */
  const add = async (r: HistoryRow, busy: (on: boolean) => void): Promise<boolean> => {
    const file = await choosePhoto();
    if (!file) return false;
    busy(true);
    try {
      const jpeg = await shrinkPhoto(file).catch(() => null);
      if (!jpeg) { toast(CANT_OPEN); return false; }
      await change(r, jpeg);
      return true;
    } catch {
      toast('The photo did not save. Try again.');
      return false;
    } finally {
      busy(false);
    }
  };
  for (const r of rows) {
    slot(r)?.addEventListener('click', async e => {
      const b = e.currentTarget as HTMLButtonElement;
      if (!r.photo) { await add(r, on => { b.disabled = on; }); return; }
      if (!urls.has(r.photo)) await link([r.photo]).catch(() => {});
      const url = urls.get(r.photo);
      if (!url) { toast('Could not load the photo.'); return; }
      showPhoto(url, name, when(r.cookedAt), {
        replace: busy => add(r, busy),
        remove: () => change(r, null).then(() => true, () => { toast('The photo was not removed. Try again.'); return false; }),
      });
    });
  }
  const paths = rows.flatMap(r => r.photo ? [r.photo] : []);
  if (!paths.length) return;
  await link(paths).catch(e => console.warn('could not load photos', e));
  rows.forEach(r => { if (r.photo) draw(r); });
}

/* ---------- one photo, large ---------- */
interface PhotoActions { replace: (busy: (on: boolean) => void) => Promise<boolean>; remove: () => Promise<boolean> }

function showPhoto(url: string, name: string, day: string, act: PhotoActions): void {
  const el = document.querySelector<HTMLElement>('#photo')!, from = document.activeElement as HTMLElement | null;
  el.innerHTML = `<div class="bh"><h2>${esc(name)}</h2><button class="x" aria-label="Close">${imgHtml(closeX(), 'px')}</button></div>`
    + `<div class="cb"><img class="phb" alt="${esc(`${name}, ${day}`)}"><div class="ff"><span class="soft grow">${esc(day)}</span>`
    + '<button class="mb sm" data-a="remove">Remove</button><button class="mb sm" data-a="replace">Replace</button></div></div>';
  el.querySelector<HTMLImageElement>('.phb')!.src = url;
  const buttons = [...el.querySelectorAll<HTMLButtonElement>('.ff button')];
  const busy = (on: boolean) => buttons.forEach(b => { b.disabled = on; });
  const close = () => { el.hidden = true; removeEventListener('keydown', key, true); from?.focus(); };
  // Escape closes the photo only, not the card under it; other keys stay off the toolbar
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); if (e.key !== 'Tab') e.stopPropagation(); };
  el.onclick = async e => {
    const t = e.target as HTMLElement;
    if (t.closest('.x')) { close(); return; }
    const b = t.closest<HTMLButtonElement>('[data-a]');
    if (!b) return;
    if (b.dataset.a === 'replace') { if (await act.replace(busy)) close(); return; }
    // the first click asks, the second removes
    if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Remove?'; return; }
    busy(true);
    if (await act.remove()) close(); else busy(false);
  };
  addEventListener('keydown', key, true);
  el.hidden = false;
  el.querySelector<HTMLButtonElement>('.x')!.focus();
}
