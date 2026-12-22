import { buildDeck } from '../../src/rules/cards';
import { canFlee, flee, newGame, resolve, type GameState } from '../../src/rules/game';

const byId = new Map(buildDeck().map(c => [c.id, c]));
const room = ['H6', 'D7', 'C2', 'C3'].map(id => byId.get(id)!);
const g = (over: Partial<GameState> = {}, hero: GameState['hero'] = 'knight'): GameState =>
  ({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero }), room, ...over });

test('the first card of a room can be undone, stats and flee included', () => {
  const s = g();
  const next = resolve(s, 2, 'bare');
  expect(canFlee(next).ok).toBe(false);
  expect(next.undo).toEqual(s);
  expect(canFlee(next.undo!).ok).toBe(true);
});
test('only the first card: gone after the second, and in the next room', () => {
  let s = resolve(g(), 0, 'use');
  s = resolve(s, 0, 'use');
  expect(s.undo).toBeNull();
  s = resolve(s, 0, 'bare');
  expect(s.resolvedInRoom).toBe(0);
  expect(s.undo).toBeNull();
});
test('undo does not lift the two-flees-in-a-row rule', () => {
  const s = { ...flee(g()), room };
  expect(canFlee(resolve(s, 0, 'use').undo!).ok).toBe(false);
});
test('a Rogue fleeing after one card leaves nothing to undo', () => {
  expect(flee(resolve(g({}, 'rogue'), 0, 'use')).undo).toBeNull();
});
test('a finished run has nothing to undo', () => {
  expect(resolve(g({ health: 1 }), 2, 'bare')).toMatchObject({ status: 'dead', undo: null });
  expect(resolve(g({ deck: [], finalRoom: true, room: room.slice(0, 1) }), 0, 'use')).toMatchObject({ status: 'won', undo: null });
});
test('undo gives a used Rage back', () => {
  const s = g({ room: ['C14', 'C2', 'C3', 'C4'].map(id => byId.get(id)!) }, 'barbarian');
  const next = resolve(s, 0, 'fireball');
  expect(next.fireballs).toBe(0);
  expect(next.undo!.fireballs).toBe(1);
  expect(next.undo!.room).toHaveLength(4);
});
