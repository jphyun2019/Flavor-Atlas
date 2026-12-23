// For tests: a store whose player has the XP of old bounties, level 20: every feature but the last two is open and no coins come with it.
import { memStore } from './memStore.js';
import { recompute } from './progress.js';

export const VETERAN = Array.from({ length: 25 }, (_, i) => `bounty:19${String(i + 10)}-01`);
export async function veteran(player: string, now = '2026-12-01T12:00:00.000Z', coins: string[] = [], seed?: Parameters<typeof memStore>[0]) {
  const s = memStore(seed);
  await s.saveProgress({ ...(await recompute(s, player, now)), awards: [...VETERAN, ...coins] });
  await recompute(s, player, now);
  return s;
}
