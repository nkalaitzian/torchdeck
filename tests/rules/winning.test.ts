import { localDateKey } from '../../src/rules/daily';
import { buildDeck } from '../../src/rules/cards';
import solutions from '../../src/rules/daily-solutions.json';
import { flee, newGame, resolve, type GameState, type How } from '../../src/rules/game';
import type { HeroId } from '../../src/rules/heroes';
import { moveText, winningRun } from '../../src/rules/winning';
import { addDays } from '../../scripts/dailies';

const lines = solutions as Record<string, string>;
// Nearer days can't be regenerated after a rules change, so they must not block CI (see dailies.test.ts).
const dates = Object.keys(lines).filter(d => d >= addDays(localDateKey(new Date()), 3));

test('every line becomes a run that ends in a win, for all eight heroes', () => {
  const heroes = new Set<HeroId>();
  for (const d of dates) {
    const run = winningRun(d, lines[d])!;
    expect([d, run?.states.at(-1)!.status]).toEqual([d, 'won']);
    expect(run.states).toHaveLength(run.moves.length + 1);
    heroes.add(run.states[0].hero);
  }
  expect(heroes.size).toBe(8);
});
test.each([['missing', undefined], ['empty', ''], ['malformed', '0u 9z'], ['illegal', '0f'], ['unfinished', lines[dates[0]].slice(0, 5)]])(
  'no run from a line that is %s', (_, line) => { expect(winningRun(dates[0], line)).toBeNull(); });

const card = (id: string) => buildDeck().find(c => c.id === id)!;
function text(ids: string[], i: number, how: How, over: Partial<GameState> = {}, hero: HeroId = 'knight'): string {
  const s = { ...newGame({ mode: 'free', code: '7K3Q92XM', hero }), room: ids.map(card), ...over };
  return moveText(s, { i, how }, resolve(s, i, how));
}
const room = ['C9', 'D6', 'H5', 'S4'];
const axe = { card: card('D6'), lastKill: null, kills: 0 };
test('each move is named with its result', () => {
  expect(text(room, 0, 'bare')).toBe('Fight the Goblin bare-handed: −9 health');
  expect(text(room, 0, 'weapon', { weapon: axe })).toBe('Fight the Goblin with the Axe: −3 health');
  expect(text(room, 3, 'weapon', { weapon: axe })).toBe('Fight the Slime with the Axe: no damage');
  expect(text(room, 3, 'fireball', {}, 'mage')).toBe('Throw a Fireball at the Slime');
  expect(text(room, 0, 'fireball', {}, 'barbarian')).toBe('Use Rage on the Goblin');
  expect(text(room, 1, 'use')).toBe('Take the Axe');
  expect(text(room, 2, 'use', { health: 10 })).toBe('Drink the Draught: +5 health');
  expect(text(room, 2, 'use')).toBe('Drink the Draught: no effect');
});
test('a hit and a heal in one move are both named', () => {
  const s = { ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'warlock' }), room: room.map(card) };
  const after = resolve(s, 3, 'bare');
  expect(after.stats.healed).toBeGreaterThan(0);
  expect(moveText(s, { i: 3, how: 'bare' }, after)).toBe(`Fight the Slime bare-handed: −4 health, then +${after.stats.healed}`);
});
test('fleeing is named', () => {
  const s = newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' });
  expect(moveText(s, { flee: true }, flee(s))).toBe('Flee: these cards go under the deck');
});
