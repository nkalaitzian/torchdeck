// @vitest-environment jsdom
import { buildDeck } from '../../src/rules/cards';
import { newGame, type GameState } from '../../src/rules/game';
import { loadRun } from '../../src/storage';
import { getState, go, setState, start } from '../../src/ui/app';
import { installInputLock } from '../../src/ui/inputlock';

const byId = new Map(buildDeck().map(c => [c.id, c]));
const cards = (ids: string[]) => ids.map(id => byId.get(id)!);
const root = () => document.getElementById('app')!;
const cardBtn = (id: string) => root().querySelector<HTMLButtonElement>(`.card[data-id="${id}"]`)!;
const button = (text: string) => [...root().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent!.startsWith(text));
function show(over: Partial<GameState> = {}) {
  setState({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'cleric' }), ...over });
  go({ name: 'dungeon' });
}

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; setState(null); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

test('a second tap right after a redraw is ignored', () => {
  vi.useFakeTimers();
  const uninstall = installInputLock();
  show({ room: cards(['H6', 'C9', 'C2', 'C3']), health: 10 });
  vi.advanceTimersByTime(1000);
  cardBtn('H6').click();
  expect(getState()!.health).toBe(16);
  root().querySelectorAll<HTMLButtonElement>('.room .card')[0].click(); // the Goblin slid under the finger
  expect(getState()!.health).toBe(16);
  vi.advanceTimersByTime(400);
  cardBtn('C9').click();
  expect(getState()!.health).toBe(7);
  uninstall();
});
test('a run can be left from the dungeon', () => {
  show();
  vi.spyOn(window, 'confirm').mockReturnValue(false);
  button('Leave')!.click();
  expect(getState()).not.toBeNull();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  button('Leave')!.click();
  expect(getState()).toBeNull();
  expect(loadRun()).toBeNull();
  expect(root().querySelector('.home')).toBeTruthy();
});
test('focus stays in the room and the result is announced', () => {
  show({ room: cards(['C2', 'C3', 'C4', 'H5']) });
  cardBtn('C3').focus();
  cardBtn('C3').click();
  expect(document.activeElement).toBe(root().querySelectorAll('.room .card')[1]);
  expect(document.getElementById('announce')!.textContent).toBe('Took 3 damage. 17 of 20 health.');
});
test('opening the chooser focuses its first option', () => {
  show({ room: cards(['C9', 'C2', 'C3', 'C4']), weapon: { card: byId.get('D7')!, lastKill: null, kills: 0 } });
  cardBtn('C9').click();
  expect(document.activeElement!.textContent).toBe('Weapon (take 2)');
});
test('saved runs load on browsers without Object.hasOwn (iOS < 15.4)', () => {
  const s = newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' });
  // A plain fake storage: jsdom's localStorage and vitest's spies use hasOwn themselves.
  const real = Object.getOwnPropertyDescriptor(window, 'localStorage')!;
  const fake = { getItem: () => JSON.stringify(s), setItem() {}, removeItem() {} };
  Object.defineProperty(window, 'localStorage', { value: fake, configurable: true });
  const hasOwn = Object.hasOwn;
  // @ts-expect-error simulate an old browser
  delete Object.hasOwn;
  let code: string | undefined;
  try { code = loadRun()?.code; } finally {
    Object.hasOwn = hasOwn;
    Object.defineProperty(window, 'localStorage', real);
  }
  expect(code).toBe('7K3Q92XM');
});
test('a saved run that cannot be drawn is dropped and Home is shown', () => {
  const s = { ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' }), room: [{}], maxHealth: 20 };
  localStorage.setItem('torchdeck:run', JSON.stringify(s));
  start();
  expect(root().querySelector('.home')).toBeTruthy();
  expect(localStorage.getItem('torchdeck:run')).toBeNull();
});
