import { describe, expect, it } from 'vitest';
import { createClient } from '@supabase/supabase-js';
import type { ProgressRow } from './store.js';
import { check, checkWrite, dish, supabaseStore } from './supabaseStore.js';

describe('dish rows', () => {
  it('reads a hand-drawn dish as having its sprite, so a repeat cook never asks for a new one', () => {
    expect(dish({ id: 'budae_jjigae', name: 'Budae jjigae', cuisines: ['korean'], ingredients: [], sprite: null }).sprite).toEqual({ v: 0, handmade: true });
    expect(dish({ id: 'dakgalbi', name: 'Dakgalbi', cuisines: ['korean'], ingredients: [], sprite: null }).sprite).toBeNull();
  });
});
describe('result checks', () => {
  it('lets writes that return no rows through', () => {
    expect(() => checkWrite({ data: null, error: null })).not.toThrow();
    expect(() => checkWrite({ data: null, error: { message: 'boom' } })).toThrow('boom');
  });
  it('requires data for reads', () => {
    expect(check({ data: [1], error: null })).toEqual([1]);
    expect(() => check({ data: null, error: null })).toThrow();
  });
});
describe('saving over a save', () => {
  const ROW: ProgressRow = { player: 'p', xp: 1, level: 1, gold: 0, cuisines: {}, ingredients: {}, dishes: {}, quests: [], shop: [], courses: [], awards: [], rulesVersion: 1, updatedAt: '2026-12-23T20:00:00.001Z' };
  const run = async (was: string | null, status: number, answer: unknown) => {
    const asked: { method: string; url: URL }[] = [];
    const db = createClient('https://db.test', 'key', { auth: { persistSession: false }, global: { fetch: async (url, init) => {
      asked.push({ method: init!.method!, url: new URL(String(url)) });
      return new Response(answer === null ? null : JSON.stringify(answer), { status });
    } } });
    return { saved: await supabaseStore(db).saveProgress(ROW, was), ...asked[0] };
  };
  it('asks for the row it read, and says when another request was first', async () => {
    const was = '2026-12-23T20:00:00.12+00:00', r = await run(was, 200, [{ player: 'p' }]);
    expect(r).toMatchObject({ saved: true, method: 'PATCH' });
    expect(r.url.searchParams.get('updated_at')).toBe(`eq.${was}`);
    expect((await run(was, 200, [])).saved).toBe(false);
  });
  it('makes the first save once', async () => {
    expect(await run(null, 201, null)).toMatchObject({ saved: true, method: 'POST' });
    expect((await run(null, 409, { code: '23505', message: 'duplicate key' })).saved).toBe(false);
    await expect(run(null, 500, { code: 'XX000', message: 'boom' })).rejects.toThrow('boom');
  });
});
