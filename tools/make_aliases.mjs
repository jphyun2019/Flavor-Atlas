// Builds data/aliases.json: other names players may type for each listed dish (English
// descriptions, common spellings, regional names), up to 10 each, with one Message Batch on
// Claude Sonnet 5.5 (half price). Jonny spot-checks the file before it ships.
//   ANTHROPIC_API_KEY=... node tools/make_aliases.mjs            start a batch, wait, write the file
//   ANTHROPIC_API_KEY=... node tools/make_aliases.mjs <batch id> collect an earlier batch
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../web/package.json', import.meta.url));
const Anthropic = require('@anthropic-ai/sdk').default;
const ROOT = new URL('..', import.meta.url);
const dex = JSON.parse(readFileSync(new URL('web/src/generated/dex.json', ROOT), 'utf8'));
const MODEL = 'claude-sonnet-5-5', CHUNK = 50, MAX = 10;

const norm = s => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const dishes = [];
const seen = new Set();
for (const [cid, c] of Object.entries(dex.cuisines)) for (const [id, name, native, roman, , category] of c.dishes) {
  if (seen.has(id)) continue;
  seen.add(id);
  dishes.push({ id, name, native, roman, category, cuisine: cid });
}
// names that already belong to some dish: an alias equal to another dish's name would mislead search
const owner = new Map();
for (const d of dishes) for (const n of [d.name, d.roman]) if (n) owner.set(norm(n), d.id);

const SYSTEM = `You list the other names people type when they mean a dish, for a cooking game's search box.
For each dish give up to ${MAX} aliases: common English descriptions ("spicy soft tofu stew"), other spellings and romanizations ("soondubu"), shortened names people actually use, and names from neighbouring regions for the same dish. Lower case. No translations of single ingredients, no names that mean a different, distinct dish, no marketing words. If you are unsure of an alias, leave it out. Return every dish id you were given.`;
const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['dishes'],
  properties: {
    dishes: {
      type: 'array',
      items: { type: 'object', additionalProperties: false, required: ['id', 'aliases'], properties: { id: { type: 'string' }, aliases: { type: 'array', items: { type: 'string' } } } },
    },
  },
};

const client = new Anthropic();
let batchId = process.argv[2];
if (!batchId) {
  const requests = [];
  for (let i = 0; i < dishes.length; i += CHUNK) {
    const part = dishes.slice(i, i + CHUNK).map(d => `${d.id}: ${d.name}${d.native ? ` (${d.native}${d.roman ? `, ${d.roman}` : ''})` : ''}, ${d.cuisine.replace(/_/g, ' ')} ${d.category}`);
    requests.push({
      custom_id: `aliases-${i / CHUNK}`,
      params: {
        model: MODEL, max_tokens: 16000, system: SYSTEM,
        output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
        messages: [{ role: 'user', content: part.join('\n') }],
      },
    });
  }
  const b = await client.messages.batches.create({ requests });
  batchId = b.id;
  console.log(`batch ${batchId}: ${requests.length} requests`);
}
for (;;) {
  const b = await client.messages.batches.retrieve(batchId);
  if (b.processing_status === 'ended') break;
  console.log(`${b.processing_status}: ${b.request_counts.processing} left`);
  await new Promise(r => setTimeout(r, 30_000));
}
const out = {};
let inTok = 0, outTok = 0, failed = 0;
for await (const r of await client.messages.batches.results(batchId)) {
  if (r.result.type !== 'succeeded') { failed++; console.log(r.custom_id, r.result.type); continue; }
  const m = r.result.message;
  inTok += m.usage.input_tokens; outTok += m.usage.output_tokens;
  const text = m.content.filter(b => b.type === 'text').map(b => b.text).join('');
  let json;
  try { json = JSON.parse(text); } catch { failed++; continue; }
  for (const { id, aliases } of json.dishes ?? []) {
    if (!seen.has(id) || !Array.isArray(aliases)) continue;
    const keep = [];
    for (const a of aliases) {
      const t = typeof a === 'string' ? a.trim().toLowerCase().replace(/\s+/g, ' ') : '';
      if (t.length < 2 || t.length > 60 || keep.includes(t)) continue;
      if (owner.has(norm(t))) continue; // the dish's own name, or another dish's
      keep.push(t);
      if (keep.length === MAX) break;
    }
    if (keep.length) out[id] = keep;
  }
}
const sorted = Object.fromEntries(Object.entries(out).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(new URL('data/aliases.json', ROOT), JSON.stringify(sorted, null, 1) + '\n');
// batch price: half of $2 in / $10 out per million tokens
console.log(`${Object.keys(sorted).length} of ${dishes.length} dishes have aliases; ${failed} requests failed; ` +
  `tokens in ${inTok} out ${outTok}, about $${((inTok * 1 + outTok * 5) / 1e6).toFixed(2)}`);
