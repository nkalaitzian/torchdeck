import { buildDeck } from '../../src/rules/cards';
import { canFlee, flee, isDark, newGame, options, resolve, type GameState, type How } from '../../src/rules/game';
import { HERO_ORDER, type HeroId } from '../../src/rules/heroes';
import { codeFromString, mulberry32 } from '../../src/rules/seed';
import { shareLine } from '../../src/rules/share';
import { solve } from '../../src/rules/solver';
import type { Twist } from '../../src/rules/twists';

const byId = new Map(buildDeck().map(c => [c.id, c]));
const cards = (ids: string[]) => ids.map(id => byId.get(id)!);
const run = (twists: Twist[], over: Partial<GameState> = {}, hero: HeroId = 'knight'): GameState =>
  ({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero, twists }), ...over });
const darkCards = (s: GameState) => s.room.map((_, i) => i).filter(i => isDark(s, i));

test('Darkness: the last card dealt is dark until another card is played', () => {
  let s = run(['darkness'], { room: cards(['H2', 'H3', 'D4', 'C5']) });
  expect(darkCards(s)).toEqual([3]);
  expect(() => resolve(s, 3, 'bare')).toThrow('face down');
  expect(options(s, 3)).toMatchObject({ bare: false, weapon: false, fireball: false });
  s = resolve(s, 0, 'use');
  expect(darkCards(s)).toEqual([]);
  expect(s.undo).toBeNull();
  s = resolve(resolve(s, 0, 'use'), 0, 'use');
  expect(s.room[0].id).toBe('C5'); // the leftover is known, so a new card is dark
  expect(darkCards(s)).toEqual([3]);
  expect(darkCards(flee(s))).toEqual([3]);
});
test('Rage cannot hit the face-down card', () => {
  const s = run(['darkness'], { room: cards(['H2', 'H3', 'D4', 'C5']) }, 'barbarian');
  expect(options(s, 3).fireball).toBe(false);
  expect(() => resolve(s, 3, 'fireball')).toThrow('face down');
});
test('Darkness: a lone card is never dark; without the twist nothing is', () => {
  expect(darkCards(run(['darkness'], { room: cards(['C5']), deck: [], finalRoom: true }))).toEqual([]);
  expect(darkCards(run([]))).toEqual([]);
});
test('The current: flee room after room for 2 health, never to death', () => {
  let s = flee(flee(run(['current'], { health: 7 })));
  expect(s.health).toBe(3);
  expect(s.stats).toMatchObject({ fled: 2, damageTaken: 4 });
  s = flee(s);
  expect(s.health).toBe(1);
  expect(canFlee(s)).toEqual({ ok: false, reason: 'Fleeing costs 2 health' });
  expect(canFlee(run(['current'], { health: 2 })).ok).toBe(false);
  expect(canFlee(run(['current'], { finalRoom: true })).reason).toBe('Last room');
  expect(canFlee(run(['current'], { resolvedInRoom: 1 })).reason).toBe('Room already started');
  expect(canFlee(run(['current'], { resolvedInRoom: 1 }, 'rogue')).ok).toBe(true);
});
test('without The current, fleeing is free and not twice in a row', () => {
  const s = flee(run(['darkness']));
  expect(s.health).toBe(20);
  expect(canFlee(s).ok).toBe(false);
});
test('twists have one order, and the Barbarian has no use for The current', () => {
  expect(run(['current', 'darkness']).twists).toEqual(['darkness', 'current']);
  expect(run(['current', 'darkness'], {}, 'barbarian').twists).toEqual(['darkness']);
  expect(newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' }).twists).toEqual([]);
});
test('the share line names the twists; the solver refuses them', () => {
  const s = run(['darkness', 'current'], { status: 'won', health: 5 });
  expect(shareLine(s)).toBe('Torchdeck Free · Knight · Darkness + The current · 5 HP · 7K3Q-92XM');
  expect(() => solve(run(['darkness']), 10)).toThrow('twists');
});

test('random play always reaches an end, with every hero and twist', () => {
  const combos: Twist[][] = [['darkness'], ['current'], ['darkness', 'current']];
  const ends = new Set<string>();
  for (const hero of HERO_ORDER) for (const twists of combos) for (let n = 0; n < 25; n++) {
    const rand = mulberry32(n * 7919 + 1);
    // Plenty of health, so many runs get to the last room.
    let s: GameState = { ...newGame({ mode: 'free', code: codeFromString(`twist:${n}`), hero, twists }), health: 150, maxHealth: 150 };
    for (let step = 0; s.status === 'playing'; step++) {
      expect(step).toBeLessThan(500);
      if (canFlee(s).ok && rand() < 0.15) { s = flee(s); continue; }
      const moves: [number, How][] = [];
      s.room.forEach((c, i) => {
        if (isDark(s, i)) return;
        if (c.kind !== 'monster') { moves.push([i, 'use']); return; }
        const o = options(s, i);
        moves.push([i, o.weapon ? 'weapon' : 'bare']);
      });
      expect(moves.length).toBeGreaterThan(0);
      s = resolve(s, ...moves[Math.floor(rand() * moves.length)]);
    }
    ends.add(s.status);
  }
  expect(ends).toEqual(new Set(['won', 'dead']));
});
