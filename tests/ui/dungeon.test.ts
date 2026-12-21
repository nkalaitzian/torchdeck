// @vitest-environment jsdom
import { buildDeck } from '../../src/rules/cards';
import { newGame, type GameState } from '../../src/rules/game';
import { accessibleName } from '../../src/rules/names';
import { getState, go, setState } from '../../src/ui/app';

const byId = new Map(buildDeck().map(c => [c.id, c]));
const cards = (ids: string[]) => ids.map(id => byId.get(id)!);
const root = () => document.getElementById('app')!;
const cardButtons = () => [...root().querySelectorAll<HTMLButtonElement>('.card')];
const cardBtn = (id: string) => root().querySelector<HTMLButtonElement>(`.card[data-id="${id}"]`)!;
const button = (text: string) => [...root().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent!.startsWith(text));

function show(over: Partial<GameState> = {}, hero: GameState['hero'] = 'cleric') {
  setState({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero }), ...over });
  go({ name: 'dungeon' });
}

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; setState(null); });

test('card buttons have accessible names', () => {
  show();
  const s = getState()!;
  expect(cardButtons().map(b => b.getAttribute('aria-label'))).toEqual(s.room.map(accessibleName));
  expect(root().textContent).toContain('Free');
  expect(root().textContent).toContain('7K3Q-92XM');
  expect(root().textContent).toContain('20 / 20 health');
});
test('potion and weapon resolve on tap', () => {
  show({ room: cards(['H6', 'D7', 'C2', 'C3']), health: 10 });
  cardBtn('H6').click();
  expect(getState()!.health).toBe(16);
  cardBtn('D7').click();
  expect(getState()!.weapon!.card.id).toBe('D7');
  expect(root().textContent).toContain('Mace 7');
});
test('monster with weapon and bare legal opens a chooser with both damage numbers', () => {
  show({ room: cards(['C9', 'C2', 'C3', 'C4']), weapon: { card: byId.get('D7')!, lastKill: null, kills: 0 } });
  cardBtn('C9').click();
  expect(getState()!.room).toHaveLength(4); // nothing resolved yet
  expect(button('Weapon (take 2)')).toBeTruthy();
  expect(button('Bare hands (take 9)')).toBeTruthy();
  expect(button('Fireball')).toBeUndefined();
  button('Cancel')!.click();
  expect(button('Weapon (take 2)')).toBeUndefined();
  cardBtn('C9').click();
  button('Weapon (take 2)')!.click();
  expect(getState()!.health).toBe(18);
});
test('a weapon that cannot hit says why on the bare hands option', () => {
  show({ room: cards(['C9', 'C2', 'C3', 'C4']), weapon: { card: byId.get('D7')!, lastKill: 8, kills: 1 } });
  cardBtn('C9').click();
  expect(button('Weapon')).toBeUndefined();
  expect(button('Bare hands (take 9)')!.textContent).toContain('Mace only hits below 8');
});
test('no weapon and no fireball: a monster is fought bare-handed on tap', () => {
  show({ room: cards(['C9', 'C2', 'C3', 'C4']) });
  cardBtn('C9').click();
  expect(getState()!.health).toBe(11);
});
test('mage gets a fireball option', () => {
  show({ room: cards(['C5', 'C2', 'C3', 'C4']) }, 'mage');
  expect(root().textContent).toContain('Fireball ×2');
  cardBtn('C5').click();
  button('Fireball')!.click();
  expect(getState()!.health).toBe(20);
  expect(root().textContent).toContain('Fireball ×1');
});
test('flee after fleeing shows the reason and the button is disabled', () => {
  show();
  button('Flee')!.click();
  expect(button('Flee')!.disabled).toBe(true);
  expect(root().textContent).toContain('Already fled last room');
});
test('resolving the third card renders a new room of 4', () => {
  show({ room: cards(['C2', 'C3', 'C4', 'H5']) });
  cardBtn('C2').click(); cardBtn('C3').click();
  expect(cardButtons()).toHaveLength(2);
  cardBtn('C4').click();
  expect(cardButtons()).toHaveLength(4);
  expect(cardBtn('H5')).toBeTruthy();
});
