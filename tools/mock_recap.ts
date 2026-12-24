// Pretend recaps for shots_recap.ts. Photos come from build/recap_photos/*.jpg with their plates in plates.json
// ({"file": [cx, cy, rx, ry]}), when there are any; without them every cook with a photo shows the mock's one.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import CD from '../data/cuisine_data.json';
import type { Plate, RecapCook, RecapData } from '../web/src/game/recap';
import type { PostDish } from '../web/src/game/publicPost';
import { EXAMPLES } from '../web/src/sprite/examples';

const DIR = 'build/recap_photos/', HOST = 'https://mock.supabase.test/storage/v1/object/sign/cook-photos/';
const files = existsSync(DIR) ? readdirSync(DIR).filter(f => f.endsWith('.jpg')).sort() : [];
const plates: Record<string, Plate> = existsSync(`${DIR}plates.json`) ? JSON.parse(readFileSync(`${DIR}plates.json`, 'utf8')) : {};
/** The file behind a pretend photo link, or null for the mock's own picture. */
export const recapPhoto = (path: string): Buffer | null => { const f = path.split('/').pop()!; return files.includes(f) ? readFileSync(DIR + f) : null; };

const own = (id: string): PostDish => { const d = CD.dishes.find(x => x.id === id)!; return { id, name: d.name, native: d.native, land: d.cuisine, flavors: d.flavors, sprite: { v: 0, handmade: true } }; };
const made = (id: string, name: string, native: string | null, land: string, flavors: string[], steps: string): PostDish => ({ id, name, native, land, flavors, sprite: { v: 1, steps: EXAMPLES[steps] } });
const DISHES: PostDish[] = [
  ...['doenjang_jjigae', 'bulgogi', 'miyeokguk', 'pajeon', 'sundubu_jjigae', 'galbitang'].map(own),
  made('pho_bo', 'Phở bò', 'Phở bò', 'vietnamese', ['fish_sauce', 'star_anise', 'ginger'], 'yakisoba'), made('gaeng_phet', 'Red curry', 'แกงเผ็ด', 'thai', ['red_curry_paste', 'coconut_milk', 'fish_sauce', 'palm_sugar', 'thai_basil'], 'gaeng_phet'),
  made('katsudon', 'Katsudon', 'カツ丼', 'japanese', ['dashi', 'mirin', 'soy_sauce'], 'yakisoba'), made('carbonara', 'Spaghetti alla carbonara', 'Spaghetti alla carbonara', 'italian', ['parmesan', 'black_pepper'], 'carbonara'),
  made('lo_mein', 'Lo mein', '撈麵', 'cantonese', ['oyster_sauce', 'soy_sauce', 'sesame_oil'], 'yakisoba'), made('tacos_al_pastor', 'Tacos al pastor', 'Tacos al pastor', 'mexican', ['cumin', 'lime'], 'bulgogi'),
  made('jollof', 'Jollof rice', null, 'nigerian', ['tomato', 'thyme'], 'gaeng_phet'), made('ceviche', 'Ceviche', 'Ceviche', 'peruvian', ['lime', 'cilantro'], 'pajeon'),
];
const rnd = (n: number) => { const v = Math.sin(n * 91.7) * 43758.5453; return v - Math.floor(v); };
/** plain: no photos; few: three cooks of two dishes; busy: a full month, two of them private; year: a year of cooks. */
export type RecapKind = 'plain' | 'few' | 'busy' | 'year';
export const PERIOD: Record<RecapKind, string> = { plain: '2026-10', few: '2026-09', busy: '2026-11', year: '2027' };
export function recapData(kind: RecapKind): RecapData {
  const period = PERIOD[kind], year = kind === 'year', n = { plain: 9, few: 3, busy: 27, year: 160 }[kind], cooks: RecapCook[] = [];
  for (let i = 0; i < n; i++) {
    const at = kind === 'few' ? [9, 9, 1][i] : kind === 'plain' ? [7, 6, 7, 8, 7, 1, 9, 10, 0][i] : i < 14 ? [0, 6, 0, 8, 7, 1, 9, 10, 0, 7, 2, 8, 9, 3][i] : Math.floor(rnd(i) ** 1.6 * DISHES.length), t = Math.floor(((i + rnd(i + 0.5) * 0.8) / n) * (year ? 336 : 28));
    const day = year ? `${period}-${String(Math.floor(t / 28) + 1).padStart(2, '0')}-${String((t % 28) + 1).padStart(2, '0')}` : `${period}-${String(t + 1).padStart(2, '0')}`, photo = kind !== 'plain' && (kind === 'few' || i % 4 !== 3), f = files[i % (files.length || 1)];
    cooks.push({ id: `r${i}`, dish: DISHES[at].id, day, private: kind === 'busy' && (i === 5 || i === 12), photo: photo ? `${HOST}${f ?? 'x.jpg'}?token=t` : null, plate: photo && f ? plates[f] ?? null : null, likes: i % 5 === 0 ? (i * 7) % 11 : 0 });
  }
  const seen = new Map<string, number>(), marks: RecapData['marks'] = [], landOf = (id: string) => DISHES.find(d => d.id === id)!.land;
  for (const c of cooks) { const land = landOf(c.dish), k = (seen.get(land) ?? 0) + 1; seen.set(land, k); if (k === 1) marks.push({ cook: c.id, land, stars: null }, { cook: c.id, land, stars: 1 }); if (k % 5 === 0 && k < 25) marks.push({ cook: c.id, land, stars: 1 + k / 5 }); }
  const chefs = ['Mina', 'Theo', 'Ana Lucía Fernández', 'Ravi', 'Bo', 'Emi', 'Kofi'];
  return {
    period, cooks, marks, dishes: Object.fromEntries(DISHES.filter(d => cooks.some(c => c.dish === d.id)).map(d => [d.id, d])), stars: Object.fromEntries([...seen].map(([land, k]) => [land, Math.min(5, 1 + Math.floor(k / 5))])),
    pals: year ? chefs.map((name, i) => ({ name, username: name.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').slice(0, 20), avatar: i === 4 ? null : DISHES[i], likes: 9 - i, after: i % 2 })) : [],
  };
}
