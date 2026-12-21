import { buildDeck } from '../../src/rules/cards';
import { newGame, type GameState } from '../../src/rules/game';
import { codeFromString, type HeroId } from '../../src/rules/seed';
import { decodeMoves, encodeMoves, replay, solve, type Move } from '../../src/rules/solver';

const byId = new Map(buildDeck().map(c => [c.id, c]));
const cards = (ids: string[]) => ids.map(id => byId.get(id)!);
function rig(hero: HeroId, over: Partial<GameState>): GameState {
  return { ...newGame({ mode: 'free', code: '7K3Q92XM', hero }), ...over };
}

test('replay plays a line through the real rules', () => {
  const s = rig('knight', { room: cards(['D5', 'C4', 'H3']), deck: [], finalRoom: true, health: 5 });
  const line: Move[] = [{ i: 0, how: 'use' }, { i: 0, how: 'weapon' }, { i: 0, how: 'use' }];
  expect(replay(s, line).status).toBe('won');
});
test('replay throws on an illegal move', () => {
  const s = rig('knight', { room: cards(['C4']), deck: [], finalRoom: true });
  expect(() => replay(s, [{ i: 0, how: 'weapon' }])).toThrow();
});
test('moves survive encoding', () => {
  const m: Move[] = [{ flee: true }, { i: 3, how: 'fireball' }, { i: 0, how: 'bare' }, { i: 2, how: 'use' }, { i: 1, how: 'weapon' }];
  expect(decodeMoves(encodeMoves(m))).toEqual(m);
  expect(decodeMoves('')).toEqual([]);
});
test('solve finds a line that wins', () => {
  const s = rig('knight', { room: cards(['C9', 'D8', 'H2', 'C3']), deck: [], finalRoom: true, health: 3 });
  const line = solve(s, 10_000)!;
  expect(line).not.toBeNull();
  expect(replay(s, line).status).toBe('won');
});
test('solve gives up on a hopeless room', () => {
  const s = rig('barbarian', { room: cards(['C14', 'S14', 'C13', 'S13']), deck: [], finalRoom: true, health: 2 });
  expect(solve(s, 10_000)).toBeNull();
});
test('solve proves a real daily deck and the line replays to a win', () => {
  const s = newGame({ mode: 'daily', code: codeFromString('daily:2026-12-22#3'), hero: 'knight', dateKey: '2026-12-22' });
  const line = solve(s, 2_000_000);
  expect(line).not.toBeNull();
  expect(replay(s, line!).status).toBe('won');
}, 30_000);
