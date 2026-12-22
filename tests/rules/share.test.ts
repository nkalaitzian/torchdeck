import { buildDeck } from '../../src/rules/cards';
import { dailyCode, dailyNumber } from '../../src/rules/daily';
import { newGame } from '../../src/rules/game';
import { accessibleName, cardName } from '../../src/rules/names';
import { formatCode } from '../../src/rules/seed';
import { shareLine } from '../../src/rules/share';

const deck = buildDeck();
const card = (id: string) => deck.find(c => c.id === id)!;

test('share lines', () => {
  const daily = newGame({ mode: 'daily', code: dailyCode('2026-12-25'), hero: 'mage', dateKey: '2026-12-25' });
  const wonDaily = { ...daily, status: 'won' as const, health: 14, cleared: 44 };
  const free = newGame({ mode: 'free', code: '4F0DZZ8A', hero: 'knight' });
  const deadFree = { ...free, status: 'dead' as const, health: -3, cleared: 31 };
  expect(shareLine(wonDaily)).toBe(`Torchdeck Daily #${dailyNumber('2026-12-25')} · Mage · 14 HP · ${formatCode(dailyCode('2026-12-25'))}`);
  expect(shareLine(deadFree)).toBe('Torchdeck Free · Knight · fell at 31/44 · 4F0D-ZZ8A');
});
test('card names', () => {
  expect(accessibleName(card('D7'))).toBe('Weapon, Mace, 7');
  expect(accessibleName(card('C9'))).toBe('Monster, Goblin, 9');
  expect(cardName(card('D5'))).toBe('Sword');
  expect(cardName(card('S13'))).toBe('Ogre');
  expect(cardName(card('S9'))).toBe(cardName(card('C9')));
  for (const c of deck) expect(cardName(c)).toMatch(/^[A-Z][a-z]+( [A-Z][a-z]+)?$/);
  const unique = (kind: string) => new Set(deck.filter(c => c.kind === kind && c.suit !== 'S').map(cardName)).size;
  expect([unique('monster'), unique('potion'), unique('weapon')]).toEqual([13, 9, 9]);
});

test('an Endless share line gives the rooms', () => {
  const s = { ...newGame({ mode: 'endless', code: '7K3Q92XM', hero: 'knight' }), status: 'dead' as const, rooms: 37 };
  expect(shareLine(s)).toBe('Torchdeck Endless · Knight · 37 rooms · 7K3Q-92XM');
  expect(shareLine({ ...s, rooms: 1 })).toContain('· 1 room ·');
});
