// @vitest-environment jsdom
import { buildDeck } from '../../src/rules/cards';
import { upgradeDue } from '../../src/rules/endless';
import { newGame, type GameState } from '../../src/rules/game';
import type { HeroId } from '../../src/rules/heroes';
import { loadRun } from '../../src/storage';
import { currentScreen, getState, go, setState, start } from '../../src/ui/app';
import { effectsFor } from '../../src/ui/dungeon';
import { poll } from '../../src/ui/controls';

const root = () => document.getElementById('app')!;
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => root().querySelector<T>(sel)!;
const text = (sel: string) => root().querySelector(sel)?.textContent ?? null;
const said = () => document.getElementById('announce')!.textContent;
const wait = () => vi.setSystemTime(Date.now() + 1000);
const tap = (sel: string) => { wait(); $(sel).click(); };
const cards = (...ids: string[]) => ids.map(id => buildDeck().find(c => c.id === id)!);
const endless = (over: Partial<GameState> = {}, hero: HeroId = 'knight'): GameState =>
  ({ ...newGame({ mode: 'endless', code: '7K3Q92XM', hero }), ...over });
function show(over: Partial<GameState> = {}, hero: HeroId = 'knight') {
  setState(endless(over, hero));
  go({ name: 'dungeon' });
}
/** Waiting for an upgrade after `rooms` rooms. */
const due = (rooms: number, over: Partial<GameState> = {}) => show({ rooms, resolvedInRoom: 3, room: cards('C9'), slots: [0], ...over });
const ups = () => [...root().querySelectorAll<HTMLButtonElement>('.upgrade')];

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

test('the dungeon says it is Endless, the room, the next shuffle and any armor', () => {
  show({ rooms: 22, upgrades: { health: 0, flee: 0, armor: 2 } });
  expect(text('.top')).toContain('Endless · ');
  expect(text('.endless-line')).toBe('Room 23 · shuffle after 3 rooms · Armor 2');
  show({ rooms: 4 });
  expect(text('.endless-line')).toBe('Room 5 · shuffle after 1 room');
  setState({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' }) });
  go({ name: 'dungeon' });
  expect(root().querySelector('.endless-line')).toBeNull();
});
test('the Ranger sees a grown next card with its growth', () => {
  show({ deck: [{ ...cards('C9')[0], value: 11 }] }, 'ranger');
  expect(text('.next')).toBe('Next: Goblin +2 · 11');
  show({ deck: cards('C9') }, 'ranger');
  expect(text('.next')).toBe('Next: Goblin 9');
});
test('the third card of the 5th room opens the upgrade screen', () => {
  const s = endless({ rooms: 4, room: cards('H2', 'H3', 'D4', 'D5'), slots: [0, 1, 2, 3] });
  setState(s);
  go({ name: 'dungeon' });
  for (const id of ['H2', 'H3', 'D4']) tap(`[data-id=${id}]`);
  expect(currentScreen().name).toBe('upgrade');
  expect(root().querySelector('.dungeon')).toBeNull();
  expect(said()).toContain('Choose an upgrade.');
  expect(effectsFor(s, getState()!, cards('D4')[0], 'use')).toEqual(['equip']);
});
test('a saved run that is waiting comes back to the upgrade screen', () => {
  due(5);
  expect(currentScreen().name).toBe('upgrade');
  go({ name: 'home' });
  go({ name: 'dungeon' });
  expect(currentScreen().name).toBe('upgrade');
  expect(upgradeDue(loadRun('endless')!)).toBe(true);
});
test.each([[5, null], [15, "1 deck's worth cleared!"], [20, null], [30, "2 decks' worth cleared!"]])(
  'at %i rooms the milestone is %s', (rooms, milestone) => {
    due(rooms);
    expect(text('h1')).toBe(`${rooms} rooms cleared`);
    expect(text('.milestone')).toBe(milestone);
    expect(root().textContent).toContain(`The deck is shuffled again, and every monster gets 1 stronger: +${rooms / 5} in all.`);
  });
test('the buttons say what changes; when all are full there is only Continue', () => {
  due(15, { maxHealth: 24, health: 10 });
  expect(ups().map(b => b.querySelector('b')!.textContent)).toEqual(['Health', 'Flee', 'Armor']);
  expect(ups().map(b => b.querySelector('span:last-child')!.textContent)).toEqual([
    '24 → 26, and heal 2', '1 → 2 rooms in a row', '0 → 1 less from the first monster in each room']);
  expect(ups().every(b => b.classList.contains('btn') && b.classList.contains('primary'))).toBe(true);
  due(15, { upgrades: { health: 10, flee: 1, armor: 3 } });
  expect(ups().map(b => b.textContent)).toEqual(['Continue']);
});
test('one tap picks: the next room is dealt and saved', () => {
  due(5);
  tap('[data-up=armor]');
  expect(currentScreen().name).toBe('dungeon');
  expect(root().querySelectorAll('.room .card')).toHaveLength(4);
  expect([loadRun('endless')!.upgrades.armor, upgradeDue(loadRun('endless')!)]).toEqual([1, false]);
  expect(said()).toBe('New room. 20 of 20 health.');
});
test('a double tap on the third card picks nothing', () => {
  show({ rooms: 4, room: cards('H2', 'H3', 'D4', 'D5'), slots: [0, 1, 2, 3] });
  for (const id of ['H2', 'H3', 'D4']) tap(`[data-id=${id}]`);
  $('[data-up=health]').click(); // at once, inside the lock
  expect(upgradeDue(getState()!)).toBe(true);
});
test('Save & Exit, or Escape, goes Home and the choice waits', () => {
  due(5);
  tap('.back');
  expect([currentScreen().name, upgradeDue(getState()!)]).toEqual(['home', true]);
  go({ name: 'dungeon' });
  wait();
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  expect([currentScreen().name, upgradeDue(getState()!)]).toEqual(['home', true]);
});
test('a held Enter picks nothing, and a controller starts on the first upgrade', () => {
  due(5);
  expect(document.activeElement).toBe(ups()[0]);
  wait();
  const held = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true });
  ups()[0].dispatchEvent(held);
  expect(held.defaultPrevented).toBe(true);
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  const pad = (a: boolean) => ({ mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: a && i === 0 })) }) as unknown as Gamepad;
  poll([pad(false)], 0);
  wait();
  poll([pad(true)], 16); // A takes what is focused, as on a card
  expect(getState()!.upgrades.health).toBe(2);
});
test('in the room before a shuffle, the Ranger is only told the next card of a flee', () => {
  show({ rooms: 4, deck: cards('C9') }, 'ranger');
  expect(text('.next')).toBe('If you flee: Goblin 9');
  show({ rooms: 4, deck: cards('C9'), fleeStreak: 1 }, 'ranger');
  expect(text('.next')).toBe('Next: unknown until the shuffle');
});
test('keyboard focus goes to the first upgrade, and after the pick to the first card', () => {
  show({ rooms: 4, room: cards('H2', 'H3', 'D4', 'D5'), slots: [0, 1, 2, 3] });
  for (const id of ['H2', 'H3', 'D4']) tap(`[data-id=${id}]`);
  expect(document.activeElement).toBe(ups()[0]);
  wait();
  ups()[0].click();
  expect(document.activeElement).toBe($('.room .card'));
});
