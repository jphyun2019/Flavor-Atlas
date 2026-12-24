// Every AI call goes through runAi: it checks the switches and caps, writes the ledger row before
// the call (so abandoning a request still uses the allowance), prices the tokens afterwards, and
// refunds the player's allowance (not the money) when the call fails.
// Spec: docs/superpowers/specs/2026-12-17-cook-logging-and-ai-checks-design.md, "Security and cost caps".
import Anthropic from '@anthropic-ai/sdk';
import type { AiKind, Store } from './store.js';

export type { AiKind };

export type AiContent =
  | { type: 'text'; text: string }
  | { type: 'image'; png: Uint8Array }
  | { type: 'photo'; jpeg: Uint8Array };

export interface AiRequest {
  model: string;
  system: string;
  content: AiContent[];
  /** JSON schema the answer must follow, or null to take plain JSON text (the sprite step vocabulary
   *  compiles to a grammar the API refuses as too large, so sprites are checked by validSteps instead). */
  schema: Record<string, unknown> | null;
  maxTokens: number;
  effort?: 'low' | 'medium' | 'high';
}

export interface AiResponse { json: unknown; inputTokens: number; outputTokens: number; cacheReadTokens: number; model: string }
export interface Model { call(req: AiRequest): Promise<AiResponse> }

/** Per player, per rolling 24 hours (Jonny, 2026-12-17). Kinds not listed have no per-player limit. */
export const PLAYER_LIMIT: Partial<Record<AiKind, number>> = { check: 3, sprite: 5, photo: 40 };
/** Sprite sets stop at this share of either cap so the cheap dish checks keep working. */
const SPRITE_SHARE = 0.8;

/** Dollars per million tokens: input, output, cache read. Unknown models are priced as the dearest. */
const PRICES: Record<string, [number, number, number]> = {
  'claude-opus-5-6': [4, 20, 0.2],
  'claude-opus-5-5': [4, 20, 0.2],
  'claude-sonnet-5-5': [2, 10, 0.1],
  'claude-haiku-5-5': [0.1, 0.5, 0.01],
  'claude-opus-5': [5, 25, 0.5],
  'claude-opus-4-8': [5, 25, 0.5],
  'claude-sonnet-5': [2, 10, 0.2],
};
const DEAREST: [number, number, number] = [10, 50, 1];

/** Cost in micro-dollars ($1 = 1,000,000). */
export function costMicros(model: string, inTok: number, outTok: number, cacheRead: number): number {
  const [i, o, c] = PRICES[model] ?? DEAREST;
  return Math.round(inTok * i + outTok * o + cacheRead * c);
}

const usd = (name: string, dflt: number) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v >= 0 && process.env[name] !== '' && process.env[name] !== undefined ? v : dflt;
};

export type Refusal = 'player_limit' | 'budget' | 'off';

/** A call that has not finished after this long was killed (functions stop at 300 s); it is refunded. */
const STALE_MS = 6 * 60_000;
/** What a cook photo costs at most: 1600 pixels a side at one token per 750 pixels, with room to spare. */
const PHOTO_TOKENS = 5000;
/** Input tokens of a request, estimated on the high side: text at 3 characters a token, images by size. */
export function estimateInput(req: AiRequest): number {
  let n = Math.ceil(req.system.length / 3);
  for (const c of req.content) {
    if (c.type === 'text') n += Math.ceil(c.text.length / 3);
    else if (c.type === 'photo') n += PHOTO_TOKENS;
    else {
      // PNG width and height sit at bytes 16 to 23; the API counts about one token per 750 pixels
      const dv = new DataView(c.png.buffer, c.png.byteOffset, c.png.byteLength);
      n += c.png.byteLength >= 24 ? Math.ceil((dv.getUint32(16) * dv.getUint32(20)) / 750) + 100 : 1600;
    }
  }
  return n;
}

/** `mine`: the caller's own call is already in the ledger (reserved), so it may meet but not pass the limits. */
export async function allowance(s: Store, player: string, kind: AiKind, now: string, admin: boolean, mine = false): Promise<'ok' | Refusal> {
  if (process.env.AI_ENABLED === '0') return 'off';
  const limit = PLAYER_LIMIT[kind];
  if (!admin && limit !== undefined) {
    const since = new Date(Date.parse(now) - 24 * 3600_000).toISOString();
    const n = await s.aiCount(player, kind, since, new Date(Date.parse(now) - STALE_MS).toISOString());
    if (mine ? n > limit : n >= limit) return 'player_limit';
  }
  const d = new Date(now);
  const day = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())).toISOString();
  const month = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
  // sprite sets, their redraws and their extra calls ('fix') all stop at the sprite share
  const share = kind === 'sprite' || kind === 'redraw' || kind === 'fix' ? SPRITE_SHARE : 1;
  const [daySpent, monthSpent] = await Promise.all([s.aiSpend(day), s.aiSpend(month)]);
  const over = (spent: number, cap: number) => (mine ? spent > cap : spent >= cap);
  if (over(daySpent, usd('AI_DAILY_USD', 2) * 1e6 * share) || over(monthSpent, usd('AI_MONTHLY_USD', 10) * 1e6 * share)) return 'budget';
  return 'ok';
}

/** What a player has left today of a limited kind: a count, or null when unlimited (admins). 0 when closed. */
export async function aiLeft(s: Store, player: string, kind: AiKind, now: string, admin: boolean): Promise<number | null> {
  const a = await allowance(s, player, kind, now, admin);
  if (a === 'off' || a === 'budget') return 0;
  const limit = PLAYER_LIMIT[kind];
  if (admin || limit === undefined) return null;
  if (a === 'player_limit') return 0;
  const since = new Date(Date.parse(now) - 24 * 3600_000).toISOString();
  return Math.max(0, limit - (await s.aiCount(player, kind, since, new Date(Date.parse(now) - STALE_MS).toISOString())));
}

export interface RunOpts<T> {
  player: string;
  kind: AiKind;
  dish?: string | null;
  admin: boolean;
  now: string;
  req: AiRequest;
  /** Checks the answer; null marks the call failed. */
  parse: (j: unknown) => T | null;
}

/**
 * Takes one unit of a player's allowance (a sprite set, say) before any model call is made: a ledger
 * row of this kind that costs nothing itself, checked again once written so parallel requests cannot
 * pass the limit together. Finish it with `finishUnit`: delivered counts it, otherwise it is refunded.
 */
export async function reserveUnit(s: Store, o: { player: string; kind: AiKind; dish?: string | null; model: string; now: string; admin: boolean }): Promise<{ ok: true; id: string } | { ok: false; reason: Refusal }> {
  const a = await allowance(s, o.player, o.kind, o.now, o.admin);
  if (a !== 'ok') return { ok: false, reason: a };
  const id = await s.aiStart({ player: o.player, kind: o.kind, dish: o.dish ?? null, model: o.model, startedAt: o.now, reserveMicros: 0 });
  const again = await allowance(s, o.player, o.kind, o.now, o.admin, true);
  if (again !== 'ok') { await finishUnit(s, id, false); return { ok: false, reason: again }; }
  return { ok: true, id };
}

export async function finishUnit(s: Store, id: string, delivered: boolean): Promise<void> {
  await s.aiFinish(id, { inputTokens: 0, outputTokens: 0, costMicros: 0, ok: delivered, finishedAt: new Date().toISOString() });
}

export async function runAi<T>(s: Store, m: Model, o: RunOpts<T>): Promise<{ ok: true; value: T } | { ok: false; reason: Refusal | 'failed' }> {
  const a = await allowance(s, o.player, o.kind, o.now, o.admin);
  if (a !== 'ok') return { ok: false, reason: a };
  // Reserve the worst case first, then check again with the reservation counted: parallel requests
  // all see each other's rows, so together they cannot pass a limit (some may be refused early).
  const reserveMicros = costMicros(o.req.model, estimateInput(o.req), o.req.maxTokens, 0);
  const id = await s.aiStart({ player: o.player, kind: o.kind, dish: o.dish ?? null, model: o.req.model, startedAt: o.now, reserveMicros });
  const again = await allowance(s, o.player, o.kind, o.now, o.admin, true);
  if (again !== 'ok') {
    await s.aiFinish(id, { inputTokens: 0, outputTokens: 0, costMicros: 0, ok: false, finishedAt: new Date().toISOString() });
    return { ok: false, reason: again };
  }
  let res: AiResponse;
  try {
    res = await m.call(o.req);
  } catch (e) {
    console.warn('ai call failed', o.kind, e instanceof Error ? e.message : e);
    // a timed-out call may still be billed, so it keeps its reserved cost; other failures cost nothing
    const timedOut = e instanceof Error && /timeout|timed out/i.test(`${e.name} ${e.message}`);
    await s.aiFinish(id, { inputTokens: 0, outputTokens: 0, costMicros: timedOut ? reserveMicros : 0, ok: false, finishedAt: new Date().toISOString() });
    return { ok: false, reason: 'failed' };
  }
  let value: T | null = null;
  try { value = o.parse(res.json); } catch { value = null; }
  await s.aiFinish(id, {
    inputTokens: res.inputTokens + res.cacheReadTokens, outputTokens: res.outputTokens,
    costMicros: costMicros(res.model, res.inputTokens, res.outputTokens, res.cacheReadTokens), ok: value !== null,
    finishedAt: new Date().toISOString(),
  });
  return value === null ? { ok: false, reason: 'failed' } : { ok: true, value };
}

/** The JSON object in a plain-text answer: drops a code fence or any words around it. */
export function jsonPart(text: string): string {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  return a >= 0 && b > a ? text.slice(a, b + 1) : text;
}

/** The real model: structured JSON output, adaptive thinking, server-side fallback on refusals. */
export function anthropicModel(apiKey = process.env.ANTHROPIC_API_KEY): Model {
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set');
  // 100 s per call and one retry at most, so a sprite set (up to three calls) ends inside 300 s
  const client = new Anthropic({ apiKey, maxRetries: 0, timeout: 100_000 });
  return {
    async call(req) {
      const content = req.content.map(c => c.type === 'text'
        ? { type: 'text' as const, text: c.text }
        : { type: 'image' as const, source: { type: 'base64' as const, media_type: c.type === 'photo' ? 'image/jpeg' as const : 'image/png' as const, data: Buffer.from(c.type === 'photo' ? c.jpeg : c.png).toString('base64') } });
      const msg = await client.beta.messages.stream({
        model: req.model,
        max_tokens: req.maxTokens,
        // Haiku has no server-side fallback: a refusal there ends the call, which counts as failed
        ...(req.model.startsWith('claude-haiku') ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }),
        thinking: { type: 'adaptive' },
        output_config: { effort: req.effort ?? 'medium', ...(req.schema ? { format: { type: 'json_schema' as const, schema: req.schema } } : {}) },
        system: [{ type: 'text', text: req.system, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content }],
      }).finalMessage();
      const u = msg.usage;
      const base = {
      // cache writes cost 1.25x input; folded in so the ledger prices them
      inputTokens: u.input_tokens + Math.ceil(1.25 * (u.cache_creation_input_tokens ?? 0)), outputTokens: u.output_tokens, cacheReadTokens: u.cache_read_input_tokens ?? 0, model: msg.model };
      if (msg.stop_reason !== 'end_turn') return { ...base, json: null };
      const text = msg.content.flatMap(b => (b.type === 'text' ? [b.text] : [])).join('');
      let json: unknown = null;
      try { json = JSON.parse(req.schema ? text : jsonPart(text)); } catch { json = null; }
      return { ...base, json };
    },
  };
}
