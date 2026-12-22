// @vitest-environment jsdom
import { buildDeck } from '../../src/rules/cards';
import { newGame, type GameState } from '../../src/rules/game';
import type { HeroId } from '../../src/rules/heroes';
import { getState, go, setState, start } from '../../src/ui/app';

const root = () => document.getElementById('app')!;
const hint = () => root().querySelector('.hint p')?.textContent ?? null;
const button = (text: string) => [...root().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === text)!;
const cards = () => [...root().querySelectorAll<HTMLButtonElement>('.room .card')];
const seen = () => JSON.parse(localStorage.getItem('torchdeck:hints')!) as string[];
const target = () => root().querySelector('.hint-target')?.className ?? '';
/** Past the double-tap lock that start() installs. */
const settle = () => vi.setSystemTime(Date.now() + 1000);
const click = (b: HTMLElement) => { settle(); b.click(); };

/** A run whose first cards are the given ones, then the rest of the deck. */
function run(first: string[], over: Partial<GameState> = {}, hero: HeroId = 'cleric'): GameState {
  const deck = buildDeck();
  const top = first.map(id => deck.find(c => c.id === id)!);
  const rest = deck.filter(c => !first.includes(c.id));
  return { ...newGame({ mode: 'free', code: '7K3Q92XM', hero }), room: top.slice(0, 4), deck: [...top.slice(4), ...rest], ...over };
}
function enter(s: GameState): void { setState(s); go({ name: 'dungeon' }); }
function only(...left: string[]): void {
  const all = ['room', 'flee', 'weapon', 'kill', 'potion', 'deck', 'menu'];
  localStorage.setItem('torchdeck:hints', JSON.stringify(all.filter(id => !left.includes(id))));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  setState(null);
});
afterEach(() => { vi.useRealTimers(); });

test('a new player gets hints one at a time; Got it moves on', () => {
  start();
  enter(run(['C5', 'C6', 'C7', 'C8']));
  expect(hint()).toBe('Play 3 of these 4 cards. The last one stays for the next room.');
  click(button('Got it'));
  expect(hint()).toBe("Don't like this room? Flee, but not twice in a row.");
  expect(target()).toContain('flee');
  click(button('Got it'));
  expect(hint()).toBeNull();
  expect(seen()).toEqual(['room', 'flee']);
});
test('playing on dismisses a hint, which never comes back; a redraw keeps it', () => {
  start();
  enter(run(['H5', 'C6', 'C7', 'C8']));
  go({ name: 'home' });
  go({ name: 'dungeon' });
  expect(hint()).toContain('Play 3 of these 4');
  click(cards()[0]);
  expect(seen()).toContain('room');
  expect(hint()).not.toContain('Play 3');
});
test('someone who has played before sees none', () => {
  for (const key of ['run', 'best:daily:2026-12-22']) {
    localStorage.clear();
    localStorage.setItem(`torchdeck:${key}`, JSON.stringify({ won: false, health: 0, cleared: 3 }));
    start();
    enter(run(['C5', 'C6', 'C7', 'C8']));
    expect(hint()).toBeNull();
    setState(null);
  }
});
test('someone who only opened the page before is still new', () => {
  localStorage.setItem('torchdeck:seen', '1.13');
  start();
  enter(run(['C5', 'C6', 'C7', 'C8']));
  expect(hint()).toBeTruthy();
});
test('no hints when nothing can be saved, or they would never go away', () => {
  enter(run(['C5', 'C6', 'C7', 'C8']));
  expect(hint()).toBeNull();
});
test('Skip hints turns them all off', () => {
  start();
  enter(run(['C5', 'C6', 'C7', 'C8']));
  click(button('Skip hints'));
  expect(hint()).toBeNull();
  expect(seen()).toHaveLength(7);
});
test('weapon, then its first kill, then a potion', () => {
  only('weapon', 'kill', 'potion');
  enter(run(['D5', 'C9', 'H4', 'C8']));
  expect(hint()).toBeNull();
  click(cards()[0]);
  expect(hint()).toBe("Your weapon takes its value off a monster's hit.");
  click(cards()[0]);
  expect(hint()).toContain('Your weapon'); // choosing how to fight is not a move yet
  click([...root().querySelectorAll<HTMLButtonElement>('.chooser button')].find(b => b.textContent!.startsWith('Weapon'))!);
  expect(hint()).toBe('Now it only hits monsters below 9. Weaker with each kill!');
  click(cards()[0]);
  expect(hint()).toBe('The second potion in a room heals only half, a third nothing.');
});
test.each([
  ['knight', { weapon: { card: buildDeck().find(c => c.id === 'D5')!, lastKill: 9, kills: 1 } }, 'kill', 'Now it only hits monsters of 9 or below. Weaker with each kill!'],
  ['rogue', {}, 'flee', "Don't like this room? Flee, up to two rooms in a row."],
  ['barbarian', {}, 'flee', null],
  ['mage', { twists: ['current'] }, 'flee', "Don't like this room? Flee as often as you like, for 2 health each time."],
  ['mage', { deck: buildDeck().filter(c => c.id !== 'H9'), room: [buildDeck()[0]], slots: [0] }, 'potion', 'Only the first potion in a room heals.'],
] as [HeroId, Partial<GameState>, string, string | null][])('the %s gets the rule as it is for them (%#)', (hero, over, id, text) => {
  only(id);
  enter(run(['C5', 'C6', 'C7', 'C8'], over, hero));
  expect(hint()).toBe(text);
});
test('the deck view hint comes with the second room, and Show me opens it', () => {
  only('deck');
  enter(run(['C2', 'C3', 'C4', 'C5']));
  expect(hint()).toBeNull();
  for (let i = 0; i < 3; i++) click(cards()[0]);
  expect(hint()).toBe('Tap "cards left" to see the whole deck, and what you have already played.');
  expect(target()).toContain('deck-open');
  click(button('Show me'));
  expect(root().querySelector('.deck-view')).toBeTruthy();
  expect(seen()).toContain('deck');
  click(button('Close'));
  expect(hint()).toBeNull();
});
test('the menu hint comes with the third room, and Show me opens the menu', () => {
  only('menu');
  enter(run(['C2', 'C3', 'C4', 'C5'], { health: 999, cleared: 6 }));
  expect(hint()).toBe('Your run is saved: walk away and resume whenever you like. The menu has Settings too.');
  expect(target()).toContain('menu-btn');
  click(button('Show me'));
  expect(root().querySelector('.menu-sheet')!.textContent).toContain('Settings');
  click(button('Resume'));
  expect(hint()).toBeNull();
});
test('opening the deck view or the menu yourself makes its hint unnecessary', () => {
  only('deck', 'menu');
  enter(run(['C2', 'C3', 'C4', 'C5']));
  click(root().querySelector<HTMLButtonElement>('.deck-open')!);
  click(button('Close'));
  click(root().querySelector<HTMLButtonElement>('.menu-btn')!);
  expect(seen()).toHaveLength(7);
});
test('a hint is spoken, after what just happened', () => {
  only('weapon');
  enter(run(['D5', 'C9', 'H4', 'C8']));
  click(cards()[0]);
  expect(document.getElementById('announce')!.textContent).toMatch(/^Equipped the .*Hint: Your weapon takes/);
});
test('How to play can show the hints again', () => {
  only();
  go({ name: 'howto' });
  click(button('Show hints again'));
  expect(seen()).toEqual([]);
  expect(document.getElementById('announce')!.textContent).toBe('Hints are on again');
  enter(run(['C5', 'C6', 'C7', 'C8']));
  expect(hint()).toBeTruthy();
  expect(getState()!.status).toBe('playing');
});
