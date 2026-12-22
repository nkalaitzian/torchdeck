// @vitest-environment jsdom
import { buildDeck } from '../../src/rules/cards';
import { flee, newGame, resolve, type GameState } from '../../src/rules/game';
import { getState, go, setState } from '../../src/ui/app';

const root = () => document.getElementById('app')!;
const opener = () => root().querySelector<HTMLButtonElement>('.deck-open')!;
const sheet = () => root().querySelector<HTMLElement>('.deck-view');
const button = (text: string) => [...root().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === text)!;
const ids = (selector: string) => [...sheet()!.querySelectorAll<HTMLElement>(selector)].map(e => e.dataset.card!);
const card = (id: string) => buildDeck().find(c => c.id === id)!;
const run = (over: Partial<GameState> = {}): GameState => ({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' }), ...over });

function open(s: GameState): void {
  setState(s);
  go({ name: 'dungeon' });
  opener().click();
}
/** What the view must show for a state: greyed cards are exactly those in neither the deck nor the room. */
function check(s: GameState): void {
  const left = new Set([...s.deck, ...s.room].map(c => c.id));
  expect(ids('.deck-card')).toEqual(buildDeck().map(c => c.id)); // by suit and value, never in deck order
  expect(ids('.deck-card:not(.played)')).toEqual(buildDeck().map(c => c.id).filter(id => left.has(id)));
  expect(sheet()!.querySelector('h2')!.textContent).toBe(`${left.size} card${left.size === 1 ? '' : 's'} left`);
}
/** Plays the first card that doesn't end the run. */
const play = (s: GameState): GameState => resolve(s, 0, s.room[0].kind === 'monster' ? 'bare' : 'use');

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  setState(null);
});

test('at the start all 44 cards are still to play', () => {
  open(run());
  check(getState()!);
  expect(ids('.played')).toEqual([]);
});
test('played cards are greyed; cards of a fled room are not', () => {
  const fled = flee(run({ health: 999, maxHealth: 999 }));
  open(fled);
  expect(ids('.played')).toEqual([]);
  const s = play(play(fled));
  open(s);
  check(s);
  expect(ids('.played')).toHaveLength(2);
});
test('Undo brings the card back', () => {
  open(play(run({ health: 999 })));
  expect(ids('.played')).toHaveLength(1);
  button('Close').click();
  button('Undo').click();
  opener().click();
  expect(ids('.played')).toEqual([]);
});
test('every weapon picked up is greyed, the one in hand too', () => {
  const room = ['D5', 'D7', 'C2', 'C3'].map(card);
  const deck = buildDeck().filter(c => !room.some(r => r.id === c.id));
  open(resolve(resolve(run({ room, deck }), 0, 'use'), 0, 'use'));
  expect(ids('.played')).toEqual(['D5', 'D7']);
});
test('in Darkness nothing gives the face-down card away', () => {
  const s = newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight', twists: ['darkness'] });
  open(s);
  const looks = new Set([...sheet()!.querySelectorAll<HTMLElement>('.deck-card')].map(e => e.className.replace(/\b(mon|pot|wep)\b/, '')));
  expect(looks.size).toBe(1);
});
test('the last room', () => {
  const s = run({ room: [card('C4')], deck: [], slots: [0], finalRoom: true });
  open(s);
  check(s);
  expect(ids('.deck-card:not(.played)')).toEqual(['C4']);
});
test('screen readers get one sentence per suit instead of 44 cards', () => {
  open(run({ room: [card('H3'), card('H10'), card('S14')], deck: [], slots: [0, 1, 2] }));
  expect([...sheet()!.querySelectorAll('.sr-only')].map(e => e.textContent)).toEqual([
    'Clubs, monsters: none left.', 'Spades, monsters: 1 left: 14.', 'Hearts, potions: 2 left: 3, 10.', 'Diamonds, weapons: none left.',
  ]);
  expect([...sheet()!.querySelectorAll('.deck-card')].every(e => e.closest('[aria-hidden="true"]'))).toBe(true);
});
test('looking changes nothing, and Close, Escape and a tap outside return to the room', () => {
  const s = run();
  setState(s);
  go({ name: 'dungeon' });
  const ways = [
    () => button('Close').click(),
    () => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })),
    () => root().querySelector<HTMLElement>('.menu-backdrop')!.click(),
  ];
  for (const close of ways) {
    opener().click();
    expect(sheet()!.getAttribute('role')).toBe('dialog');
    expect(root().querySelector('.dungeon')!.hasAttribute('inert')).toBe(true);
    close();
    expect(sheet()).toBeNull();
    expect(document.activeElement).toBe(opener());
  }
  expect(getState()).toBe(s);
});

test('Endless shows the grown strengths and says the cards come back', () => {
  setState({ ...newGame({ mode: 'endless', code: '7K3Q92XM', hero: 'knight' }), rooms: 11 });
  go({ name: 'dungeon' });
  opener().click();
  expect(sheet()!.querySelector('.deck-note')!.textContent).toBe('Greyed cards come back at the next shuffle.');
  expect(sheet()!.querySelector('[data-card=C9] .v')!.textContent).toBe('11');
  expect(sheet()!.querySelector('[data-card=D9] .v')!.textContent).toBe('9');
});
