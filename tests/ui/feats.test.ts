// @vitest-environment jsdom
import { HERO_ORDER } from '../../src/rules/heroes';
import { emptyStats, newGame, type GameState } from '../../src/rules/game';
import { earnedFeats, exportProgress, importProgress, loadRun, readProgress, recordResult } from '../../src/storage';
import { currentScreen, go, setState } from '../../src/ui/app';

const root = () => document.getElementById('app')!;
const save = (key: string, value: unknown) => localStorage.setItem(`torchdeck:${key}`, JSON.stringify(value));
const won = (health = 3) => ({ won: true, health, cleared: 44 });
const run = (over: Partial<GameState> = {}): GameState => ({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' }), ...over });
/** Plays a run to its end: from playing to finished, as the dungeon does. */
function finish(over: Partial<GameState> = {}): void {
  setState(run());
  setState(run({ status: 'won', health: 9, cleared: 44, stats: { ...emptyStats(), fled: 1, potionsWasted: 1 }, ...over }));
}

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; setState(null); });

test('a finished run earns feats once, and the end screen names the new ones', () => {
  finish();
  expect(root().querySelector('.new-feats')!.textContent).toBe('🏆 New feat: First light');
  expect(document.getElementById('announce')!.textContent).toBe('New feat: First light');
  finish({ stats: { ...emptyStats(), acesSlain: 1 } });
  expect(root().querySelector('.new-feats')!.textContent).toBe('🏆 New feats: Never look back · Giant slayer · Not a drop wasted');
  finish();
  expect(root().querySelector('.new-feats')).toBeNull();
  expect(earnedFeats()).toEqual(['first-light', 'never-look-back', 'giant-slayer', 'no-drop-wasted']);
});
test('a run in progress or abandoned earns nothing', () => {
  setState(run({ stats: { ...emptyStats(), acesSlain: 1 } }));
  setState(null);
  expect(earnedFeats()).toEqual([]);
  expect(recordResult(run({ stats: { ...emptyStats(), acesSlain: 1 } }))).toEqual([]);
});
test('saved bests from before feats are credited for what they prove', () => {
  save('best:hero:mage:darkness', won());
  expect(earnedFeats()).toEqual(['first-light', 'into-the-dark']);
  localStorage.clear();
  save('best:hero:mage:darkness', { won: false, health: 0, cleared: 40 });
  save('best:hero:mage:current', won()); // it doesn't say whether they fled
  expect(earnedFeats()).toEqual(['first-light']);
});
test('Full party counts heroes from dailies and Free Runs, with or without twists', () => {
  save('best:daily:2026-12-22', won()); // the Knight's day
  for (const hero of HERO_ORDER.slice(1, 7)) save(`best:hero:${hero}${hero === 'mage' ? ':darkness' : ''}`, won());
  go({ name: 'feats' });
  expect(root().querySelector('[data-feat=full-party]')!.textContent).toContain('7/8');
  expect(earnedFeats()).not.toContain('full-party');
  finish({ hero: HERO_ORDER[7] });
  expect(root().querySelector('.new-feats')!.textContent).toContain('Full party');
});
test('the Feats screen lists all nine, marks the earned ones, and opens from Home', () => {
  save('feats', ['giant-slayer', 'nonsense']);
  go({ name: 'home' });
  const open = root().querySelector<HTMLButtonElement>('.open-feats')!;
  expect(open.textContent).toContain('1 of 9');
  open.click();
  expect(currentScreen().name).toBe('feats');
  expect(root().querySelector('.sub')!.textContent).toBe('1 of 9 earned');
  const rows = [...root().querySelectorAll<HTMLElement>('[data-feat]')];
  expect(rows).toHaveLength(9);
  expect(rows.filter(r => r.classList.contains('earned')).map(r => r.dataset.feat)).toEqual(['giant-slayer']);
  expect(root().querySelector('[data-feat=giant-slayer]')!.textContent).toContain('Earned');
  expect(root().querySelector('[data-feat=untouched]')!.textContent).toContain('Not yet');
});
test('feats travel with the progress file; an import adds and never removes', () => {
  save('feats', ['giant-slayer']);
  const text = exportProgress();
  save('feats', ['untouched']);
  const p = readProgress(text, '2026-12-25');
  if (typeof p === 'string') throw new Error(p);
  importProgress(p);
  expect(earnedFeats()).toEqual(['giant-slayer', 'untouched']);
  const old = readProgress(JSON.stringify({ app: 'torchdeck', version: 1, bests: {}, feats: ['x', 5] }), '2026-12-25');
  if (typeof old === 'string') throw new Error(old);
  expect(old.feats).toEqual([]);
  importProgress(old);
  expect(earnedFeats()).toEqual(['giant-slayer', 'untouched']);
});
test('a run saved before feats still loads, and so does its Undo', () => {
  const { acesSlain: _, ...stats } = emptyStats();
  save('run', { ...run(), stats, undo: { ...run(), stats } });
  expect(loadRun('run')!.stats.acesSlain).toBe(0);
  expect(loadRun('run')!.undo!.stats.acesSlain).toBe(0);
});
