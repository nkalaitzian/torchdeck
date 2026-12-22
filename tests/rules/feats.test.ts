import { buildDeck } from '../../src/rules/cards';
import { FEATS, type FeatId } from '../../src/rules/feats';
import { emptyStats, newGame, resolve, type GameState, type RunStats } from '../../src/rules/game';

const earned = (id: FeatId, over: Partial<GameState> = {}, stats: Partial<RunStats> = {}) => {
  const s: GameState = {
    ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' }), status: 'won', health: 9, cleared: 44,
    ...over, stats: { ...emptyStats(), fled: 1, potionsWasted: 1, ...stats },
  };
  return FEATS.find(f => f.id === id)!.earnedBy!(s);
};
const lost = { status: 'dead', health: 0 } as const;

// Each: what earns it, then what just misses it.
test.each<[FeatId, [Partial<GameState>, Partial<RunStats>?], [Partial<GameState>, Partial<RunStats>?][]]>([
  ['first-light', [{ health: 1 }], [[{ ...lost, cleared: 43 }]]],
  ['never-look-back', [{}, { fled: 0 }], [[{}, { fled: 1 }], [lost, { fled: 0 }], [{ hero: 'barbarian' }, { fled: 0 }]]],
  ['giant-slayer', [lost, { acesSlain: 1 }], [[{}, { acesSlain: 0, weaponKills: 20 }]]],
  ['untouched', [{ health: 20 }], [[{ health: 19 }], [{ hero: 'barbarian', health: 20, maxHealth: 26 }]]],
  ['no-drop-wasted', [{}, { potionsWasted: 0 }], [[{}, { potionsWasted: 1 }], [lost, { potionsWasted: 0 }]]],
  ['into-the-dark', [{ twists: ['darkness'] }], [[{ twists: ['current'] }], [{ ...lost, twists: ['darkness'] }]]],
  ['bottomless', [{ ...lost, mode: 'endless', rooms: 30 }], [[{ ...lost, mode: 'endless', rooms: 29 }], [{ mode: 'daily', rooms: 30 }]]],
  ['against-the-current', [{ twists: ['current'] }, { fled: 1 }], [[{ twists: ['current'] }, { fled: 0 }], [{ twists: ['darkness'] }, { fled: 1 }], [{ ...lost, twists: ['current'] }, { fled: 2 }]]],
])('%s', (id, hit, misses) => {
  expect(earned(id, ...hit)).toBe(true);
  for (const miss of misses) expect(earned(id, ...miss)).toBe(false);
});
test('Full party is not earned by one run', () => {
  expect(FEATS.find(f => f.id === 'full-party')!.earnedBy).toBeUndefined();
});
test('an Ace counts as slain only with a weapon, and only if you survive it', () => {
  const card = (id: string) => buildDeck().find(c => c.id === id)!;
  const s: GameState = {
    ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' }), room: ['C14', 'S13', 'H5', 'H6'].map(card),
    weapon: { card: card('D10'), lastKill: null, kills: 0 },
  };
  expect(resolve(s, 0, 'weapon').stats.acesSlain).toBe(1);
  expect(resolve(s, 0, 'bare').stats.acesSlain).toBe(0);
  expect(resolve(s, 1, 'weapon').stats.acesSlain).toBe(0);
  expect(resolve({ ...s, health: 4 }, 0, 'weapon')).toMatchObject({ status: 'dead', stats: { acesSlain: 0 } });
});
