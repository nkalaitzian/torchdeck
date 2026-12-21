import { buildDeck } from '../../src/rules/cards';
test('deck has 44 cards in the right roles', () => {
  const d = buildDeck();
  expect(d).toHaveLength(44);
  expect(d.filter(c => c.kind === 'monster')).toHaveLength(26);
  expect(d.filter(c => c.kind === 'potion').map(c => c.value)).toEqual([2,3,4,5,6,7,8,9,10]);
  expect(d.filter(c => c.kind === 'weapon').map(c => c.value)).toEqual([2,3,4,5,6,7,8,9,10]);
  expect(d.find(c => c.id === 'S14')!.value).toBe(14);
  expect(new Set(d.map(c => c.id)).size).toBe(44);
  expect(d[0].id).toBe('C2');
});
