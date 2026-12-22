// @vitest-environment jsdom
import { buildDeck } from '../../src/rules/cards';
import { cardName } from '../../src/rules/names';
import { currentScreen, go, setState } from '../../src/ui/app';
import { FLAVOUR } from '../../src/ui/gallery';

const root = () => document.getElementById('app')!;
const cards = () => [...root().querySelectorAll<HTMLButtonElement>('.gallery .deck-card')];
const detail = () => root().querySelector('.gallery-detail')!.textContent!;
const tap = (id: string) => root().querySelector<HTMLButtonElement>(`[data-card=${id}]`)!.click();

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; setState(null); go({ name: 'gallery' }); });

test('Home opens it, and Back returns', () => {
  go({ name: 'home' });
  root().querySelector<HTMLButtonElement>('.open-cards')!.click();
  expect(currentScreen().name).toBe('gallery');
  [...root().querySelectorAll('button')].find(b => b.textContent === 'Back')!.click();
  expect(currentScreen().name).toBe('home');
});
test('all 44 cards are there, none greyed, the first one selected', () => {
  expect(cards().map(b => b.dataset.card)).toEqual(buildDeck().map(c => c.id));
  expect(root().querySelector('.played')).toBeNull();
  expect(cards().map(b => b.getAttribute('aria-pressed')).filter(p => p === 'true')).toHaveLength(1);
  expect(detail()).toContain('Rat');
});
test.each([
  ['C9', ['Goblin', 'Monster · 9', "Hits you for 9, less your weapon's value.", 'A weapon that kills it then only hits below 9.']],
  ['S2', ['Rat', 'Monster · 2', 'then has nothing left to hit.']],
  ['H5', ['Draught', 'Potion · 5', 'Heals 5, up to your starting health.', 'Only the first potion in a room heals.']],
  ['D6', ['Axe', 'Weapon · 6', "Takes 6 off a monster's hit."]],
])('selecting %s describes it, on screen and spoken', (id, parts) => {
  tap(id);
  for (const part of parts) expect(detail()).toContain(part);
  expect(cards().filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.card)).toEqual([id]);
  expect(document.getElementById('announce')!.textContent).toContain(parts[2]);
});
test('every card has a line of its own, shared only by the two monsters of a name', () => {
  const names = new Set(buildDeck().map(cardName));
  expect(new Set(Object.keys(FLAVOUR))).toEqual(names);
  expect(new Set(Object.values(FLAVOUR)).size).toBe(names.size);
  for (const c of buildDeck()) { tap(c.id); expect(detail()).toContain(FLAVOUR[cardName(c)]); }
});
