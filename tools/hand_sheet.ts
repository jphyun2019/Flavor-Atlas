// Renders the hand-drawn sprite drafts next to existing hand sprites at 8x:
//   npx --prefix web vite-node tools/hand_sheet.ts  ->  build/hand/<dish>.png and build/hand/all.png
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../web/api/_lib/png.js';
import { G, outline, rng, seedOf, type Grid } from '../web/src/sprite/engine.js';
import { HAND_DRAFTS } from '../web/src/sprite/drafts.js';
import { DA } from '../web/src/sprite/hand.js';
import { drawSteps } from '../web/src/sprite/steps.js';

type Fn = (g: Grid, R: () => number) => void;
const hand = (id: string) => { const g = G(); ((DA as Record<string, Fn>)[id])(g, rng(seedOf(id))); return outline(g); };
const NEAR: Record<string, string[]> = {
  kimchi_jjigae: ['sundubu_jjigae', 'doenjang_jjigae'], japchae: ['bulgogi', 'yakisoba'], pho: ['wonton_noodle_soup', 'bun_cha'],
  pad_thai: ['yakisoba', 'shrimp_scampi'], tacos_al_pastor: ['pork_chive_dumplings', 'pajeon'],
};
mkdirSync('build/hand', { recursive: true });
const all = Object.entries(HAND_DRAFTS).map(([id, st]) => drawSteps(st, seedOf(id)));
for (const [id, st] of Object.entries(HAND_DRAFTS)) {
  writeFileSync(`build/hand/${id}.png`, encodePng([drawSteps(st, seedOf(id)), ...(NEAR[id] ?? []).map(hand)], 8, 24, '#f3ead6'));
}
writeFileSync('build/hand/all.png', encodePng(all, 8, 24, '#f3ead6'));
console.log('build/hand/', Object.keys(HAND_DRAFTS).join(', '));
