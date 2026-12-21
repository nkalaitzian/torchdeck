import { buildDeck } from '../../src/rules/cards';
import { dailyHero } from '../../src/rules/daily';
import { newGame, type GameState } from '../../src/rules/game';
import { HERO_ORDER, codeFromString, type HeroId } from '../../src/rules/seed';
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
test('any line solve returns for a real deck wins', () => {
  for (const hero of HERO_ORDER) {
    const s = newGame({ mode: 'free', code: codeFromString('daily:2026-12-22'), hero });
    const line = solve(s, 50_000);
    if (line) expect(replay(s, line).status).toBe('won');
  }
  expect(dailyHero('2026-12-22')).toBe('knight');
});
