// @vitest-environment jsdom
import { HERO_ORDER } from '../../src/rules/heroes';
import { newGame } from '../../src/rules/game';
import { loadRun } from '../../src/storage';
import { getState, go, openLink, setState, start } from '../../src/ui/app';

const root = () => document.getElementById('app')!;
const button = (text: string) => [...root().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === text)!;
const pressed = (selector: string) => [...root().querySelectorAll(selector)].map(b => b.getAttribute('aria-pressed'));
const seed = () => root().querySelector<HTMLInputElement>('#seed')!;
/** Past the double-tap lock, which start() installs for the rest of this file. */
const settle = () => vi.setSystemTime(Date.now() + 1000);
const visit = (hash: string) => { history.replaceState(null, '', '/' + hash); return openLink(); };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  setState(null);
  history.replaceState(null, '', '/');
});
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

test('a free link fills in the hero pick and starts nothing by itself', () => {
  expect(visit('#seed=7K3Q92XM&hero=mage&twists=darkness')).toBe(true);
  expect(getState()).toBeNull();
  expect(seed().value).toBe('7K3Q-92XM');
  expect(pressed('.hero-tile').indexOf('true')).toBe(HERO_ORDER.indexOf('mage'));
  expect(pressed('.twist')).toEqual(['true', 'false']);
  expect(root().textContent).toContain('A friend sent you this deck');
  expect(location.hash).toBe('');
  settle();
  button('Enter the dungeon').click();
  const s = getState()!;
  expect([s.mode, s.code, s.hero, s.twists]).toEqual(['free', '7K3Q92XM', 'mage', ['darkness']]);
});
test('a link with the Barbarian leaves The current off and disabled', () => {
  visit('#seed=7K3Q92XM&hero=barbarian&twists=current');
  expect(pressed('.twist')).toEqual(['false', 'false']);
  expect(root().querySelectorAll<HTMLButtonElement>('.twist')[1].disabled).toBe(true);
});
test('a broken link shows its message on Home, once', () => {
  visit('#seed=7K3Q92XM&hero=wizard');
  expect(root().querySelector('.home .notice')!.textContent).toContain("This link doesn't work");
  go({ name: 'home' });
  expect(root().querySelector('.notice')).toBeNull();
});
test('an ordinary address opens nothing', () => {
  expect(visit('')).toBe(false);
  expect(visit('#other')).toBe(false);
});
test('at launch a link comes before the saved run, which stays until replaced', () => {
  const run = newGame({ mode: 'free', code: '00000000', hero: 'cleric' });
  localStorage.setItem('torchdeck:run', JSON.stringify(run));
  history.replaceState(null, '', '/#seed=7K3Q92XM&hero=mage');
  start();
  expect(root().querySelector('.pick')).toBeTruthy();
  expect(loadRun()).toEqual(run);
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  settle();
  button('Enter the dungeon').click();
  expect(confirm).toHaveBeenCalled();
  expect(loadRun()).toEqual(run);
  go({ name: 'home' });
  expect(root().textContent).toContain('Continue run');
});
test('a link opened while the game is open works too', () => {
  go({ name: 'home' });
  start();
  history.replaceState(null, '', '/#seed=7K3Q92XM&hero=rogue');
  window.dispatchEvent(new Event('hashchange'));
  expect(seed().value).toBe('7K3Q-92XM');
});
test("a brand-new player who arrives by link still has nothing unread in What's new", () => {
  history.replaceState(null, '', '/#seed=7K3Q92XM&hero=mage');
  start();
  localStorage.setItem('torchdeck:theme', 'flat');
  go({ name: 'home' });
  expect(root().querySelector('.whats-new')!.textContent).toBe("What's new");
});
test('Copy link on the end screen copies the full address', async () => {
  const written: string[] = [];
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: (t: string) => { written.push(t); return Promise.resolve(); } }, configurable: true });
  setState({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'mage', twists: ['darkness'] }), status: 'dead', health: 0 });
  go({ name: 'end' });
  settle();
  button('Copy link').click();
  await new Promise(r => setTimeout(r, 0));
  expect(written).toEqual([`${location.origin}/#seed=7K3Q92XM&hero=mage&twists=darkness`]);
  expect(root().querySelector('.copy-status')!.textContent).toBe('Copied');
  expect(button('Copy seed')).toBeTruthy();
});
