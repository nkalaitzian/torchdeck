// @vitest-environment jsdom
import { dailyCode, dailyHero, dailyNumber, localDateKey } from '../../src/rules/daily';
import solutions from '../../src/rules/daily-solutions.json';
import { newGame } from '../../src/rules/game';
import { winningRun } from '../../src/rules/winning';
import { currentScreen, getState, go, setState, start } from '../../src/ui/app';
import { addDays } from '../../scripts/dailies';

const lines = solutions as Record<string, string>;
// A day a rules change can still regenerate (see dailies.test.ts), with a flee in its run, but not first.
const from = addDays(localDateKey(new Date()), 3);
const DAY = Object.keys(lines).find(d => d >= from && lines[d].includes(' F') && !lines[d].startsWith('F'))!;
const TODAY = addDays(DAY, 3);
const MONTH = DAY.slice(0, 7);
const at = (key: string, hour = 12) => {
  const [y, m, d] = key.split('-').map(Number);
  vi.setSystemTime(new Date(y, m - 1, d, hour));
};
const said = () => document.getElementById('announce')!.textContent;
const root = () => document.getElementById('app')!;
const button = (text: string) => [...root().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === text)!;
const settle = () => new Promise(r => setTimeout(r, 0));
const wait = () => vi.setSystemTime(Date.now() + 1000); // past the double-tap lock
const press = (text: string) => { wait(); button(text).click(); };
const ok = (file: object = lines) => vi.fn<typeof fetch>(async () => new Response(JSON.stringify(file)));
const open = async () => { go({ name: 'watch', dateKey: DAY, from: { name: 'past', month: MONTH } }); await settle(); };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  at(TODAY);
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  setState(null);
  start();
  vi.stubGlobal('fetch', ok());
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

test('steps through the whole run, and back', async () => {
  await open();
  const run = winningRun(DAY, lines[DAY])!;
  const total = run.moves.length;
  expect(root().textContent).toContain(`Daily #${dailyNumber(DAY)}`);
  expect(root().textContent).toContain('One winning run, not the best one');
  expect(root().textContent).toContain(`Move 1 of ${total}`);
  expect(button('Back').disabled).toBe(true);
  expect(document.activeElement).toBe(button('Next'));
  expect(said()).toBe(root().querySelector('.move')!.textContent);
  const first = run.moves[0] as { i: number };
  expect(root().querySelector('.card.up-next')!.getAttribute('data-id')).toBe(run.states[0].room[first.i].id);
  press('Next');
  expect(root().textContent).toContain(`Move 2 of ${total}`);
  expect(document.activeElement).toBe(button('Next'));
  press('Back');
  expect(root().textContent).toContain(`Move 1 of ${total}`);
  for (let i = 0; i < total; i++) press('Next');
  expect(root().textContent).toContain(`Cleared with ${run.states.at(-1)!.health} health left`);
  expect(button('Next').disabled).toBe(true);
  expect(document.activeElement).toBe(button('Close'));
});
test('a flee outlines no card', async () => {
  const run = winningRun(DAY, lines[DAY])!;
  const n = run.moves.findIndex(m => 'flee' in m);
  expect(n).toBeGreaterThanOrEqual(0);
  await open();
  for (let i = 0; i < n; i++) press('Next');
  expect(root().textContent).toContain('Flee: these cards go under the deck');
  expect(root().querySelector('.card.up-next')).toBeNull();
});
test('watching leaves the saved run and everything stored alone', async () => {
  setState(newGame({ mode: 'free', code: '7K3Q92XM', hero: 'mage' }));
  const run = getState();
  const stored = JSON.stringify({ ...localStorage });
  await open();
  press('Next'); press('Next'); press('Close');
  expect(currentScreen()).toEqual({ name: 'past', month: MONTH });
  expect(getState()).toBe(run);
  expect(JSON.stringify({ ...localStorage })).toBe(stored);
});
test.each([
  ['offline', () => Promise.reject(new TypeError('offline'))],
  ['a missing file', async () => new Response('', { status: 404 })],
])('%s: says so, and Try again works', async (_, answer) => {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(answer));
  await open();
  expect(root().textContent).toContain("Couldn't load the winning run. Check your connection and try again.");
  expect(said()).toContain("Couldn't load");
  expect(document.activeElement).toBe(button('Try again'));
  expect(button('Close')).toBeTruthy();
  vi.stubGlobal('fetch', ok());
  press('Try again');
  await settle();
  expect(root().textContent).toContain('Move 1 of');
});
test.each([['no line', {}], ['a line that does not win', { [DAY]: '0u' }]])('%s: none available', async (_, file) => {
  vi.stubGlobal('fetch', ok(file));
  await open();
  expect(root().textContent).toContain('No winning run is available for this day.');
  expect(button('Next')).toBeUndefined();
  expect(document.activeElement).toBe(button('Close'));
});
test('a stalled connection can be left', async () => {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(() => new Promise(() => {})));
  await open();
  expect(root().textContent).toContain('Loading…');
  press('Close');
  expect(currentScreen()).toEqual({ name: 'past', month: MONTH });
});
test('a stalled connection gives up in the end and offers Try again', async () => {
  const limit = new AbortController();
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(limit.signal);
  vi.stubGlobal('fetch', vi.fn<typeof fetch>((_, init) => new Promise((_done, fail) => {
    init?.signal?.addEventListener('abort', () => fail(new DOMException('too slow', 'TimeoutError')));
  })));
  await open();
  limit.abort();
  await settle();
  timeout.mockRestore();
  expect(button('Try again')).toBeTruthy();
});
test('an answer that arrives after leaving draws nothing', async () => {
  go({ name: 'watch', dateKey: DAY, from: { name: 'home' } });
  go({ name: 'home' });
  const before = root().innerHTML;
  await settle();
  expect(root().innerHTML).toBe(before);
});
test("today's daily can't be watched, and nothing is fetched", async () => {
  go({ name: 'watch', dateKey: TODAY, from: { name: 'home' } });
  await settle();
  expect(currentScreen().name).toBe('home');
  expect(fetch).not.toHaveBeenCalled();
});
test('a held Enter does not run on, and Escape closes', async () => {
  await open();
  const key = (k: string, repeat = false) => {
    wait();
    const e = new KeyboardEvent('keydown', { key: k, repeat, bubbles: true, cancelable: true });
    document.activeElement!.dispatchEvent(e);
    return e;
  };
  expect(key('Enter', true).defaultPrevented).toBe(true);
  key('Escape');
  expect(currentScreen().name).toBe('past');
});

const SHOW = 'Show a winning run';
/** Plays a daily to its end; the end screen opens by itself. */
function finish(dateKey: string, status: 'dead' | 'won', code = dailyCode(dateKey)): void {
  setState(newGame({ mode: 'daily', code, hero: dailyHero(dateKey), dateKey }));
  setState({ ...getState()!, status, health: status === 'won' ? 5 : 0, cleared: status === 'won' ? 44 : 12 });
}
const dayPage = (dateKey: string) => go({ name: 'pick', mode: 'daily', dateKey });

test('a lost past daily offers it, asks first, and Close returns to the end screen', async () => {
  finish(DAY, 'dead');
  press(SHOW);
  expect(root().textContent).toContain('This shows how to beat this deck. Continue?');
  expect(fetch).not.toHaveBeenCalled();
  press('Show it');
  await settle();
  expect(root().textContent).toContain('Move 1 of');
  press('Close');
  expect(currentScreen().name).toBe('end');
  expect(root().textContent).toContain('You fell');
});
test("not after a win, for today's daily, a Free Run or a replaced deck", () => {
  finish(DAY, 'won');
  expect(button(SHOW)).toBeUndefined();
  finish(TODAY, 'dead');
  expect(button(SHOW)).toBeUndefined();
  finish(DAY, 'dead', '7K3Q92XM');
  expect(button(SHOW)).toBeUndefined();
  setState(newGame({ mode: 'free', code: dailyCode(DAY), hero: dailyHero(DAY) }));
  setState({ ...getState()!, status: 'dead', health: 0 });
  expect(button(SHOW)).toBeUndefined();
});
test("today's daily lost after midnight offers it", () => {
  setState(newGame({ mode: 'daily', code: dailyCode(TODAY), hero: dailyHero(TODAY), dateKey: TODAY, onTime: true }));
  at(addDays(TODAY, 1), 0);
  setState({ ...getState()!, status: 'dead', health: 0 });
  expect(button(SHOW)).toBeTruthy();
});
test("a day's page offers it only when finished and never won", () => {
  dayPage(DAY);
  expect(button(SHOW)).toBeUndefined();
  finish(DAY, 'dead');
  dayPage(DAY);
  expect(button(SHOW)).toBeTruthy();
  finish(DAY, 'won');
  dayPage(DAY);
  expect(button(SHOW)).toBeUndefined();
  finish(TODAY, 'dead');
  go({ name: 'pick', mode: 'daily' });
  expect(button(SHOW)).toBeUndefined();
});
