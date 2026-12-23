import { expect, it } from 'vitest';
import { visitName } from './visitname';

it('reads the chef from the address', () => {
  expect(visitName('/@mina')).toBe('mina');
  expect(visitName('/@Mina/')).toBe('mina');
  expect(visitName('/%40mina')).toBe('mina');
  for (const p of ['/@', '/@a', '/@../x', '/@%E0%A4%A', '/@mina/extra', '/@mina kim']) expect(visitName(p)).toBe('');
  for (const p of ['/', '/index.html', '/assets/@x']) expect(visitName(p)).toBeNull();
});
