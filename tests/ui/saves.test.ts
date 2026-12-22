// @vitest-environment jsdom
import { newGame, type GameState, type Mode } from '../../src/rules/game';
import { bestEndless, loadRun, saveRun } from '../../src/storage';
import { getState, go, restartRun, setState, start } from '../../src/ui/app';

vi.mock('../../src/audio', () => ({ playEffect: () => {}, refreshMusic: () => {}, startAudio: () => {} }));

const root = () => document.getElementById('app')!;
const buttons = () => [...root().querySelectorAll<HTMLButtonElement>('button')];
const button = (text: string) => buttons().find(b => b.textContent!.includes(text))!;
const continues = () => buttons().filter(b => b.classList.contains('continue'));
const asked = () => root().querySelector('.ask p')?.textContent;
const click = (text: string) => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 1000); // past the input lock
  button(text).click();
};
const run = (mode: Mode, over: Partial<GameState> = {}) =>
  ({ ...newGame({ mode, code: '7K3Q92XM', hero: 'knight' }), ...over });
/** Memory and storage both empty: setState(null) drops only the open run. */
function reset() {
  for (const mode of ['free', 'endless'] as const) { setState(run(mode)); setState(null); }
  localStorage.clear();
}

beforeEach(() => { document.body.innerHTML = '<div id="app"></div>'; go({ name: 'home' }); reset(); });

test('starting a daily leaves the Endless run where it was, without asking', () => {
  setState(run('endless', { rooms: 22 }));
  go({ name: 'pick', mode: 'daily' });
  click('Enter the dungeon');
  expect(asked()).toBeUndefined();
  expect(getState()!.mode).toBe('daily');
  expect(loadRun('endless')!.rooms).toBe(22);
  expect(bestEndless('knight')).toBeNull();
});
test('Home offers both runs, and each continues its own', () => {
  setState(run('endless', { rooms: 22 }));
  setState(run('free'));
  go({ name: 'home' });
  expect(continues().map(b => b.textContent)).toEqual([expect.stringContaining('Free · '), expect.stringContaining('Room 23')]);
  click('Room 23');
  expect(getState()!.mode).toBe('endless');
  go({ name: 'home' });
  click('Free · ');
  expect(getState()!.mode).toBe('free');
});
test('abandoning or restarting the other run leaves the Endless run and its rooms alone', () => {
  setState(run('endless', { rooms: 22 }));
  setState(run('free', { rooms: 3 }));
  restartRun();
  go({ name: 'dungeon' });
  root().querySelector<HTMLButtonElement>('button[aria-label="Menu"]')!.click();
  click('Abandon run');
  root().querySelector<HTMLButtonElement>('.ask .yes')!.click();
  expect(bestEndless('knight')).toBeNull();
  go({ name: 'home' });
  expect(continues()).toHaveLength(1);
  expect(continues()[0].textContent).toContain('Room 23');
});
test('a daily still asks before replacing a Free Run', () => {
  setState(run('free'));
  go({ name: 'pick', mode: 'daily' });
  click('Enter the dungeon');
  expect(asked()).toBe("Replace your saved run? It won't count toward your bests.");
});
test('an Endless run saved before it had its own save survives a daily', () => {
  localStorage.setItem('torchdeck:run', JSON.stringify(run('endless', { rooms: 7 })));
  expect(loadRun('run')).toBeNull();
  expect(loadRun('endless')!.rooms).toBe(7);
  saveRun(run('daily'));
  expect(loadRun('endless')!.rooms).toBe(7);
});
test('an old save that finds an Endless run already there keeps its rooms as a best', () => {
  saveRun(run('endless', { rooms: 2 }));
  localStorage.setItem('torchdeck:run', JSON.stringify(run('endless', { rooms: 9 })));
  expect(loadRun('endless')!.rooms).toBe(2);
  expect(bestEndless('knight')!.cleared).toBe(27);
});
test('opening the game with both runs shows Home with both', () => {
  saveRun(run('free'));
  saveRun(run('endless'));
  start();
  expect(continues()).toHaveLength(2);
});
test('opening the game with one run goes straight to it', () => {
  saveRun(run('endless'));
  start();
  expect(getState()!.mode).toBe('endless');
  expect(root().querySelector('.room')).toBeTruthy();
});
test('a saved run that cannot be drawn is dropped, and the other stays', () => {
  saveRun(run('free', { room: [{}] as never }));
  saveRun(run('endless', { rooms: 4 }));
  start();
  click('Free · ');
  expect(continues()).toHaveLength(1);
  expect(loadRun('run')).toBeNull();
  expect(loadRun('endless')!.rooms).toBe(4);
});
