// @vitest-environment jsdom
import { buildDeck } from '../src/rules/cards';
import { upgradeDue } from '../src/rules/endless';
import { canFlee, emptyStats, newGame, resolve, type GameState } from '../src/rules/game';
import {
  bestDaily, bestEndless, bestFree, bestHero, clearRun, dailyRecord, dailyStreak, earnedFeats, keepEndlessScore, loadRun, loadSound, loadTheme, recordResult, saveRun, saveSound, saveTheme,
} from '../src/storage';

const cardsOf = (...ids: string[]) => ids.map(id => buildDeck().find(c => c.id === id)!);
beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

const free = (over: Partial<GameState> = {}) =>
  ({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' }), ...over });
const daily = (over: Partial<GameState> = {}) =>
  ({ ...newGame({ mode: 'daily', code: '7K3Q92XM', hero: 'mage', dateKey: '2026-12-25' }), ...over });

test('theme defaults to torchlit and round-trips', () => {
  expect(loadTheme()).toBe('torchlit');
  saveTheme('parchment');
  expect(loadTheme()).toBe('parchment');
  localStorage.setItem('torchdeck:theme', 'neon');
  expect(loadTheme()).toBe('torchlit');
});
test('run round-trips and clears', () => {
  const s = free();
  saveRun(s);
  expect(loadRun('run')).toEqual(s);
  clearRun('run');
  expect(loadRun('run')).toBeNull();
});
test('corrupt or old saved runs are discarded', () => {
  const bad = ['{bad', 'null', '42', JSON.stringify({ ...free(), v: 0 }),
    JSON.stringify({ ...free(), deck: undefined }), JSON.stringify({ ...free(), room: 'x' }),
    JSON.stringify({ ...free(), hero: 'wizard' })];
  for (const raw of bad) {
    localStorage.setItem('torchdeck:run', raw);
    expect(loadRun('run')).toBeNull();
    expect(localStorage.getItem('torchdeck:run')).toBeNull();
  }
});
test('a free result never changes bestDaily', () => {
  recordResult(free({ status: 'won', health: 12, cleared: 44 }));
  expect(bestDaily('2026-12-25')).toBeNull();
  expect(bestFree('7K3Q92XM', 'knight')).toEqual({ won: true, health: 12, cleared: 44 });
  expect(bestHero('knight')).toEqual({ won: true, health: 12, cleared: 44 });
  expect(bestHero('mage')).toBeNull();
});
test('a worse daily result does not replace a better one', () => {
  recordResult(daily({ status: 'won', health: 9, cleared: 44 }));
  recordResult(daily({ status: 'dead', health: -2, cleared: 40 }));
  recordResult(daily({ status: 'won', health: 4, cleared: 44 }));
  expect(bestDaily('2026-12-25')).toEqual({ won: true, health: 9, cleared: 44 });
  recordResult(daily({ status: 'won', health: 15, cleared: 44 }));
  expect(bestDaily('2026-12-25')).toEqual({ won: true, health: 15, cleared: 44 });
  expect(bestHero('mage')).toBeNull();
});
test('an unfinished run records nothing', () => {
  recordResult(free());
  expect(bestFree('7K3Q92XM', 'knight')).toBeNull();
});
test('storage failures degrade to nothing saved', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceeded'); });
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
  expect(() => { saveTheme('flat'); saveRun(free()); recordResult(free({ status: 'won', health: 3, cleared: 44 })); clearRun('run'); }).not.toThrow();
  expect(loadTheme()).toBe('torchlit');
  expect(loadRun('run')).toBeNull();
  expect(bestDaily('2026-12-25')).toBeNull();
});
test('a run saved before stats existed loads with defaults and keeps playing', async () => {
  const old = free() as Record<string, unknown>;
  delete old.stats; delete old.killedBy; delete old.slots;
  old.weapon = { card: (free().room[0]), lastKill: null };
  localStorage.setItem('torchdeck:run', JSON.stringify(old));
  const s = loadRun('run')!;
  expect(s.stats).toEqual(emptyStats());
  expect(s.killedBy).toBeNull();
  expect(s.weapon!.kills).toBe(0);
  expect(s.slots).toEqual([0, 1, 2, 3]);
  expect(() => resolve(s, 1, s.room[1].kind === 'monster' ? 'bare' : 'use')).not.toThrow();
});
test('undo survives a reload; a save without one, or with a broken one, still loads', async () => {
  const s = free();
  const next = resolve(s, 0, s.room[0].kind === 'monster' ? 'bare' : 'use');
  saveRun(next);
  expect(loadRun('run')).toEqual(next);
  for (const undo of [undefined, 42, { v: 1 }]) {
    localStorage.setItem('torchdeck:run', JSON.stringify({ ...next, undo }));
    expect(loadRun('run')).toEqual({ ...next, undo: null });
  }
});
test('a Barbarian saved before Rage finishes without it', async () => {
  const { options } = await import('../src/rules/game');
  const run = newGame({ mode: 'free', code: '7K3Q92XM', hero: 'barbarian' });
  saveRun({ ...run, room: buildDeck().slice(0, 4), fireballs: 0 });
  const s = loadRun('run')!;
  expect(s.fireballs).toBe(0);
  expect(options(s, 0)).toMatchObject({ bare: true, fireball: false });
});
test('sound settings have defaults and round-trip', () => {
  expect(loadSound()).toEqual({ music: 'match', musicVolume: 40, effectsVolume: 70 });
  saveSound({ music: 'lute', musicVolume: 0, effectsVolume: 100 });
  expect(loadSound()).toEqual({ music: 'lute', musicVolume: 0, effectsVolume: 100 });
});
test('each bad sound value falls back on its own', () => {
  const load = (raw: string) => { localStorage.setItem('torchdeck:sound', raw); return loadSound(); };
  const defaults = { music: 'match', musicVolume: 40, effectsVolume: 70 };
  for (const raw of ['{bad', 'null', '42', '{}']) expect(load(raw)).toEqual(defaults);
  expect(load('{"music":"polka","musicVolume":10,"effectsVolume":101}')).toEqual({ ...defaults, musicVolume: 10 });
  expect(load('{"music":"off","musicVolume":"9","effectsVolume":-1}')).toEqual({ ...defaults, music: 'off' });
});

describe('daily streak and win record', () => {
  const finish = (dateKey: string, onTime: boolean, won = false) =>
    recordResult(daily({ dateKey, onTime, status: won ? 'won' : 'dead', health: won ? 5 : 0, cleared: won ? 44 : 20 }));

  test('a finished daily counts for its day, win or lose, once', () => {
    finish('2026-12-23', true);
    finish('2026-12-24', true, true);
    finish('2026-12-24', true);
    expect(dailyStreak('2026-12-24')).toBe(2);
    expect(dailyRecord()).toEqual({ won: 1, played: 2 });
  });
  test('a late play counts in the record but not in the streak', () => {
    finish('2026-12-23', false, true);
    finish('2026-12-24', true);
    expect(dailyStreak('2026-12-24')).toBe(1);
    expect(dailyRecord()).toEqual({ won: 1, played: 2 });
  });
  test('free runs and unfinished dailies change neither', () => {
    recordResult(free({ status: 'won', health: 12, cleared: 44 }));
    recordResult(daily({ onTime: true }));
    expect(dailyStreak('2026-12-25')).toBe(0);
    expect(dailyRecord()).toEqual({ won: 0, played: 0 });
  });
  test('bests from before the streak existed count as on time; later late plays do not', () => {
    for (const d of ['2026-12-22', '2026-12-23']) {
      localStorage.setItem(`torchdeck:best:daily:${d}`, JSON.stringify({ won: false, health: 0, cleared: 9 }));
    }
    finish('2026-12-24', false); // the first thing to happen after the update
    expect(dailyStreak('2026-12-23')).toBe(2);
    expect(dailyStreak('2026-12-25')).toBe(0);
  });
  test('broken entries are ignored', () => {
    localStorage.setItem('torchdeck:ontime', '{bad');
    localStorage.setItem('torchdeck:best:daily:2026-12-23', '{bad');
    localStorage.setItem('torchdeck:best:daily:2026-12-24', JSON.stringify({ won: true, health: 3, cleared: 44 }));
    expect(dailyRecord()).toEqual({ won: 1, played: 1 });
    expect(dailyStreak('2026-12-24')).toBe(1);
  });
  test('a daily saved before the update counts when it is finished', () => {
    const { onTime: _, ...old } = daily();
    localStorage.setItem('torchdeck:run', JSON.stringify(old));
    expect(loadRun('run')!.onTime).toBe(true);
    const { onTime: __, ...oldFree } = free();
    localStorage.setItem('torchdeck:run', JSON.stringify(oldFree));
    expect(loadRun('run')!.onTime).toBe(false);
  });
  test('storage failures give an empty streak and record', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceeded'); });
    vi.spyOn(Storage.prototype, 'key').mockImplementation(() => { throw new Error('SecurityError'); });
    expect(dailyStreak('2026-12-24')).toBe(0);
    expect(dailyRecord()).toEqual({ won: 0, played: 0 });
  });
});

test('a run saved before Endless loads with no rooms or upgrades, and its Undo still works', () => {
  const s = resolve(free({ room: cardsOf('H2', 'H3', 'D4', 'D5') }), 0, 'use');
  const old = JSON.parse(JSON.stringify(s));
  for (const run of [old, old.undo]) { delete run.rooms; delete run.upgrades; }
  localStorage.setItem('torchdeck:run', JSON.stringify(old));
  const loaded = loadRun('run')!;
  expect(loaded).toEqual(s);
  expect(canFlee(loaded.undo!).ok).toBe(true);
});
test('an Endless run saved at an upgrade comes back waiting', () => {
  const s: GameState = { ...newGame({ mode: 'endless', code: '7K3Q92XM', hero: 'knight' }), rooms: 5, resolvedInRoom: 3, room: cardsOf('C9'), slots: [2] };
  saveRun(s);
  expect(loadRun('endless')).toEqual(s);
  expect(upgradeDue(loadRun('endless')!)).toBe(true);
});

const endless = (over: Partial<GameState> = {}) =>
  ({ ...newGame({ mode: 'endless', code: '7K3Q92XM', hero: 'knight' }), ...over });
const died = (rooms: number, over: Partial<GameState> = {}) => endless({ status: 'dead', health: -2, rooms, ...over });
const bestKeys = () => Object.keys(localStorage).filter(k => k.startsWith('torchdeck:best:'));

test('a dead Endless run saves only its hero\'s Endless best, and only when better', () => {
  recordResult(died(12));
  recordResult(died(9));
  expect(bestKeys()).toEqual(['torchdeck:best:endless:knight']);
  expect(bestEndless('knight')).toEqual({ won: false, health: 0, cleared: 36 });
});
test('leaving an Endless run keeps its rooms, with no feats; nothing else is kept', () => {
  for (const s of [null, endless({ rooms: 0 }), died(5), free({ rooms: 5 }), daily({ rooms: 5 })]) keepEndlessScore(s);
  expect(bestKeys()).toEqual([]);
  keepEndlessScore(endless({ rooms: 40 }));
  expect(bestEndless('knight')!.cleared).toBe(120);
  expect(earnedFeats()).toEqual([]);
});
test('Bottomless and Giant slayer come with the run that died', () => {
  expect(recordResult(died(30, { stats: { ...emptyStats(), acesSlain: 1 } }))).toEqual(['giant-slayer', 'bottomless']);
});
