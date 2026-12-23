// A photo on a cook: checks the file, stores it, and keeps cooks.photo_path pointing at it.
// Spec: docs/superpowers/specs/2026-12-22-cook-photos-design.md
import { isOpen } from '../../src/game/levels.js';
import { levelFor } from '../../src/game/tables.js';
import type { Result } from './handlers.js';
import type { Store } from './store.js';

/** Largest photo accepted, in bytes; the site sends well under half of this. */
export const PHOTO_BYTES = 2 * 1024 * 1024;
/** Longest side accepted, in pixels; the site shrinks photos to 1600. */
export const PHOTO_SIDE = 2048;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const err = (status: number, error: string): Result => ({ status, body: { error } });

/** APP0 (JFIF), APP2 (colour profile) and APP14 (Adobe colour) change how the picture looks; the
 *  other APP segments and comments hold metadata such as the GPS position. */
const isMetadata = (marker: number) => marker === 0xfe || (marker >= 0xe0 && marker <= 0xef && ![0xe0, 0xe2, 0xee].includes(marker));
const isFrame = (marker: number) => marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);

/** The same picture without its metadata, or null when it is not a JPEG of a size we accept. */
export function cleanJpeg(b: Uint8Array): Uint8Array | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  const keep: Uint8Array[] = [b.subarray(0, 2)];
  let i = 2, sized = false;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1], end = i + 2 + ((b[i + 2] << 8) | b[i + 3]);
    if (marker < 0xc0 || marker === 0xd8 || marker === 0xd9 || end < i + 4 || end > b.length) return null;
    if (isFrame(marker)) {
      if (end < i + 9) return null;
      const h = (b[i + 5] << 8) | b[i + 6], w = (b[i + 7] << 8) | b[i + 8];
      if (!w || !h || w > PHOTO_SIDE || h > PHOTO_SIDE) return null;
      sized = true;
    }
    if (marker === 0xda) {
      // the picture itself runs from here to the end marker; anything after that is dropped
      let e = b.length - 2;
      while (e >= end && !(b[e] === 0xff && b[e + 1] === 0xd9)) e--;
      if (!sized || e < end) return null;
      keep.push(b.subarray(i, e + 2));
      const out = new Uint8Array(keep.reduce((n, p) => n + p.length, 0));
      let at = 0;
      for (const p of keep) { out.set(p, at); at += p.length; }
      return out;
    }
    if (!isMetadata(marker)) keep.push(b.subarray(i, end));
    i = end;
  }
  return null;
}

/** Deletes a stored file. A failure only leaves a private file behind, so it never fails the request. */
export async function dropPhoto(s: Store, path: string): Promise<void> {
  await s.removePhoto(path).catch(e => console.error('photo not deleted', path, e));
}

/** PATCH /api/cooks/:id: sets or replaces the photo of the player's own cook (null removes it). */
export async function setPhoto(s: Store, uid: string, id: string, file: Uint8Array | null): Promise<Result> {
  if (!UUID.test(id)) return err(404, 'no such cook');
  const cook = (await s.cooks(uid)).find(c => c.id === id);
  if (!cook) return err(404, 'no such cook');
  let path: string | null = null;
  if (file) {
    if (!isOpen('photos', levelFor((await s.progress(uid))?.xp ?? 0).level)) return err(409, 'your level does not open photos yet');
    if (file.length > PHOTO_BYTES) return err(413, 'that photo is too big');
    const clean = cleanJpeg(file);
    if (!clean) return err(400, `expected a JPEG of at most ${PHOTO_SIDE} pixels a side`);
    path = `${uid}/${cook.id}/${crypto.randomUUID()}.jpg`;
    await s.putPhoto(path, clean);
  }
  let saved = false;
  try {
    saved = await s.setCookPhoto(uid, cook.id, cook.photo, path);
  } finally {
    if (!saved && path) await dropPhoto(s, path);
  }
  // the cook was deleted, or its photo changed, while this one was being stored
  if (!saved) return err(409, 'that cook just changed; try again');
  if (cook.photo) await dropPhoto(s, cook.photo);
  return { status: 200, body: { photo: path } };
}
