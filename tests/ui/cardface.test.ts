// @vitest-environment jsdom
import type { Card } from '../../src/rules/cards';
import { newGame, options, resolve } from '../../src/rules/game';
import { accessibleName, cardName, shortName } from '../../src/rules/names';
import { cardFace } from '../../src/ui/cardface';

// Endless grows monsters: value goes up, rank stays.
const grown: Card = { id: 'C9', suit: 'C', rank: 9, kind: 'monster', value: 11 };
const huge: Card = { id: 'S14', suit: 'S', rank: 14, kind: 'monster', value: 19 };

test('a grown monster keeps its name', () => {
  expect([cardName(grown), shortName(grown), accessibleName(grown)]).toEqual(['Goblin', 'Goblin +2', 'Monster, Goblin, 11']);
  expect(cardName(huge)).toBe('Dragon');
});
test('a grown monster shows a number, never a letter', () => {
  expect(cardFace(grown).map(e => e.textContent)).toEqual(['11', '♣', 'Goblin +2']);
  expect(cardFace(huge).map(e => e.textContent)).toEqual(['19', '♠', 'Dragon +5']);
});
test('Rage beats a monster of any strength', () => {
  expect(options({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'barbarian' }), room: [huge] }, 0).fireball).toBe(true);
});
test('Giant slayer counts real Aces only', () => {
  const s = { ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' }), room: [{ ...grown, value: 14 }],
    weapon: { card: { id: 'D10', suit: 'D', rank: 10, kind: 'weapon', value: 10 } as Card, lastKill: null, kills: 0 } };
  expect(resolve(s, 0, 'weapon').stats.acesSlain).toBe(0);
});
