// Sprite spike: draws real AI sprite options for a few dishes and writes contact sheets.
//   ANTHROPIC_API_KEY=... npx --prefix web vite-node tools/sprite_spike.ts kimchi_jjigae japchae pho pad_thai tacos_al_pastor
// Output: build/spike/<dish>.png (the options, then the dish's nearest hand sprites, at 8x) and
// a time, token and cost line per AI call. Uses an in-memory store, so nothing is saved anywhere.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { anthropicModel } from '../web/api/_lib/ai.js';
import { memStore } from '../web/api/_lib/memStore.js';
import { encodePng } from '../web/api/_lib/png.js';
import { gridOf, spriteDraft } from '../web/api/_lib/spriteGen.js';
import { seedOf } from '../web/src/sprite/engine.js';
import { DA } from '../web/src/sprite/hand.js';
import { drawSteps } from '../web/src/sprite/steps.js';
import type { Step } from '../web/src/sprite/types.js';

const ids = process.argv.slice(2);
if (!ids.length) throw new Error('name some dish ids');
const dex = JSON.parse(readFileSync(new URL('../web/src/generated/dex.json', import.meta.url), 'utf8')) as { cuisines: Record<string, { dishes: string[][] }> };
const flavors = new Map<string, string[]>();
for (const d of JSON.parse(readFileSync(new URL('../data/cuisine_data.json', import.meta.url), 'utf8')).dishes as { id: string; flavors?: string[] }[]) flavors.set(d.id, d.flavors ?? []);
const seen = new Set<string>();
const dishes = Object.entries(dex.cuisines).flatMap(([cid, c]) => c.dishes.filter(([id]) => !seen.has(id) && seen.add(id)).map(([id, name, native, roman, , category]) => ({
  id, name, cuisines: [cid], ingredients: flavors.get(id) ?? [], status: 'live' as const, source: 'research' as const, addedBy: null,
  native: native || null, roman: roman || null, category, sprite: id in DA ? { v: 0 as const, handmade: true as const } : null,
})));
const s = memStore({ dishes });
const m = anthropicModel();
const P = '00000000-0000-4000-8000-000000000001';
mkdirSync('build/spike', { recursive: true });
for (const id of ids) {
  const t0 = Date.now();
  const r = await spriteDraft(s, m, P, { dish: id }, new Date().toISOString(), true);
  const secs = ((Date.now() - t0) / 1000).toFixed(0);
  if (r.status !== 200) { console.log(id, r.status, JSON.stringify(r.body)); continue; }
  const opts = (r.body as { options: Step[][] }).options;
  const d = dishes.find(x => x.id === id)!;
  const near = dishes.filter(x => x.sprite && x.cuisines[0] === d.cuisines[0]).slice(0, 3).map(x => gridOf(x)!);
  writeFileSync(`build/spike/${id}.png`, encodePng([...opts.map(o => drawSteps(o, seedOf(id))), ...near], 8, 24, '#f3ead6'));
  writeFileSync(`build/spike/${id}.json`, JSON.stringify(opts, null, 1));
  console.log(id, `${opts.length} options, ${secs}s`);
}
let total = 0;
for (const a of s.aiRows) {
  total += a.costMicros ?? 0;
  console.log(a.kind, a.dish, `in ${a.inputTokens} out ${a.outputTokens}`, `$${((a.costMicros ?? 0) / 1e6).toFixed(3)}`, a.ok ? '' : 'FAILED');
}
console.log(`total $${(total / 1e6).toFixed(3)}`);
