// @vitest-environment jsdom
import { buildDeck } from '../../src/rules/cards';
import { newGame, resolve, type GameState } from '../../src/rules/game';
import type { Twist } from '../../src/rules/twists';
import { bestFree, bestHero, loadRun } from '../../src/storage';
import { getState, go, restartRun, setState } from '../../src/ui/app';

const byId = new Map(buildDeck().map(c => [c.id, c]));
const cards = (ids: string[]) => ids.map(id => byId.get(id)!);
const root = () => document.getElementById('app')!;
const button = (text: string) => [...root().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent!.startsWith(text))!;
const spoken = () => document.getElementById('announce')!.textContent;
const both: Twist[] = ['darkness', 'current'];

function show(twists: Twist[], over: Partial<GameState> = {}) {
  setState({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight', twists }), ...over });
  go({ name: 'dungeon' });
}
beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; setState(null); });

test('Free Run has both switches, off by default; a daily has none', () => {
  go({ name: 'pick', mode: 'daily' });
  expect(root().querySelectorAll('.twist')).toHaveLength(0);
  go({ name: 'pick', mode: 'free' });
  expect([...root().querySelectorAll('.twist')].map(t => t.getAttribute('aria-pressed'))).toEqual(['false', 'false']);
  button('The current').click();
  button('Darkness').click();
  button('Enter the dungeon').click();
  expect(getState()!.twists).toEqual(both);
});
test('the Barbarian turns The current off', () => {
  go({ name: 'pick', mode: 'free' });
  button('The current').click();
  button('Barbarian').click();
  expect(button('The current').disabled).toBe(true);
  expect(button('The current').getAttribute('aria-pressed')).toBe('false');
  button('Knight').click();
  expect(button('The current').disabled).toBe(false);
});
test('the dark card gives nothing away, explains itself, and is named when it flips', () => {
  show(['darkness'], { room: cards(['H2', 'H3', 'D4', 'C9']), health: 10 });
  const dark = () => root().querySelector<HTMLButtonElement>('.card.dark')!;
  expect(root().querySelectorAll('.card')).toHaveLength(4);
  expect(root().querySelector('.room')!.innerHTML).not.toMatch(/Goblin|C9|Monster|♣|mon|>9</);
  dark().click();
  expect(getState()!.room).toHaveLength(4);
  expect(root().querySelector('.flee-notice')!.textContent).toBe('Play another card first');
  root().querySelector<HTMLButtonElement>('[data-id="H2"]')!.click();
  expect(dark()).toBeNull();
  expect(root().querySelector('[data-id="C9"]')).not.toBeNull();
  expect(spoken()).toContain('The dark card is Monster, Goblin, 9.');
  expect(button('Undo')).toBeUndefined();
});
test('Flee shows its price and pays it', () => {
  show(['current']);
  expect(button('Flee').textContent).toBe('Flee −2');
  button('Flee').click();
  expect(getState()!.health).toBe(18);
  expect(spoken()).toContain('18 of 20 health');
  expect(button('Flee').getAttribute('aria-disabled')).toBeNull();
});
test('twisted runs keep their twists on restart and their own bests', () => {
  show(both);
  restartRun();
  expect(getState()!.twists).toEqual(both);
  setState({ ...getState()!, status: 'won', health: 9 });
  expect(root().textContent).toContain('Darkness + The current');
  expect(bestFree('7K3Q92XM', 'knight')).toBeNull();
  expect(bestHero('knight')).toBeNull();
  expect(bestFree('7K3Q92XM', 'knight', both)).toMatchObject({ won: true, health: 9 });
  expect(bestFree('7K3Q92XM', 'knight', ['darkness'])).toBeNull();
});
test('a run saved before twists loads, undoes and draws', () => {
  const start = newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' });
  const i = start.room.findIndex(c => c.kind !== 'monster' || c.value < 20);
  const s = resolve(start, i, start.room[i].kind === 'monster' ? 'bare' : 'use');
  localStorage.setItem('torchdeck:run', JSON.stringify(s, (k, v) => k === 'twists' ? undefined : v));
  const loaded = loadRun('run')!;
  expect(loaded.twists).toEqual([]);
  setState(loaded);
  go({ name: 'dungeon' });
  button('Undo').click();
  expect(getState()!.twists).toEqual([]);
  expect(root().querySelectorAll('.card')).toHaveLength(4);
});
