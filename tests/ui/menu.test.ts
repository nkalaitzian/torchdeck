// @vitest-environment jsdom
import { newGame, type GameState } from '../../src/rules/game';
import { loadRun } from '../../src/storage';
import { getState, go, setState } from '../../src/ui/app';

const root = () => document.getElementById('app')!;
const button = (text: string) => [...root().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent!.includes(text));
const menuBtn = () => root().querySelector<HTMLButtonElement>('button[aria-label="Menu"]')!;
function show(over: Partial<GameState> = {}) {
  setState({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'cleric' }), ...over });
  go({ name: 'dungeon' });
}

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; setState(null); });
afterEach(() => { vi.restoreAllMocks(); });

test('the dungeon has no Leave run link', () => {
  show();
  expect(button('Leave')).toBeUndefined();
});
test('the menu opens with Resume focused; Resume and Escape close it', () => {
  show();
  const before = getState();
  menuBtn().click();
  expect(root().querySelector('.menu-sheet')).toBeTruthy();
  expect(document.activeElement!.textContent).toBe('Resume');
  expect(root().textContent).toContain('Your run is saved. Continue it from Home.');
  button('Resume')!.click();
  expect(root().querySelector('.menu-sheet')).toBeNull();
  expect(document.activeElement).toBe(menuBtn());
  menuBtn().click();
  root().querySelector('.menu-sheet')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect(root().querySelector('.menu-sheet')).toBeNull();
  menuBtn().click();
  root().querySelector<HTMLElement>('.menu-backdrop')!.click();
  expect(root().querySelector('.menu-sheet')).toBeNull();
  expect(getState()).toBe(before);
});
test('Exit to menu keeps the run and Home offers to continue it', () => {
  show();
  const s = getState()!;
  menuBtn().click();
  button('Save & Exit to menu')!.click();
  expect(root().querySelector('.home')).toBeTruthy();
  expect(getState()).toBe(s);
  expect(loadRun('run')!.code).toBe(s.code);
  const cont = button('Continue run')!;
  expect(cont.textContent).toContain(`Free · Cleric · 20 HP · ${s.deck.length + s.room.length} cards left`);
  cont.click();
  expect(root().querySelector('.dungeon')).toBeTruthy();
});
test('Home has no Continue run card without a saved run', () => {
  go({ name: 'home' });
  expect(button('Continue run')).toBeUndefined();
  expect(button('About')).toBeTruthy();
});
test('How to play and About from the menu go back to the dungeon', () => {
  show();
  menuBtn().click();
  button('How to play')!.click();
  expect(root().querySelector('.howto')).toBeTruthy();
  button('Back')!.click();
  expect(root().querySelector('.dungeon')).toBeTruthy();
  menuBtn().click();
  button('About')!.click();
  expect(root().querySelector('.about')).toBeTruthy();
  button('Back')!.click();
  expect(root().querySelector('.dungeon')).toBeTruthy();
});
test('About from Home goes back Home and links out in a new tab', () => {
  go({ name: 'home' });
  button('About')!.click();
  const links = [...root().querySelectorAll('a')];
  const kofi = links.find(a => a.textContent!.includes('Support on Ko-fi'))!;
  const gh = links.find(a => a.textContent!.includes('Source on GitHub'))!;
  expect(kofi.getAttribute('href')).toBe('https://ko-fi.com/pastouris');
  expect(gh.getAttribute('href')).toBe('https://github.com/nkalaitzian/torchdeck');
  for (const a of [kofi, gh]) {
    expect(a.getAttribute('target')).toBe('_blank');
    expect(a.getAttribute('rel')).toBe('noopener');
  }
  expect(root().textContent).toContain('No ads, no accounts, no tracking.');
  expect(root().querySelector('.credit')!.textContent).toBe('Room rules inspired by the solitaire card game Scoundrel by Zach Gage and Kurt Bieg.');
  expect(root().textContent!.match(/Scoundrel/g)).toHaveLength(1);
  button('Back')!.click();
  expect(root().querySelector('.home')).toBeTruthy();
});
/** What the sheet asks; answering no leaves it. */
const asked = () => root().querySelector('.ask p')?.textContent;
const yes = () => root().querySelector<HTMLButtonElement>('.ask .yes')!.click();
test('starting a new run over a saved one asks first', () => {
  show();
  const old = getState()!;
  go({ name: 'pick', mode: 'free' });
  button('Enter the dungeon')!.click();
  expect(asked()).toBe("Replace your saved run? It won't count toward your bests.");
  button('Cancel')!.click();
  expect(asked()).toBeUndefined();
  expect(getState()).toBe(old);
  expect(root().querySelector('.pick')).toBeTruthy();
  button('Enter the dungeon')!.click();
  yes();
  expect(getState()).not.toBe(old);
  expect(root().querySelector('.dungeon')).toBeTruthy();
});
test('no confirm when there is no saved run', () => {
  go({ name: 'pick', mode: 'free' });
  button('Enter the dungeon')!.click();
  expect(asked()).toBeUndefined();
  expect(root().querySelector('.dungeon')).toBeTruthy();
});
test('the Ko-fi line shows after a win only', () => {
  setState({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' }), status: 'won', health: 7, cleared: 44 });
  go({ name: 'end' });
  const a = root().querySelector<HTMLAnchorElement>('.kofi a')!;
  expect(root().querySelector('.kofi')!.textContent).toContain('Enjoying Torchdeck?');
  expect(a.textContent).toContain('Buy me a coffee');
  expect(a.getAttribute('href')).toBe('https://ko-fi.com/pastouris');
  expect(a.getAttribute('target')).toBe('_blank');
  setState({ ...getState()!, status: 'dead', health: 0 });
  go({ name: 'end' });
  expect(root().querySelector('.kofi')).toBeNull();
});
test.each([
  { mode: 'free', code: '7K3Q92XM', hero: 'cleric' },
  { mode: 'daily', code: '7K3Q92XM', hero: 'mage', dateKey: '2026-12-21' }, // always in the past; it stays that daily
] as const)('Restart run asks first, then deals the same $mode run again', opts => {
  const fresh = newGame(opts);
  show({ ...fresh, health: 3 });
  const s = getState();
  menuBtn().click();
  button('Restart run')!.click();
  expect(asked()).toBe("Restart this run from the first room? This attempt won't count toward your bests.");
  button('Cancel')!.click();
  expect(asked()).toBeUndefined();
  expect(getState()).toBe(s);
  expect(root().querySelector('.menu-sheet')).toBeTruthy();
  button('Restart run')!.click();
  yes();
  expect(getState()).toEqual(fresh);
  expect(loadRun('run')).toEqual(fresh);
  expect(root().querySelector('.dungeon')).toBeTruthy();
  expect(root().querySelector('.menu-sheet')).toBeNull();
  expect(Object.keys(localStorage).filter(k => k.includes('best:'))).toEqual([]);
});
test('Abandon run asks first, then drops the run and goes Home', () => {
  show();
  const s = getState();
  menuBtn().click();
  button('Abandon run')!.click();
  expect(asked()).toBe("Abandon this run? It won't count toward your bests.");
  button('Cancel')!.click();
  expect(asked()).toBeUndefined();
  expect(getState()).toBe(s);
  expect(root().querySelector('.menu-sheet')).toBeTruthy();
  button('Abandon run')!.click();
  yes();
  expect(getState()).toBeNull();
  expect(loadRun('run')).toBeNull();
  expect(root().querySelector('.home')).toBeTruthy();
  expect(button('Continue run')).toBeUndefined();
});
