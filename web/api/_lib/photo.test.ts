import { describe, expect, it } from 'vitest';
import { deleteCook, postCook } from './handlers.js';
import { memStore } from './memStore.js';
import { veteran } from './veteran.js';
import { PHOTO_BYTES, cleanJpeg, setPhoto } from './photo.js';

const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b';
const NOW = '2026-12-16T20:00:00.000Z', AT = '2026-12-16T14:00:00-05:00';
const seg = (marker: number, data: number[]) => [0xff, marker, (data.length + 2) >> 8, (data.length + 2) & 255, ...data];
const text = (s: string) => [...s].map(c => c.charCodeAt(0));
const JFIF = seg(0xe0, text('JFIF\0')), EXIF = seg(0xe1, text('Exif\0\0GPS 33.7'));
const frame = (w: number, h: number) => seg(0xc0, [8, h >> 8, h & 255, w >> 8, w & 255, 1, 1, 0x11, 0]);
const SCAN = [...seg(0xda, [1, 1, 0, 0, 63, 0]), 1, 2, 0xff, 0, 3];
const EOI = [0xff, 0xd9];
const jpeg = (...parts: number[][]) => Uint8Array.from([0xff, 0xd8, ...parts.flat()]);
const GOOD = jpeg(JFIF, frame(1600, 1200), SCAN, EOI);

describe('cleanJpeg', () => {
  it('keeps the picture and cuts metadata, comments and anything after the end', () => {
    expect(cleanJpeg(GOOD)).toEqual(GOOD);
    expect(cleanJpeg(jpeg(JFIF, EXIF, seg(0xfe, text('hi')), frame(1600, 1200), SCAN, EOI, text('extra')))).toEqual(GOOD);
  });
  it('refuses other files, broken JPEGs and huge pictures', () => {
    for (const bad of [new Uint8Array(), Uint8Array.from(text('<svg></svg>')), Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]),
      jpeg(JFIF), jpeg(JFIF, SCAN, EOI), jpeg(frame(100, 100), SCAN), jpeg(frame(4000, 100), SCAN, EOI), jpeg(frame(0, 100), SCAN, EOI),
      GOOD.subarray(0, 12), jpeg([0xff, 0xe0, 0, 0])]) expect(cleanJpeg(bad)).toBeNull();
  });
});

describe('setPhoto', () => {
  const start = async () => {
    const s = await veteran(A);
    const r = await postCook(s, A, { dish: 'bulgogi', at: AT, clientId: crypto.randomUUID() }, NOW);
    return { s, id: (r.body as { cook: { id: string } }).cook.id };
  };
  it('stores a photo under the player and the cook, replaces it and removes it', async () => {
    const { s, id } = await start();
    const first = (await setPhoto(s, A, id, GOOD)).body as { photo: string };
    expect(first.photo.startsWith(`${A}/${id}/`)).toBe(true);
    expect((await s.cooks(A))[0].photo).toBe(first.photo);
    const second = (await setPhoto(s, A, id, GOOD)).body as { photo: string };
    expect([...s.photos.keys()]).toEqual([second.photo]);
    expect((await setPhoto(s, A, id, null)).body).toEqual({ photo: null });
    expect(s.photos.size).toBe(0);
    expect((await s.cooks(A))[0].photo).toBeNull();
  });
  it('refuses another player\'s cook, unknown cooks and bad files, and stores nothing', async () => {
    const { s, id } = await start();
    expect((await setPhoto(s, B, id, GOOD)).status).toBe(404);
    expect((await setPhoto(s, A, 'junk', GOOD)).status).toBe(404);
    expect((await setPhoto(s, A, id, Uint8Array.from([1, 2, 3]))).status).toBe(400);
    expect((await setPhoto(s, A, id, new Uint8Array(PHOTO_BYTES + 1))).status).toBe(413);
    expect(s.photos.size).toBe(0);
  });
  it('deletes the file with its cook', async () => {
    const { s, id } = await start();
    await setPhoto(s, A, id, GOOD);
    expect((await deleteCook(s, A, id, NOW)).status).toBe(200);
    expect(s.photos.size).toBe(0);
  });
  it('drops the new file when the cook is deleted while it uploads', async () => {
    const { s, id } = await start();
    const put = s.putPhoto;
    s.putPhoto = async (p, b) => { await put(p, b); await s.deleteCook(A, id); };
    expect((await setPhoto(s, A, id, GOOD)).status).toBe(409);
    expect(s.photos.size).toBe(0);
  });
  it('still answers when an old file cannot be deleted', async () => {
    const { s, id } = await start();
    await setPhoto(s, A, id, GOOD);
    s.removePhoto = async () => { throw new Error('down'); };
    expect((await setPhoto(s, A, id, null)).status).toBe(200);
  });
});
