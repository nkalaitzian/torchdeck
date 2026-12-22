import { buildDeck } from '../../src/rules/cards';
import { canFlee, flee, newGame, options, resolve, type GameState } from '../../src/rules/game';
import { HERO_ORDER, HEROES } from '../../src/rules/heroes';
import { codeFromString, hash32, mulberry32, type HeroId } from '../../src/rules/seed';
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
test('decodeMoves rejects malformed moves', () => {
  for (const bad of ['u', '-1u', '4u', '1.0b', '01w', '0x', '0', 'f']) expect(() => decodeMoves(bad)).toThrow(`Bad move "${bad}"`);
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

/** Exhaustive search through the real engine: the reference the solver must agree with. */
function winnable(s: GameState): boolean {
  if (s.status === 'won') return true;
  if (s.status === 'dead') return false;
  const next: GameState[] = [];
  s.room.forEach((c, i) => {
    if (c.kind !== 'monster') return next.push(resolve(s, i, 'use'));
    const o = options(s, i);
    if (o.fireball) next.push(resolve(s, i, 'fireball'));
    if (o.weapon) next.push(resolve(s, i, 'weapon'));
    next.push(resolve(s, i, 'bare'));
  });
  if (canFlee(s).ok) next.push(flee(s));
  return next.some(winnable);
}

test.each(HERO_ORDER)('solver agrees with the engine on small %s positions, fresh or mid-room', hero => {
  const rand = mulberry32(hash32('agree:' + hero));
  const pick = <T>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  const all = buildDeck();
  let wins = 0;
  for (let t = 0; t < 300; t++) {
    const pool = all.toSorted(() => rand() - 0.5).slice(0, 4 + Math.floor(rand() * 5));
    const resolvedInRoom = Math.floor(rand() * 3);
    const foughtInRoom = resolvedInRoom > 0 && rand() < 0.5;
    const room = pool.slice(resolvedInRoom, 4);
    const deck = pool.slice(4);
    const base = newGame({ mode: 'free', code: '7K3Q92XM', hero });
    const w = pick([null, ...all.filter(c => c.kind === 'weapon')]);
    const s: GameState = {
      ...base, room, deck, finalRoom: deck.length === 0, resolvedInRoom, foughtInRoom,
      potionUsedInRoom: Math.floor(rand() * (resolvedInRoom - +foughtInRoom + 1)),
      health: 1 + Math.floor(rand() * base.maxHealth),
      weapon: w && { card: w, lastKill: pick([null, 5, 9, 12]), kills: 0 },
      fleeStreak: Math.floor(rand() * (HEROES[hero].maxFleeStreak + 1)),
    };
    const line = solve(s, 1_000_000);
    expect([t, line !== null]).toEqual([t, winnable(s)]);
    if (line) wins++;
    expect(line ? replay(s, line).status : 'won').toBe('won');
  }
  expect(wins).toBeGreaterThan(10);
});

test('the Rogue search stays within its budget', () => {
  const steps = vi.spyOn(Array.prototype, 'toSorted'); // the search sorts the moves once per step
  try {
    expect(solve(newGame({ mode: 'free', code: codeFromString('rogue:0'), hero: 'rogue' }), 500)).toBeNull();
    expect(steps.mock.calls.length).toBeGreaterThan(400);
    expect(steps.mock.calls.length).toBeLessThanOrEqual(500);
  } finally { steps.mockRestore(); }
});

test('the Rogue is solved at least wherever a plain 20-health hero is', () => {
  const code = codeFromString('rogue:31'); // a deck the Ranger (no rule change) solves quickly
  expect(solve(newGame({ mode: 'free', code, hero: 'ranger' }), 300_000)).not.toBeNull();
  const s = newGame({ mode: 'free', code, hero: 'rogue' });
  const line = solve(s, 300_000);
  expect(line).not.toBeNull();
  expect(replay(s, line!).status).toBe('won');
});
