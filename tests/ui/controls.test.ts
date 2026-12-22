// @vitest-environment jsdom
import { buildDeck } from '../../src/rules/cards';
import { newGame, type GameState } from '../../src/rules/game';
import type { HeroId } from '../../src/rules/heroes';
import { solve } from '../../src/rules/solver';
import { currentScreen, getState, go, setState, start, startTutorial } from '../../src/ui/app';
import { nearest, poll } from '../../src/ui/controls';

const root = () => document.getElementById('app')!;
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root().querySelector<T>(sel);
const said = () => document.getElementById('announce')!.textContent;
const wait = () => vi.setSystemTime(Date.now() + 1000);
function key(k: string, init: KeyboardEventInit = {}): KeyboardEvent {
  wait();
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
  (document.activeElement ?? document.body).dispatchEvent(e);
  return e;
}
function enter(first: string[], over: Partial<GameState> = {}, hero: HeroId = 'knight'): void {
  const deck = buildDeck();
  setState({
    ...newGame({ mode: 'free', code: '7K3Q92XM', hero }),
    room: first.map(id => deck.find(c => c.id === id)!), deck: deck.filter(c => !first.includes(c.id)), ...over,
  });
  go({ name: 'dungeon' });
}
const ids = () => getState()!.room.map(c => c.id);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  document.documentElement.className = '';
  setState(null);
  start();
  go({ name: 'home' });
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('keyboard', () => {
  test('1 to 4 play the card in that place; an empty place does nothing', () => {
    enter(['H5', 'D6', 'H7', 'D8']);
    key('2');
    expect(ids()).toEqual(['H5', 'H7', 'D8']);
    key('2');
    expect(ids()).toEqual(['H5', 'H7', 'D8']);
    key('4');
    expect(ids()).toEqual(['H5', 'H7']);
  });
  test("M uses the Barbarian's Rage", () => {
    enter(['C14', 'D6', 'C7', 'C4'], {}, 'barbarian');
    key('1');
    key('m');
    expect(getState()).toMatchObject({ fireballs: 0, health: 26 });
  });
  test('W, B and M choose how to fight; Escape cancels', () => {
    enter(['C5', 'D6', 'C7', 'C4'], {}, 'mage');
    key('w');
    expect(ids()).toHaveLength(4); // nothing was asked yet
    key('2');
    key('1');
    expect($('.chooser')).toBeTruthy();
    key('Escape');
    expect($('.chooser')).toBeNull();
    expect($('.menu-sheet')).toBeNull();
    key('1');
    key('M');
    expect(getState()).toMatchObject({ fireballs: 1, health: 20 });
    enter(['C5', 'C8', 'C7', 'C4'], { weapon: { card: buildDeck().find(c => c.id === 'D6')!, lastKill: null, kills: 0 } });
    key('1');
    key('w');
    expect(getState()).toMatchObject({ health: 20, weapon: { lastKill: 5 } });
    key('2');
    key('b');
    expect(getState()!.health).toBe(12);
  });
  test('F flees, or says why not; U takes back; D opens the deck', () => {
    enter(['H5', 'D6', 'H7', 'D8']);
    key('1');
    key('f');
    expect(said()).toBe('Room already started');
    key('u');
    expect(ids()).toHaveLength(4);
    key('f');
    expect(getState()!.stats.fled).toBe(1);
    key('d');
    expect($('.deck-view')).toBeTruthy();
    const before = getState();
    for (const k of ['1', 'f', 'd']) key(k);
    expect(getState()).toBe(before);
    expect(root().querySelectorAll('.deck-view')).toHaveLength(1);
    key('Escape');
    expect($('.deck-view')).toBeNull();
    expect($('.menu-sheet')).toBeNull();
  });
  test('Escape opens and closes the menu, also after focus was lost, and goes back elsewhere', () => {
    enter(['H5', 'D6', 'H7', 'D8']);
    key('Escape');
    expect($('.menu-sheet')).toBeTruthy();
    key('1');
    expect(ids()).toHaveLength(4);
    (document.activeElement as HTMLElement).blur();
    key('Escape');
    expect($('.menu-sheet')).toBeNull();
    for (const name of ['howto', 'about', 'whatsnew', 'gallery', 'past'] as const) {
      go({ name });
      key('Escape');
      expect(currentScreen().name).toBe('home');
    }
  });
  test('held keys, browser shortcuts and typing are left alone', () => {
    enter(['H5', 'D6', 'H7', 'D8']);
    key('1', { repeat: true });
    for (const mod of ['ctrlKey', 'altKey', 'metaKey']) key('f', { [mod]: true });
    const box = document.createElement('textarea');
    $('.dungeon')!.append(box);
    box.focus();
    key('1');
    expect(ids()).toEqual(['H5', 'D6', 'H7', 'D8']);
    expect(getState()!.stats.fled).toBe(0);
    $('.card')!.focus();
    expect(key('Enter', { repeat: true }).defaultPrevented).toBe(true);
    expect(key('Enter').defaultPrevented).toBe(false);
  });
  test('a Greek keyboard works by the place of the key', () => {
    enter(['H5', 'D6', 'H7', 'D8']);
    key('φ', { code: 'KeyF' });
    expect(getState()!.stats.fled).toBe(1);
  });
  test('Settings can turn the letters and numbers off; Escape stays', () => {
    wait();
    $('.open-settings')!.click();
    const box = $<HTMLInputElement>('.settings input[type=checkbox]')!;
    expect(box.checked).toBe(true);
    wait();
    box.click();
    key('Escape');
    enter(['H5', 'D6', 'H7', 'D8']);
    key('1');
    key('f');
    expect(ids()).toEqual(['H5', 'D6', 'H7', 'D8']);
    key('Escape');
    expect($('.menu-sheet')).toBeTruthy();
  });
  test('in the tutorial only the highlighted item answers', () => {
    startTutorial();
    key('3');
    key('f');
    key('Escape');
    expect(getState()!.room).toHaveLength(4);
    expect($('.menu-sheet')).toBeNull();
    key('1');
    expect(getState()!.weapon!.card.id).toBe('D6');
  });
  test('a whole run can be played with the keys alone', () => {
    const run = newGame({ mode: 'free', code: '342QGW7Z', hero: 'mage' });
    setState(run);
    go({ name: 'dungeon' });
    for (const m of solve(run, 2e6)!) {
      if ('flee' in m) { key('f'); continue; }
      key(String(getState()!.slots[m.i] + 1));
      if ($('.chooser')) key({ weapon: 'w', bare: 'b', fireball: 'm', use: '' }[m.how]);
    }
    expect(getState()!.status).toBe('won');
  });
});

describe('controller', () => {
  const BUTTON = { A: 0, B: 1, X: 2, Y: 3, RB: 5, menu: 9, up: 12, down: 13, left: 14, right: 15 };
  let now = 0;
  const pad = (pressed: (keyof typeof BUTTON)[], axes = [0, 0, 0, 0], mapping = 'standard') => ({
    mapping, axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.some(b => BUTTON[b] === i) })),
  }) as unknown as Gamepad;
  const hold = (...b: (keyof typeof BUTTON)[]) => { wait(); poll([null, pad(b)], now += 16); };
  const press = (...b: (keyof typeof BUTTON)[]) => { hold(...b); hold(); };
  beforeEach(() => { vi.spyOn(document, 'hasFocus').mockReturnValue(true); hold(); });

  test('the first press shows where you are; A then selects it', () => {
    press('A');
    expect(currentScreen().name).toBe('home');
    expect(document.activeElement).toBe($('.mode'));
    expect(document.documentElement.classList.contains('pad')).toBe(true);
    document.dispatchEvent(new Event('pointerdown'));
    expect(document.documentElement.classList.contains('pad')).toBe(false);
  });
  test('X takes back, Y opens the deck, RB flees, Menu opens and closes the menu, B goes back', () => {
    enter(['H5', 'D6', 'H7', 'D8']);
    hold();
    press('A');
    expect(document.activeElement).toBe($('[data-id=H5]'));
    press('A');
    expect(ids()).toHaveLength(3);
    press('X');
    expect(ids()).toHaveLength(4);
    press('RB');
    expect(getState()!.stats.fled).toBe(1);
    press('Y');
    expect($('.deck-view')).toBeTruthy();
    press('B');
    expect($('.deck-view')).toBeNull();
    press('B');
    expect($('.menu-sheet')).toBeNull();
    press('menu');
    expect($('.menu-sheet')).toBeTruthy();
    press('RB');
    expect(getState()!.stats.fled).toBe(1);
    press('menu');
    expect($('.menu-sheet')).toBeNull();
    go({ name: 'gallery' });
    press('B');
    expect(currentScreen().name).toBe('home');
  });
  test('a first press on a direction stays put until it has been held for a while', () => {
    const move = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect');
    for (let i = 0; i < 5; i++) hold('down');
    expect(document.activeElement).toBe($('.mode'));
    expect(move).not.toHaveBeenCalled();
    now += 500;
    hold('down');
    expect(move).toHaveBeenCalled();
  });
  test('holding a button counts once', () => {
    enter(['H5', 'D6', 'H7', 'D8']);
    press('A');
    for (let i = 0; i < 5; i++) hold('A');
    expect(ids()).toHaveLength(3);
  });
  test('nothing happens while the window is in the background, or with an unknown controller', () => {
    enter(['H5', 'D6', 'H7', 'D8']);
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    press('RB');
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    poll([pad(['RB'], [], '')], now += 16);
    expect(getState()!.stats.fled).toBe(0);
  });
  test('left and right move a focused volume slider', () => {
    $('.open-settings')!.click();
    const slider = $<HTMLInputElement>('input[type=range]')!;
    slider.focus();
    press('right');
    expect(slider.value).toBe('45');
    press('left');
    press('left');
    expect(slider.value).toBe('35');
  });
  test('the nearest item in a direction wins, and left and right stay in their row', () => {
    const box = (left: number, top: number, width = 100, height = 40) => ({ left, top, right: left + width, bottom: top + height });
    const grid = [box(0, 0), box(110, 0), box(0, 50), box(110, 50), box(0, 100, 210)];
    expect(nearest(grid[0], grid, 'right')).toBe(1);
    expect(nearest(grid[0], grid, 'down')).toBe(2);
    expect(nearest(grid[3], grid, 'down')).toBe(4);
    expect(nearest(grid[3], grid, 'up')).toBe(1);
    expect(nearest(grid[4], grid, 'right')).toBe(-1);
    expect(nearest(grid[0], grid, 'up')).toBe(-1);
  });
});
