import { canFlee, flee, newGame, resolve } from '../../src/rules/game';

const g = () => newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' });
test('new game deals 4 and leaves 40', () => {
  const s = g();
  expect(s.room).toHaveLength(4); expect(s.deck).toHaveLength(40);
  expect(s.health).toBe(20); expect(s.status).toBe('playing');
  expect(newGame({ mode: 'free', code: '7K3Q92XM', hero: 'barbarian' }).health).toBe(26);
});
test('flee moves the room to the bottom and blocks a second flee', () => {
  const s = g(); const fled = flee(s);
  expect(fled.deck.slice(-4)).toEqual(s.room);
  expect(fled.room).toEqual(s.deck.slice(0, 4));
  expect(canFlee(fled)).toEqual({ ok: false, reason: 'You fled! Clear this room to flee again' });
});
test('barbarian can never flee', () => {
  expect(canFlee(newGame({ mode: 'free', code: '7K3Q92XM', hero: 'barbarian' })).reason).toBe('Barbarians never flee');
});
test('final room has the rest and cannot be fled', () => {
  const s = { ...g(), deck: [], room: g().room.slice(0, 3), finalRoom: true };
  expect(canFlee(s)).toEqual({ ok: false, reason: 'Last room' });
});
test('cannot flee once a card in the room is resolved', () => {
  expect(canFlee({ ...g(), resolvedInRoom: 1 })).toEqual({ ok: false, reason: 'Room already started' });
  expect(() => flee({ ...g(), resolvedInRoom: 1 })).toThrow();
});
test('cards keep their grid slot; new cards take the free ones', () => {
  let s = g();
  expect(s.slots).toEqual([0, 1, 2, 3]);
  const [a, b, c, last] = s.room;
  const deckTop = s.deck.slice(0, 3);
  s = { ...s, health: 1000, maxHealth: 1000 };
  const play = (card: typeof a) => { s = resolve(s, s.room.indexOf(card), card.kind === 'monster' ? 'bare' : 'use'); };
  play(b);
  expect(s.slots).toEqual([0, 2, 3]);
  play(a); play(c);
  expect(s.room).toEqual([last, ...deckTop]); // the rules' order is untouched
  expect(s.slots).toEqual([3, 0, 1, 2]);
  expect(flee(s).slots).toEqual([0, 1, 2, 3]);
});
