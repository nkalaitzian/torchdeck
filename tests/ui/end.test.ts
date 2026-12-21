// @vitest-environment jsdom
import { newGame, type GameState } from '../../src/rules/game';
import { shareLine } from '../../src/rules/share';
import { getState, go, setState } from '../../src/ui/app';

const root = () => document.getElementById('app')!;
const button = (text: string) => [...root().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === text)!;
const tick = () => new Promise(r => setTimeout(r, 0));

function finish(over: Partial<GameState>) {
  setState({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'barbarian' }), ...over });
  go({ name: 'end' });
}
function setClipboard(value: unknown) {
  Object.defineProperty(navigator, 'clipboard', { value, configurable: true });
}

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; setState(null); });

test('a run ending in the dungeon switches to the end screen', () => {
  setState(newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' }));
  setState({ ...getState()!, status: 'dead', health: -1, cleared: 12 });
  expect(root().textContent).toContain('You fell');
  expect(root().textContent).toContain('fell at 12/44');
});
test('victory shows health score, best and seed', () => {
  finish({ status: 'won', health: 7, cleared: 44 });
  expect(root().textContent).toContain('Victory');
  expect(root().textContent).toContain('7 HP');
  expect(root().textContent).toContain('7K3Q-92XM');
});
test('Play again starts the same code and hero', () => {
  finish({ status: 'dead', health: 0, cleared: 20 });
  button('Play again').click();
  const s = getState()!;
  expect([s.code, s.hero, s.mode, s.status, s.cleared]).toEqual(['7K3Q92XM', 'barbarian', 'free', 'playing', 0]);
  expect(root().querySelector('.dungeon')).toBeTruthy();
});
test('without a clipboard, Copy share reveals selectable text', async () => {
  setClipboard(undefined);
  finish({ status: 'won', health: 7, cleared: 44 });
  button('Copy share').click();
  await tick();
  const box = root().querySelector('textarea')!;
  expect(box.value).toBe(shareLine(getState()!));
  expect(box.readOnly).toBe(true);
  expect(root().textContent).toContain('Copy this text');
});
test('a rejected clipboard write also reveals the text', async () => {
  setClipboard({ writeText: () => Promise.reject(new Error('denied')) });
  finish({ status: 'won', health: 7, cleared: 44 });
  button('Copy seed').click();
  await tick(); await tick();
  expect(root().querySelector('textarea')!.value).toBe('7K3Q-92XM');
});
test('a working clipboard gets the share line', async () => {
  const writes: string[] = [];
  setClipboard({ writeText: (t: string) => { writes.push(t); return Promise.resolve(); } });
  finish({ status: 'won', health: 7, cleared: 44 });
  button('Copy share').click();
  await tick();
  expect(writes).toEqual([shareLine(getState()!)]);
  expect(root().querySelector('textarea')).toBeNull();
  expect(root().textContent).toContain('Copied');
});
