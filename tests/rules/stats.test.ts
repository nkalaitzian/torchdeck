import { buildDeck } from '../../src/rules/cards';
import { emptyStats, flee, newGame, resolve, type GameState } from '../../src/rules/game';
import type { HeroId } from '../../src/rules/heroes';

const byId = new Map(buildDeck().map(c => [c.id, c]));
const card = (id: string) => byId.get(id)!;
const start = (hero: HeroId = 'cleric') => newGame({ mode: 'free', code: '7K3Q92XM', hero });
const withRoom = (s: GameState, ids: string[], extra: Partial<GameState> = {}): GameState =>
  ({ ...s, room: ids.map(card), ...extra });
const play = (s: GameState, id: string, how: Parameters<typeof resolve>[2]) =>
  resolve(s, s.room.findIndex(c => c.id === id), how);

test('a new game starts with empty stats and no killer', () => {
  expect(start().stats).toEqual(emptyStats());
  expect(start().killedBy).toBeNull();
});
test('damage, monsters beaten and weapon kills', () => {
  let s = withRoom(start(), ['C9', 'D7', 'C8', 'C2']);
  s = play(s, 'C9', 'bare'); s = play(s, 'D7', 'use'); s = play(s, 'C8', 'weapon');
  expect(s.stats).toMatchObject({
    damageTaken: 10, biggestHit: { card: card('C9'), damage: 9 }, roomsPlayed: 1,
    monstersBeaten: 2, strengthBeaten: 17, biggestBeaten: card('C9'),
    weaponKills: 1, damageBlocked: 7, bestWeapon: { card: card('D7'), kills: 1 },
  });
});
test('rooms played counts each room once', () => {
  let s = withRoom(start(), ['C2', 'C3', 'C4', 'C5']);
  s = play(s, 'C2', 'bare'); s = play(s, 'C3', 'bare'); s = play(s, 'C4', 'bare');
  s = play(s, s.room[0].id, 'bare');
  expect(s.stats.roomsPlayed).toBe(2);
});
test('healing counts what was restored; potions that restore nothing are wasted', () => {
  let s = withRoom(start('cleric'), ['H6', 'H5', 'H4', 'C2'], { health: 10 });
  s = play(s, 'H6', 'use'); s = play(s, 'H5', 'use'); s = play(s, 'H4', 'use');
  expect([s.stats.healed, s.stats.potionsWasted]).toEqual([8, 1]);
  let full = withRoom(start('knight'), ['H6', 'C2', 'C3', 'C4']);
  full = play(full, 'H6', 'use');
  expect([full.stats.healed, full.stats.potionsWasted]).toEqual([0, 1]);
});
test('the killing blow is recorded with the damage it actually did', () => {
  let s = withRoom(start(), ['C9', 'C2', 'C3', 'C4'], { health: 1, weapon: { card: card('D7'), lastKill: null, kills: 0 } });
  s = play(s, 'C9', 'weapon');
  expect(s.status).toBe('dead');
  expect(s.killedBy).toEqual({ card: card('C9'), damage: 2 });
  expect(s.stats).toMatchObject({ damageTaken: 2, monstersBeaten: 0, weaponKills: 0, roomsPlayed: 1 });
});
test('fireball and flee', () => {
  let s = withRoom(start('mage'), ['S7', 'C2', 'C3', 'C4']);
  expect(flee(s).stats.fled).toBe(1);
  s = play(s, 'S7', 'fireball');
  expect(s.stats).toMatchObject({ fireballsUsed: 1, monstersBeaten: 1, strengthBeaten: 7, weaponKills: 0, damageBlocked: 0 });
});
test('best weapon keeps the weapon with the most kills', () => {
  let s = withRoom(start(), ['D7', 'C6', 'C5', 'C2']);
  s = play(s, 'D7', 'use'); s = play(s, 'C6', 'weapon'); s = play(s, 'C5', 'weapon');
  s = withRoom(s, ['D3', 'C2', 'S9', 'S8']);
  s = play(s, 'D3', 'use'); s = play(s, 'C2', 'weapon');
  expect(s.weapon!.kills).toBe(1);
  expect(s.stats.bestWeapon).toEqual({ card: card('D7'), kills: 2 });
  expect(s.stats.damageBlocked).toBe(6 + 5 + 2);
});
