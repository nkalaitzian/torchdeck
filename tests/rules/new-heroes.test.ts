// @vitest-environment jsdom
import { buildDeck } from '../../src/rules/cards';
import { canFlee, flee, newGame, resolve, type GameState, type How } from '../../src/rules/game';
import { HEROES, HERO_ORDER, type HeroId } from '../../src/rules/heroes';
import { loadRun } from '../../src/storage';

const byId = new Map(buildDeck().map(c => [c.id, c]));
const cards = (ids: string[]) => ids.map(id => byId.get(id)!);
function start(hero: HeroId, over: Partial<GameState> = {}): GameState {
  return { ...newGame({ mode: 'free', code: '7K3Q92XM', hero }), ...over };
}
const room = (hero: HeroId, ids: string[], over: Partial<GameState> = {}) => start(hero, { room: cards(ids), ...over });
const play = (s: GameState, id: string, how: How) => resolve(s, s.room.findIndex(c => c.id === id), how);

test('eight heroes in order, the new four appended', () => {
  expect(HERO_ORDER).toEqual(['knight', 'cleric', 'mage', 'barbarian', 'paladin', 'rogue', 'ranger', 'warlock']);
  expect(HERO_ORDER.map(id => HEROES[id].blurb).slice(4)).toEqual([
    'First fight each room −1', 'Flee after a card, twice in a row', 'Sees the next card', '16 health; first kill each room heals 1',
  ]);
});
test('Paladin: only the first monster fought in a room deals 1 less', () => {
  let s = room('paladin', ['C9', 'C5', 'C2', 'H3']);
  s = play(s, 'C9', 'bare');
  expect(s.health).toBe(12);
  s = play(s, 'C5', 'bare');
  expect(s.health).toBe(7);
});
test('Paladin: a bare first fight spends the shield before a weapon hit', () => {
  let s = room('paladin', ['C9', 'C5', 'S3', 'H4'], { weapon: { card: byId.get('D3')!, lastKill: null, kills: 0 } });
  s = play(s, 'C9', 'bare');
  expect(s.health).toBe(12); // 9 − 1
  s = play(s, 'C5', 'weapon');
  expect(s.health).toBe(10); // 5 − 3, no shield
});
test('Paladin: the shield also works with a weapon and comes back each room', () => {
  let s = room('paladin', ['C9', 'C2', 'S3', 'H4'], { weapon: { card: byId.get('D5')!, lastKill: null, kills: 0 } });
  s = play(s, 'C9', 'weapon');
  expect(s.health).toBe(17); // 9 − 5 − 1
  s = play(s, 'C2', 'weapon');
  expect(s.health).toBe(17);
  s = play(s, 'H4', 'use'); // room done
  expect(s.foughtInRoom).toBe(false);
  s = { ...s, room: cards(['C6', 'C7', 'H5', 'D6']) };
  expect(s.health).toBe(20); // the potion healed
  s = play(s, 'C6', 'bare');
  expect(s.health).toBe(15); // 6 − 1
});
test('Rogue: flees after one card, sending the 3 untouched cards under the deck in order', () => {
  let s = room('rogue', ['C2', 'C3', 'H4', 'D5']);
  s = play(s, 'C2', 'bare');
  expect(canFlee(s).ok).toBe(true);
  const deckLen = s.deck.length;
  s = flee(s);
  expect(s.deck.slice(-3).map(c => c.id)).toEqual(['C3', 'H4', 'D5']);
  expect(s.deck.length + s.room.length).toBe(deckLen + 3);
  expect(s.cleared).toBe(1);
});
test('Rogue: two flees in a row, not three; completing a room resets', () => {
  let s = start('rogue');
  s = flee(s);
  expect(canFlee(s).ok).toBe(true);
  s = flee(s);
  expect(canFlee(s)).toEqual({ ok: false, reason: 'You fled twice! Clear this room to flee again' });
  s = { ...s, room: cards(['C2', 'C3', 'H4', 'D5']) };
  s = play(s, 'C2', 'bare'); s = play(s, 'C3', 'bare'); s = play(s, 'H4', 'use');
  expect(s.fleeStreak).toBe(0);
  expect(canFlee(s).ok).toBe(true);
});
test('Rogue: never two cards in, never the final room', () => {
  let s = room('rogue', ['C2', 'C3', 'H4', 'D5']);
  s = play(s, 'C2', 'bare'); s = play(s, 'C3', 'bare');
  expect(canFlee(s)).toEqual({ ok: false, reason: 'Room already started' });
  expect(canFlee(room('rogue', ['C2'], { deck: [], finalRoom: true })).reason).toBe('Last room');
});
test('the other heroes keep the old flee rule', () => {
  let s = room('knight', ['C2', 'C3', 'H4', 'D5']);
  s = play(s, 'C2', 'bare');
  expect(canFlee(s)).toEqual({ ok: false, reason: 'Room already started' });
  s = flee(start('ranger'));
  expect(canFlee(s)).toEqual({ ok: false, reason: 'You fled! Clear this room to flee again' });
});
test('Warlock: 16 health, the first kill in each room heals 1 up to max, a fatal hit does not', () => {
  const w = start('warlock');
  expect([w.health, w.maxHealth]).toEqual([16, 16]);
  let s = room('warlock', ['C5', 'C2', 'S9', 'H2'], { health: 6 });
  s = play(s, 'C5', 'bare');
  expect(s.health).toBe(2);
  expect(s.stats.healed).toBe(1);
  let t = room('warlock', ['C3', 'C2', 'S9', 'H2'], { health: 10 });
  t = play(t, 'C3', 'bare');
  expect(t.health).toBe(8); // 10 − 3 + 1
  t = play(t, 'C2', 'bare');
  expect(t.health).toBe(6); // second kill in the room: no heal
  expect(play(room('warlock', ['C2', 'C3', 'H2', 'D2']), 'C2', 'bare').health).toBe(15);
  expect(play(room('warlock', ['C2', 'C3', 'H2', 'D2'], { health: 16, weapon: { card: byId.get('D5')!, lastKill: null, kills: 0 } }), 'C2', 'weapon').health).toBe(16);
  const dead = play(room('warlock', ['C9', 'C3', 'H2', 'D2'], { health: 9 }), 'C9', 'bare');
  expect([dead.status, dead.health]).toEqual(['dead', 0]);
});
test('Ranger has no rule change in the engine', () => {
  expect(HEROES.ranger.seesNext).toBe(true);
  expect(play(room('ranger', ['C9', 'C2', 'H2', 'D2']), 'C9', 'bare').health).toBe(11);
});
test('a run saved before the new fields loads with the same flee rights', () => {
  const old: Record<string, unknown> = { ...start('knight') };
  delete old.fleeStreak; delete old.foughtInRoom;
  old.fledLastRoom = true;
  localStorage.setItem('torchdeck:run', JSON.stringify(old));
  const s = loadRun('run')!;
  expect([s.fleeStreak, s.foughtInRoom]).toEqual([1, false]);
  expect(s).not.toHaveProperty('fledLastRoom');
  expect(canFlee(s).reason).toBe('You fled! Clear this room to flee again');
});
