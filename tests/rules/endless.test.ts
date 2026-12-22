import { buildDeck } from '../../src/rules/cards';
import { armorOf, fleeLimit, offered, upgradeDue } from '../../src/rules/endless';
import { canFlee, chooseUpgrade, flee, newGame, options, resolve, type GameState } from '../../src/rules/game';
import { HERO_ORDER, type HeroId } from '../../src/rules/heroes';
import { endlessShuffle, shuffleDeck } from '../../src/rules/seed';
import { solve } from '../../src/rules/solver';

const byId = new Map(buildDeck().map(c => [c.id, c]));
const cards = (ids: string[]) => ids.map(id => byId.get(id)!);
const run = (hero: HeroId = 'knight', over: Partial<GameState> = {}): GameState =>
  ({ ...newGame({ mode: 'endless', code: '7K3Q92XM', hero }), ...over });
/** Waiting for an upgrade after `rooms` rooms, one card left over. */
const dueAfter = (rooms: number, hero: HeroId = 'knight', over: Partial<GameState> = {}) =>
  run(hero, { rooms, resolvedInRoom: 3, room: cards(['C9']), slots: [0], ...over });
/** A room of three harmless cards and `last`, `rooms` rooms in. */
const roomOf = (rooms: number, over: Partial<GameState> = {}, hero: HeroId = 'knight') =>
  run(hero, { rooms, room: cards(['H2', 'H3', 'D4', 'D5']), slots: [0, 1, 2, 3], health: 20, ...over });
const playThree = (s: GameState) => resolve(resolve(resolve(s, 0, 'use'), 0, 'use'), 0, 'use');
const all = (s: GameState) => [...s.room, ...s.deck, ...(s.weapon ? [s.weapon.card] : [])];

test("the shuffle's order is fixed: it can never change once released", () => {
  const set = buildDeck().filter(c => c.id !== 'C2' && c.id !== 'D5');
  const one = endlessShuffle('7K3Q92XM', 1, set).map(c => c.id);
  expect(one.slice(0, 8)).toEqual(['C10', 'D7', 'S6', 'C9', 'D9', 'S5', 'H10', 'H2']);
  expect(one.slice(-3)).toEqual(['C3', 'S12', 'C14']);
  const two = endlessShuffle('7K3Q92XM', 2, set).map(c => c.id);
  expect(two.slice(0, 8)).toEqual(['S13', 'S6', 'S4', 'S2', 'H3', 'C8', 'H7', 'C11']);
  expect(two.slice(-3)).toEqual(['D10', 'C4', 'C9']);
  expect(set[0].id).toBe('C3'); // the cards given are not reordered
});
test("the first deck is the seed's normal deck, with no last room", () => {
  const s = run();
  expect([...s.room, ...s.deck]).toEqual(shuffleDeck('7K3Q92XM'));
  expect([s.mode, s.rooms, s.upgrades]).toEqual(['endless', 0, { health: 0, flee: 0, armor: 0 }]);
  const low = playThree(roomOf(0, { deck: [] }));
  expect([low.status, low.finalRoom]).toEqual(['playing', false]);
});
test('other rooms deal on; the 5th waits for an upgrade', () => {
  const first = playThree(roomOf(0));
  expect([first.rooms, first.room.length, upgradeDue(first)]).toEqual([1, 4, false]);
  const s = playThree(roomOf(4));
  expect([s.rooms, s.room.length, upgradeDue(s)]).toEqual([5, 1, true]);
  expect(() => resolve(s, 0, 'use')).toThrow();
  expect(() => flee(s)).toThrow();
  expect(canFlee(s).ok).toBe(false);
  expect(options(dueAfter(5), 0)).toMatchObject({ bare: false, weapon: false, fireball: false });
});
test('a shuffle brings back all 44 cards but the leftover and the weapon in hand', () => {
  const weapon = { card: byId.get('D7')!, lastKill: 6, kills: 1 };
  const s = chooseUpgrade(dueAfter(5, 'knight', { weapon }), 'health');
  expect(all(s).map(c => c.id).toSorted()).toEqual(buildDeck().map(c => c.id).toSorted());
  expect([s.room.length, s.room[0].id, s.resolvedInRoom, upgradeDue(s)]).toEqual([4, 'C9', 0, false]);
  expect([...s.room.slice(1), ...s.deck]).toEqual(
    endlessShuffle('7K3Q92XM', 1, buildDeck().filter(c => c.id !== 'C9' && c.id !== 'D7'))
      .map(c => c.kind === 'monster' ? { ...c, value: c.rank + 1 } : c));
});
test('every monster grows by 1 each shuffle, the leftover too; nothing else does', () => {
  for (const [rooms, growth] of [[5, 1], [15, 3]]) {
    const weapon = { card: byId.get('D10')!, lastKill: 5, kills: 1 };
    const s = chooseUpgrade(dueAfter(rooms, 'knight', { weapon }), 'health');
    for (const c of [...s.room, ...s.deck]) expect(c.value - c.rank).toBe(c.kind === 'monster' ? growth : 0);
    expect(s.weapon).toEqual(weapon);
  }
});
test('Fireball and the weapon rule use the grown strength', () => {
  const at = (rank: number) => ({ ...byId.get(`C${rank}`)!, value: rank + 1 });
  expect(options(run('mage', { room: [at(6)] }), 0).fireball).toBe(true);
  expect(options(run('mage', { room: [at(7)] }), 0).fireball).toBe(false);
  const weapon = { card: byId.get('D10')!, lastKill: 5, kills: 1 };
  expect(options(run('knight', { room: [at(5)], weapon }), 0).weapon).toBe(false);
});
test('cards fled just before a shuffle come back with it', () => {
  const s = flee(roomOf(4));
  expect([s.rooms, s.deck.slice(-4).map(c => c.id)]).toEqual([4, ['H2', 'H3', 'D4', 'D5']]);
  const after = chooseUpgrade(dueAfter(5, 'knight', { deck: s.deck }), 'health');
  expect(all(after)).toHaveLength(44);
});
test("a Rogue's half-played, fled rooms don't count toward the 5", () => {
  let s = run('rogue', { health: 20 });
  const safe = { room: cards(['H2', 'H3', 'D4', 'D5']), slots: [0, 1, 2, 3] };
  for (let i = 0; i < 5; i++) {
    expect(upgradeDue(s)).toBe(false);
    s = flee(resolve({ ...s, ...safe }, 0, 'use'));
    s = flee(resolve({ ...s, ...safe }, 0, 'use'));
    s = playThree({ ...s, ...safe });
  }
  expect([s.rooms, upgradeDue(s)]).toEqual([5, true]);
  const next = chooseUpgrade(s, 'armor');
  for (const c of next.deck) expect(c.value - c.rank).toBe(c.kind === 'monster' ? 1 : 0);
});
test('Fireballs and Rage refill', () => {
  expect([run('mage').fireballs, run('barbarian').fireballs, run('knight').fireballs]).toEqual([2, 4, 0]);
  expect(chooseUpgrade(dueAfter(5, 'mage', { fireballs: 0 }), 'health').fireballs).toBe(2);
  expect(chooseUpgrade(dueAfter(5, 'barbarian', { fireballs: 1 }), 'health').fireballs).toBe(4);
});
test("a hero's own rule counts toward the maximum", () => {
  for (const hero of HERO_ORDER) {
    expect(armorOf(run(hero))).toBe(hero === 'paladin' ? 1 : 0);
    expect(fleeLimit(run(hero))).toBe(hero === 'rogue' ? 2 : 1);
  }
  expect(offered(run('knight'))).toEqual(['health', 'flee', 'armor']);
  expect(offered(run('rogue'))).toEqual(['health', 'armor']);
  expect(offered(run('barbarian'))).toEqual(['health', 'armor']);
  expect(offered(run('paladin', { upgrades: { health: 0, flee: 0, armor: 2 } }))).toEqual(['health', 'flee']);
  const full = { upgrades: { health: 10, flee: 1, armor: 3 } };
  expect(offered(run('knight', full))).toEqual([]);
  expect(chooseUpgrade(dueAfter(5, 'knight', full), null).room).toHaveLength(4);
});
test('only an offered upgrade can be picked, and only when one waits', () => {
  expect(() => chooseUpgrade(dueAfter(5, 'rogue'), 'flee')).toThrow();
  expect(() => chooseUpgrade(dueAfter(5), null)).toThrow();
  expect(() => chooseUpgrade(run(), 'health')).toThrow();
});
test('health: 2 more maximum and 2 healed, and potions fill the new maximum', () => {
  const s = chooseUpgrade(dueAfter(5, 'knight', { health: 17 }), 'health');
  expect([s.maxHealth, s.health, s.upgrades.health]).toEqual([22, 19, 2]);
  expect(resolve({ ...s, room: cards(['H10']), slots: [0] }, 0, 'use').health).toBe(22);
});
test('flee: two rooms in a row, not three', () => {
  let s = run('knight', { upgrades: { health: 0, flee: 1, armor: 0 } });
  s = flee(flee(s));
  expect(canFlee(s)).toEqual({ ok: false, reason: 'You fled twice! Clear this room to flee again' });
  expect(chooseUpgrade(dueAfter(5), 'flee').upgrades.flee).toBe(1);
});
test('armor: less damage from the first monster of a room only', () => {
  const s = chooseUpgrade(dueAfter(5), 'armor');
  const fight = resolve({ ...s, health: 20, room: cards(['C5', 'S5', 'H2']), slots: [0, 1, 2] }, 0, 'bare');
  expect(fight.health).toBe(16);
  expect(resolve(fight, 0, 'bare').health).toBe(11);
});
test('the room you die in is not counted', () => {
  for (const played of [0, 1, 2]) {
    let s = roomOf(4, { room: cards(['H2', 'H3', 'D4', 'D5']).toSpliced(played, 1, byId.get('C14')!), health: 14 });
    for (let i = 0; i < played; i++) s = resolve(s, 0, 'use');
    s = resolve({ ...s, health: 1 }, 0, 'bare');
    expect([s.status, s.rooms, upgradeDue(s)]).toEqual(['dead', 4, false]);
  }
});
test('the solver refuses Endless runs', () => {
  expect(() => solve(run(), 100)).toThrow("The solver doesn't know Endless");
});
