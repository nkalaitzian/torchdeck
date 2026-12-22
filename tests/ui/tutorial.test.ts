// @vitest-environment jsdom
import { newGame, options, resolve, type GameState } from '../../src/rules/game';
import { currentScreen, getState, go, setState, start, startTutorial } from '../../src/ui/app';

const root = () => document.getElementById('app')!;
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root().querySelector<T>(sel);
const button = (text: string) => [...root().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === text)!;
const title = () => $('.hint b')?.textContent;
const target = () => $('.hint-target');
const saved = (key: string) => localStorage.getItem(`torchdeck:${key}`);
const click = (b: HTMLElement) => { vi.setSystemTime(Date.now() + 1000); b.click(); };
/** Does what the tutorial asks for: Got it when it only explains, else the highlighted button. */
function follow(): void {
  click(button('Got it') ?? target()!);
  const close = button('Close') ?? button('Resume');
  if (close) click(close);
}
/** Follows the steps until the player is on their own. */
function toLastRoom(): void {
  for (let i = 0; i < 30 && target(); i++) follow();
}
const tryIt = (id: string) => {
  click($(`[data-id=${id}]`)!);
  click($('.chooser .primary')!);
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  setState(null);
  start();
  go({ name: 'home' });
});
afterEach(() => { vi.useRealTimers(); });

test('following every step, in order, reaches the last room and wins', () => {
  click($('.learn')!);
  const steps: string[] = [];
  for (let i = 0; i < 30 && target(); i++) {
    const n = $('.step')!.textContent!;
    if (steps.at(-1) !== n) steps.push(n);
    follow();
  }
  expect(steps).toEqual(Array.from({ length: 12 }, (_, i) => `${i + 1} of 12`));
  expect(getState()).toMatchObject({ finalRoom: true, health: 15 });
  expect(getState()!.room.map(c => c.id).toSorted()).toEqual(['C8', 'S4']);
  tryIt('C8');
  tryIt('S4');
  expect(currentScreen().name).toBe('ready');
  expect($('h1')!.textContent).toBe("You're ready");
  click($('.primary')!);
  expect(currentScreen()).toMatchObject({ name: 'pick', mode: 'daily' });
});
test('at each step only the highlighted item and the tutorial panel respond', () => {
  startTutorial();
  for (let i = 0; i < 30 && target(); i++) {
    const live = [...root().querySelectorAll<HTMLButtonElement>('button')].filter(b => !b.closest('[inert]') && !b.closest('.hint'));
    expect(live).toEqual(target()!.matches('button') ? [target()] : []);
    expect(target()!.closest('[inert]')).toBeNull();
    follow();
  }
  expect(root().querySelector('[inert]')).toBeNull(); // on their own now
});
test('the last room cannot be lost, whatever is played', () => {
  startTutorial();
  toLastRoom();
  const ends: string[] = [];
  const play = (s: GameState): void => {
    if (s.status !== 'playing') { ends.push(s.status); return; }
    s.room.forEach((_, i) => {
      play(resolve(s, i, 'bare'));
      if (options(s, i).weapon) play(resolve(s, i, 'weapon'));
    });
  };
  play(getState()!);
  expect(new Set(ends)).toEqual(new Set(['won']));
});
test('it leaves the saved run, the bests and the streak alone', () => {
  const run = newGame({ mode: 'free', code: '7K3Q92XM', hero: 'mage' });
  setState(run);
  const before = saved('run');
  startTutorial();
  toLastRoom();
  expect(saved('run')).toBe(before);
  tryIt('C8');
  tryIt('S4');
  expect(saved('run')).toBe(before);
  expect(Object.keys(localStorage).filter(k => k.includes('best:'))).toEqual([]);
  click(button('Home'));
  expect(getState()).toEqual(run);
  expect($('.continue')).toBeTruthy();
});
test('Home offers it until it is finished, also to someone who has played before', () => {
  localStorage.setItem('torchdeck:best:hero:mage', '{"won":false,"health":0,"cleared":3}');
  go({ name: 'home' });
  expect($('.learn')).toBeTruthy();
  startTutorial();
  click(button('Leave tutorial'));
  expect($('.learn')).toBeTruthy();
  startTutorial();
  toLastRoom();
  tryIt('C8');
  tryIt('S4');
  go({ name: 'home' });
  expect($('.learn')).toBeNull();
});
test('its x takes it off Home for good, without starting it; How to play keeps it', () => {
  click($('[aria-label="Hide the tutorial"]')!);
  expect(currentScreen().name).toBe('home');
  expect($('.learn')).toBeNull();
  expect($('[aria-label="Hide the tutorial"]')).toBeNull();
  expect(document.getElementById('announce')!.textContent).toBe('Tutorial hidden. You can still start it from How to play.');
  expect(document.activeElement).toBe($('.mode'));
  document.body.innerHTML = '<div id="app"></div>';
  start();
  expect($('.learn')).toBeNull();
  go({ name: 'howto' });
  expect(button('Play the tutorial')).toBeTruthy();
});
test('a normal run has no hints, and nothing is blocked or marked', () => {
  setState(newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' }));
  go({ name: 'dungeon' });
  expect($('.hint, .hint-target, .hinted, [inert]')).toBeNull();
  go({ name: 'howto' });
  expect(root().textContent).not.toMatch(/hint/i);
});
test('it teaches that only the first potion in a room heals', () => {
  startTutorial();
  while (title() !== 'Tap the Draught to heal.') follow();
  expect($('.hint')!.textContent).toContain('Only the first potion in a room heals.');
});
test('How to play starts it, from the first card every time', () => {
  startTutorial();
  follow();
  go({ name: 'howto' });
  click(button('Play the tutorial'));
  expect(getState()!.room).toHaveLength(4);
  expect(title()).toBe('Tap the Axe to pick it up.');
});
test('the deck view shows only the tutorial cards', () => {
  startTutorial();
  while (!target()!.matches('.deck-open')) follow();
  click(target()!);
  expect(root().querySelectorAll('.deck-card')).toHaveLength(11);
  expect(root().querySelectorAll('.deck-card.played')).toHaveLength(6);
  click(button('Close'));
  expect(document.activeElement).toBe(target());
});
test('its menu has no Save or Abandon, and can leave', () => {
  startTutorial();
  toLastRoom();
  click($('.menu-btn')!);
  expect([...root().querySelectorAll('.menu-sheet button')].map(b => b.textContent)).toEqual(['Resume', 'Restart tutorial', 'Leave tutorial', 'Settings']);
  click($('.menu-sheet .btn:nth-of-type(3)')!);
  expect(currentScreen().name).toBe('home');
});
test('each step is spoken, and gets the keyboard focus', () => {
  startTutorial();
  const said = () => document.getElementById('announce')!.textContent;
  expect(said()).toContain('Tap the Axe');
  follow();
  expect(said()).toMatch(/^Equipped the Axe.*Goblin/);
  expect(document.activeElement).toBe(target());
  follow();
  expect(said()).toContain('you lose 3');
  expect(document.activeElement).toBe(target());
  follow();
  expect(document.activeElement).toBe(button('Got it'));
});
