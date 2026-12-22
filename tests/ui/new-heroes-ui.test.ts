// @vitest-environment jsdom
import { buildDeck } from '../../src/rules/cards';
import { newGame, type GameState } from '../../src/rules/game';
import { HERO_ORDER, type HeroId } from '../../src/rules/heroes';
import { getState, go, setState } from '../../src/ui/app';

const byId = new Map(buildDeck().map(c => [c.id, c]));
const cards = (ids: string[]) => ids.map(id => byId.get(id)!);
const root = () => document.getElementById('app')!;
const fleeBtn = () => root().querySelector<HTMLButtonElement>('.flee')!;
const cardBtn = (id: string) => root().querySelector<HTMLButtonElement>(`.card[data-id="${id}"]`)!;
function show(hero: HeroId, over: Partial<GameState> = {}) {
  setState({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero }), ...over });
  go({ name: 'dungeon' });
}

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; setState(null); });

test('the pick screen shows all eight heroes in order', () => {
  go({ name: 'pick', mode: 'free' });
  expect([...root().querySelectorAll('.hero-tile b')].map(b => b.className)).toEqual(HERO_ORDER.map(id => `hero-${id}`));
});
test('Paladin header shows the shield until the first fight of the room', () => {
  show('paladin', { room: cards(['C2', 'C3', 'H4', 'D5']) });
  expect(root().querySelector('.top')!.textContent).toContain('Paladin · Shield ready');
  cardBtn('C2').click();
  expect(root().querySelector('.top')!.textContent).not.toContain('Shield ready');
});
test('Paladin fight buttons count the shield until it is spent', () => {
  const weapon = { card: byId.get('D5')!, lastKill: null, kills: 0 };
  const labels = () => [...root().querySelectorAll('.chooser .btn')].map(b => b.textContent);
  const room = cards(['C11', 'C3', 'S8', 'H4']);
  show('paladin', { room, weapon });
  cardBtn('C11').click();
  expect(labels()).toEqual(['Weapon (take 5, shield −1)', 'Bare hands (take 10, shield −1)']);
  show('paladin', { room, weapon });
  cardBtn('C3').click();
  expect(labels()).toEqual(['Weapon (take 0)', 'Bare hands (take 2, shield −1)']);
  show('paladin', { room, weapon, foughtInRoom: true });
  cardBtn('C11').click();
  expect(labels()).toEqual(['Weapon (take 6)', 'Bare hands (take 11)']);
});
test('Ranger sees the next card, and nothing in the final room', () => {
  show('ranger', { room: cards(['C2', 'C3', 'H4', 'D5']), deck: cards(['S9', 'C7']) });
  expect(root().querySelector('.next')!.textContent).toBe('Next: Goblin 9');
  show('ranger', { room: cards(['C2']), deck: [], finalRoom: true });
  expect(root().querySelector('.next')).toBeNull();
});
test('Rogue can flee after one card but not two', () => {
  show('rogue', { room: cards(['C2', 'C3', 'H4', 'D5']) });
  cardBtn('C2').click();
  expect(fleeBtn().getAttribute('aria-disabled')).toBeNull();
  cardBtn('C3').click();
  expect(fleeBtn().getAttribute('aria-disabled')).toBe('true');
  expect(root().querySelector('#flee-reason')!.textContent).toBe('Room already started');
  expect(getState()!.cleared).toBe(2);
});
test('How to play lists all eight heroes', () => {
  go({ name: 'howto' });
  const text = root().textContent!;
  for (const name of ['Knight', 'Cleric', 'Mage', 'Barbarian', 'Paladin', 'Rogue', 'Ranger', 'Warlock']) expect(text).toContain(name);
});
test('each hero tile shows its difficulty', () => {
  go({ name: 'pick', mode: 'free' });
  const tags = [...root().querySelectorAll('.hero-tile')].map(t => [t.querySelector('b')!.textContent, t.querySelector('.diff')!.textContent]);
  expect(tags).toEqual([
    ['Knight', 'Easy'], ['Cleric', 'Hard'], ['Mage', 'Medium'], ['Barbarian', 'Medium'],
    ['Paladin', 'Medium'], ['Rogue', 'Hard'], ['Ranger', 'Hard'], ['Warlock', 'Easy'],
  ]);
  expect(root().querySelector('.hero-tile .diff-hard')).toBeTruthy();
});
