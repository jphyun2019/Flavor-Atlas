import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { allowance, costMicros, jsonPart, runAi, type AiRequest, type Model } from './ai.js';
import { memStore } from './memStore.js';

const P = '00000000-0000-4000-8000-00000000000a';
const NOW = '2026-12-17T12:00:00.000Z';
const REQ: AiRequest = { model: 'claude-opus-5-5', system: 's', content: [{ type: 'text', text: 'x' }], schema: {}, maxTokens: 1000 };
const fake = (json: unknown = { ok: 1 }, tokens = [1000, 1000]): Model & { calls: number } => {
  const m = { calls: 0, async call() { m.calls++; return { json, inputTokens: tokens[0], outputTokens: tokens[1], cacheReadTokens: 0, model: 'claude-opus-5-5' }; } };
  return m;
};
const throwing: Model = { async call() { throw new Error('overloaded'); } };
const opts = (over = {}) => ({ player: P, kind: 'sprite' as const, admin: false, now: NOW, req: REQ, parse: (j: unknown) => j, ...over });

describe('AI caps', () => {
  const env = { ...process.env };
  beforeEach(() => { delete process.env.AI_ENABLED; delete process.env.AI_DAILY_USD; delete process.env.AI_MONTHLY_USD; });
  afterEach(() => { process.env = { ...env }; });

  it('takes the JSON object out of a plain-text answer', () => {
    expect(JSON.parse(jsonPart('```json\n{"options": []}\n```'))).toEqual({ options: [] });
    expect(JSON.parse(jsonPart('{"a": {"b": 1}}'))).toEqual({ a: { b: 1 } });
  });
  it('prices tokens', () => {
    expect(costMicros('claude-opus-5-5', 1e6, 1e6, 0)).toBe(24_000_000);
    expect(costMicros('claude-opus-5-6', 1e6, 1e6, 1e6)).toBe(24_200_000);
    expect(costMicros('claude-sonnet-5-5', 1e6, 0, 1e6)).toBe(2_100_000);
  });
  it('allows 5 sprite sets a day, then player_limit', async () => {
    const s = memStore(), m = fake();
    for (let i = 0; i < 5; i++) expect((await runAi(s, m, opts())).ok).toBe(true);
    expect(await runAi(s, m, opts())).toEqual({ ok: false, reason: 'player_limit' });
    expect(m.calls).toBe(5);
    expect(await allowance(s, P, 'sprite', '2026-12-18T12:00:01.000Z', false)).toBe('ok');
  });
  it('stops sprites at 80% of the daily cap while checks still run', async () => {
    const s = memStore();
    const id = await s.aiStart({ player: null, kind: 'check', dish: null, model: 'm', startedAt: '2026-12-17T01:00:00.000Z' });
    await s.aiFinish(id, { inputTokens: 0, outputTokens: 0, costMicros: 1_600_000, ok: true, finishedAt: NOW });
    expect(await allowance(s, P, 'sprite', NOW, false)).toBe('budget');
    expect(await allowance(s, P, 'check', NOW, false)).toBe('ok');
    expect(await allowance(s, P, 'sprite', '2026-12-18T00:00:01.000Z', false)).toBe('ok');
  });
  it('stops everything at the monthly cap', async () => {
    const s = memStore();
    const id = await s.aiStart({ player: null, kind: 'check', dish: null, model: 'm', startedAt: '2026-12-02T01:00:00.000Z' });
    await s.aiFinish(id, { inputTokens: 0, outputTokens: 0, costMicros: 10_000_000, ok: true, finishedAt: NOW });
    expect(await allowance(s, P, 'check', NOW, false)).toBe('budget');
    expect(await allowance(s, P, 'check', '2027-01-01T00:00:00.000Z', false)).toBe('ok');
  });
  it('AI_ENABLED=0 turns it off', async () => {
    process.env.AI_ENABLED = '0';
    expect(await allowance(memStore(), P, 'check', NOW, true)).toBe('off');
  });
  it('a failed call is refunded from the allowance but its cost counts', async () => {
    const s = memStore();
    for (let i = 0; i < 5; i++) expect(await runAi(s, throwing, opts())).toEqual({ ok: false, reason: 'failed' });
    expect(await runAi(s, fake(null), opts())).toEqual({ ok: false, reason: 'failed' });
    expect(await allowance(s, P, 'sprite', NOW, false)).toBe('ok');
    expect(await s.aiSpend('2026-12-17T00:00:00.000Z')).toBe(24_000);
  });
  it('admin redraws skip the player limit but not the $ cap', async () => {
    const s = memStore(), m = fake();
    for (let i = 0; i < 7; i++) expect((await runAi(s, m, opts({ kind: 'redraw', admin: true }))).ok).toBe(true);
    process.env.AI_DAILY_USD = '0.1';
    expect(await runAi(s, m, opts({ kind: 'redraw', admin: true }))).toEqual({ ok: false, reason: 'budget' });
  });
  it('fix calls skip the player limit and use the full cap', async () => {
    const s = memStore(), m = fake();
    for (let i = 0; i < 5; i++) await runAi(s, m, opts());
    expect((await runAi(s, m, opts({ kind: 'fix' }))).ok).toBe(true);
  });
  it('holds the player limit under parallel requests', async () => {
    const s = memStore(), m = fake();
    await Promise.all(Array.from({ length: 8 }, () => runAi(s, m, opts())));
    expect(m.calls).toBeLessThanOrEqual(5);
  });
  it('holds the $ cap under parallel requests by reserving the worst case at start', async () => {
    const s = memStore(), m = fake();
    // REQ: 1000 output tokens; the reservation also prices 40k input. 30 parallel admin calls would pass a read-only check.
    process.env.AI_DAILY_USD = '0.5';
    await Promise.all(Array.from({ length: 30 }, () => runAi(s, m, opts({ admin: true, kind: 'redraw' }))));
    const reserved = costMicros('claude-opus-5-5', 40_000, 1000, 0);
    expect(m.calls * reserved).toBeLessThanOrEqual(0.5e6 * 0.8 + reserved);
  });
  it('a call that never finished (function killed) stops counting toward the allowance after 6 minutes, but keeps its reserved cost', async () => {
    const s = memStore();
    for (let i = 0; i < 5; i++) await s.aiStart({ player: P, kind: 'sprite', dish: null, model: 'claude-opus-5-5', startedAt: '2026-12-17T11:00:00.000Z', reserveMicros: 100 });
    expect(await allowance(s, P, 'sprite', NOW, false)).toBe('ok');
    expect(await s.aiSpend('2026-12-17T00:00:00.000Z')).toBe(500);
  });
});

