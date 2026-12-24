import { expect, it } from 'vitest';
import { visitCard, visitName } from './visitname';

it('reads the chef from the address', () => {
  expect(visitName('/@mina')).toBe('mina');
  expect(visitName('/@Mina/')).toBe('mina');
  expect(visitName('/%40mina')).toBe('mina');
  for (const p of ['/@', '/@a', '/@../x', '/@%E0%A4%A', '/@mina/extra', '/@mina kim']) expect(visitName(p)).toBe('');
  for (const p of ['/', '/index.html', '/assets/@x']) expect(visitName(p)).toBeNull();
});
it('reads the postcard after the chef', () => {
  const card = '00000000-0000-4000-8000-00000000000a';
  expect([visitName(`/@mina/${card}`), visitCard(`/@mina/${card}/`)]).toEqual(['mina', card]);
  for (const p of ['/@mina', '/@mina/', '/@mina/extra', `/@mina/${card}0`]) expect(visitCard(p)).toBeNull();
});
