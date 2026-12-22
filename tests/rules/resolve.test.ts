import { buildDeck } from '../../src/rules/cards';
import { canFlee, newGame, options, resolve, type GameState } from '../../src/rules/game';
import type { HeroId } from '../../src/rules/heroes';

const byId = new Map(buildDeck().map(c => [c.id, c]));
const cards = (ids: string[]) => ids.map(id => byId.get(id)!);
const start = (hero: HeroId = 'knight') => newGame({ mode: 'free', code: '7K3Q92XM', hero });
function withRoom(s: GameState, ids: string[], extra: Partial<GameState> = {}): GameState {
  return { ...s, room: cards(ids), ...extra };
}
const at = (s: GameState, id: string) => s.room.findIndex(c => c.id === id);
const play = (s: GameState, id: string, how: Parameters<typeof resolve>[2]) => resolve(s, at(s, id), how);

test('one potion per room heals, capped', () => {
  let s = withRoom(start(), ['H6', 'H5', 'C2', 'C3'], { health: 15 });
  s = play(s, 'H6', 'use'); expect(s.health).toBe(20);
  s = withRoom(start(), ['H6', 'H5', 'C2', 'C3'], { health: 10 });
  s = play(s, 'H6', 'use'); expect(s.health).toBe(16);
  s = play(s, 'H5', 'use'); expect(s.health).toBe(16);
});
test('cleric second potion heals half', () => {
  let s = withRoom(start('cleric'), ['H6', 'H5', 'H4', 'C3'], { health: 10 });
  s = play(s, 'H6', 'use'); expect(s.health).toBe(16);
  s = play(s, 'H5', 'use'); expect(s.health).toBe(18);
  s = play(s, 'H4', 'use'); expect(s.health).toBe(18);
});
test('weapon reduces damage and degrades', () => {
  let s = withRoom(start('cleric'), ['D7', 'C9', 'S9', 'C8']);
  expect(options(s, at(s, 'C9'))).toMatchObject({ bare: true, weapon: false, weaponReason: 'No weapon' });
  s = play(s, 'D7', 'use');
  expect(s.weapon).toEqual({ card: byId.get('D7'), lastKill: null, kills: 0 });
  s = play(s, 'C9', 'weapon'); expect(s.health).toBe(18); expect(s.weapon!.lastKill).toBe(9);
  expect(options(s, at(s, 'S9'))).toMatchObject({ weapon: false, weaponReason: 'Mace only hits below 9' });
  expect(() => play(s, 'S9', 'weapon')).toThrow();
  expect(options(s, at(s, 'C8')).weapon).toBe(true);
  s = play(s, 'C8', 'weapon'); expect(s.health).toBe(17); expect(s.weapon!.lastKill).toBe(8);
});
test('knight may hit an equal monster', () => {
  let s = withRoom(start('knight'), ['D7', 'C9', 'S9', 'S10']);
  s = play(s, 'D7', 'use');
  s = play(s, 'C9', 'weapon');
  expect(options(s, at(s, 'S10'))).toMatchObject({ weapon: false, weaponReason: 'Mace only hits 9 or below' });
  expect(options(s, at(s, 'S9')).weapon).toBe(true);
  s = play(s, 'S9', 'weapon'); expect(s.health).toBe(16);
});
test('a new weapon resets the kill history', () => {
  let s = withRoom(start('cleric'), ['D7', 'C9', 'D3', 'C12']);
  s = play(s, 'D7', 'use'); s = play(s, 'C9', 'weapon');
  s = withRoom(s, ['D3', 'C12', 'C2', 'C4']);
  s = play(s, 'D3', 'use');
  expect(s.weapon).toEqual({ card: byId.get('D3'), lastKill: null, kills: 0 });
  expect(options(s, at(s, 'C12')).weapon).toBe(true);
});
test('mage fireball', () => {
  let s = withRoom(start('mage'), ['S7', 'C8', 'C2', 'C3']);
  expect(options(s, at(s, 'S7')).fireball).toBe(true);
  expect(options(s, at(s, 'C8')).fireball).toBe(false);
  expect(() => play(s, 'C8', 'fireball')).toThrow();
  s = play(s, 'S7', 'fireball');
  expect(s.health).toBe(20); expect(s.fireballs).toBe(1); expect(s.weapon).toBeNull(); expect(s.cleared).toBe(1);
  expect(options(withRoom(start('knight'), ['S2']), 0).fireball).toBe(false);
});
test('barbarian rage beats any monster once and leaves the weapon alone', () => {
  const weapon = { card: byId.get('D7')!, lastKill: 8, kills: 1 };
  let s = withRoom(start('barbarian'), ['S14', 'C14', 'C2', 'C3'], { weapon });
  s = play(s, 'S14', 'fireball');
  expect(s).toMatchObject({ health: 26, fireballs: 0, weapon, cleared: 1 });
  expect(s.stats).toMatchObject({ monstersBeaten: 1, damageTaken: 0, weaponKills: 0, fireballsUsed: 1, acesSlain: 0 });
  expect(options(s, at(s, 'C14')).fireball).toBe(false);
  expect(() => play(s, 'C14', 'fireball')).toThrow();
});
test('illegal moves throw', () => {
  const s = withRoom(start(), ['H6', 'C2', 'C3', 'C4']);
  expect(() => play(s, 'H6', 'bare')).toThrow();
  expect(() => play(s, 'C2', 'use')).toThrow();
  expect(() => resolve(s, 9, 'use')).toThrow();
});
test('third card ends the room and deals the next with the leftover', () => {
  const s0 = start();
  const deckTop = s0.deck.slice(0, 3);
  let s = withRoom(s0, ['C2', 'C3', 'C4', 'H5'], { fleeStreak: 1 });
  s = play(s, 'C2', 'bare'); s = play(s, 'C3', 'bare');
  expect(s.room).toHaveLength(2);
  s = play(s, 'C4', 'bare');
  expect(s.room).toEqual([byId.get('H5'), ...deckTop]);
  expect(s.fleeStreak).toBe(0); expect(s.resolvedInRoom).toBe(0); expect(s.potionUsedInRoom).toBe(0);
  expect(s.health).toBe(11); expect(s.cleared).toBe(3);
  expect(canFlee(s).ok).toBe(true);
});
test('health exactly 0 is death and blocks further moves', () => {
  let s = withRoom(start(), ['C9', 'C2', 'C3', 'C4'], { health: 9 });
  s = play(s, 'C9', 'bare');
  expect(s.health).toBe(0); expect(s.status).toBe('dead');
  expect(() => play(s, 'C2', 'bare')).toThrow();
});
test('death on the third card does not deal a new room', () => {
  let s = withRoom(start(), ['C2', 'C3', 'C9', 'C4'], { health: 14 });
  s = play(s, 'C2', 'bare'); s = play(s, 'C3', 'bare'); s = play(s, 'C9', 'bare');
  expect(s.status).toBe('dead'); expect(s.room.map(c => c.id)).toEqual(['C4']);
});
test('deck running out makes a short final room that cannot be fled', () => {
  let s = withRoom(start(), ['C2', 'C3', 'C4', 'C5'], { deck: cards(['C6', 'C7']) });
  s = play(s, 'C2', 'bare'); s = play(s, 'C3', 'bare'); s = play(s, 'C4', 'bare');
  expect(s.room.map(c => c.id)).toEqual(['C5', 'C6', 'C7']);
  expect(s.finalRoom).toBe(true); expect(s.deck).toHaveLength(0);
  expect(canFlee(s)).toEqual({ ok: false, reason: 'Last room' });
});
test('final room must be fully resolved, then won', () => {
  let s = withRoom(start(), ['C2', 'H3'], { deck: [], finalRoom: true, health: 10 });
  s = play(s, 'C2', 'bare');
  expect(s.status).toBe('playing');
  s = play(s, 'H3', 'use');
  expect(s.status).toBe('won'); expect(s.health).toBe(11); expect(s.room).toHaveLength(0);
  expect(() => resolve(s, 0, 'use')).toThrow();
});
test('final room of 4 does not end after 3', () => {
  let s = withRoom(start(), ['C2', 'C3', 'C4', 'C5'], { deck: [], finalRoom: true });
  s = play(s, 'C2', 'bare'); s = play(s, 'C3', 'bare'); s = play(s, 'C4', 'bare');
  expect(s.status).toBe('playing'); expect(s.room.map(c => c.id)).toEqual(['C5']);
  s = play(s, 'C5', 'bare');
  expect(s.status).toBe('won');
});
