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
test('the Barbarian is offered Rage while the charge lasts, then fights on tap', () => {
  show({ room: cards(['C14', 'C9', 'C3', 'C4']) }, 'barbarian');
  expect(root().textContent).toContain('Barbarian · Rage ×1');
  cardBtn('C14').click();
  expect(button('Fireball')).toBeUndefined();
  button('Rage')!.click();
  expect(document.getElementById('announce')!.textContent).toContain('Rage destroyed the Dragon. 26 of 26 health.');
  expect(root().textContent).toContain('Barbarian · Rage ×0');
  cardBtn('C9').click();
  expect(getState()!.health).toBe(17);
});
test('a Barbarian saved before Rage fights on tap', () => {
  show({ room: cards(['C9', 'C2', 'C3', 'C4']), fireballs: 0 }, 'barbarian');
  cardBtn('C9').click();
  expect(getState()!.health).toBe(17);
});
const notices = () => [...root().querySelectorAll('.flee-notice')].map(n => n.textContent);
test('after fleeing, a notice says why Flee is locked, then goes away; each blocked tap shows it again', () => {
  vi.useFakeTimers();
  try {
    const text = 'You fled! Clear this room to flee again';
    show();
    button('Flee')!.click();
    expect(button('Flee')!.getAttribute('aria-disabled')).toBe('true');
    expect(notices()).toEqual([text]);
    vi.advanceTimersByTime(2000);
    const before = getState();
    button('Flee')!.click();
    expect(getState()).toBe(before); // nothing played, nothing fled
    vi.advanceTimersByTime(2000);
    expect(notices()).toEqual([text]); // one notice, its time restarted by the tap
    vi.advanceTimersByTime(1000);
    expect(notices()).toEqual([]);
    button('Flee')!.click();
    expect(notices()).toEqual([text]);
  } finally { vi.useRealTimers(); }
});
test('a started room shows its notice only when Flee is tapped', () => {
  show({ room: cards(['C2', 'C3', 'C4', 'H5']) });
  cardBtn('C2').click();
  expect(notices()).toEqual([]);
  button('Flee')!.click();
  expect(notices()).toEqual(['Room already started']);
});
test('a cleared room and a fled room animate differently, once', () => {
  const room = () => root().querySelector('.room')!.className;
  show({ room: cards(['C2', 'C3', 'C4', 'C5']) });
  expect(room()).toBe('room');
  cardBtn('C2').click(); cardBtn('C3').click();
  expect(room()).toBe('room');
  cardBtn('C4').click();
  expect(room()).toBe('room dealt');
  document.querySelector<HTMLButtonElement>('.menu-btn')!.click();
  expect(room()).toBe('room');
  button('Resume')!.click();
  button('Flee')!.click();
  expect(room()).toBe('room fled');
});
test('resolving the third card renders a new room of 4', () => {
  show({ room: cards(['C2', 'C3', 'C4', 'H5']) });
  cardBtn('C2').click(); cardBtn('C3').click();
  expect(cardButtons()).toHaveLength(2);
  cardBtn('C4').click();
  expect(cardButtons()).toHaveLength(4);
  expect(cardBtn('H5')).toBeTruthy();
});
test('Undo appears after the first card of a room only, and gives Flee back', () => {
  show({ room: cards(['C9', 'H6', 'C3', 'C4']) });
  expect(button('Undo')).toBeUndefined();
  cardBtn('C9').click();
  expect(getState()!.health).toBe(11);
  expect(button('Flee')!.getAttribute('aria-disabled')).toBe('true');
  button('Undo')!.click();
  expect(getState()!.health).toBe(20);
  expect(cardButtons().map(b => b.dataset.id)).toEqual(['C9', 'H6', 'C3', 'C4']);
  expect(button('Undo')).toBeUndefined();
  expect(button('Flee')!.hasAttribute('aria-disabled')).toBe(false);
  cardBtn('C3').click();
  cardBtn('C4').click();
  expect(button('Undo')).toBeUndefined();
});
const grid = () => [...root().querySelector('.room')!.children].map(el => el.getAttribute('data-id'));
test('cards stay in their place in the grid when others are played and when new ones are dealt', () => {
  show({ room: cards(['C2', 'C3', 'C4', 'H5']), deck: cards(['S2', 'H6', 'S4', 'S5']) });
  cardBtn('C4').click();
  expect(grid()).toEqual(['C2', 'C3', null, 'H5']);
  cardBtn('C2').click();
  expect(grid()).toEqual([null, 'C3', null, 'H5']);
  expect(document.activeElement).toBe(cardBtn('C3')); // the next card after the gap
  cardBtn('C3').click();
  expect(grid()).toEqual(['S2', 'H6', 'S4', 'H5']);
  expect(cardBtn('H5').classList).toContain('kept'); // the leftover doesn't replay the deal
  expect(document.activeElement).toBe(cardBtn('H6')); // the card dealt where the last one was played
  cardBtn('S4').click();
  expect(grid()).toEqual(['S2', 'H6', null, 'H5']);
});
test('tapping the seed copies it without touching the run', async () => {
  const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  show();
  const before = getState();
  root().querySelector<HTMLButtonElement>('.seed-copy')!.click();
  await vi.waitFor(() => expect(document.getElementById('announce')!.textContent).toBe('Seed copied'));
  expect(writeText).toHaveBeenCalledWith('7K3Q-92XM');
  expect(root().querySelector('.seed-copy.copied')).toBeTruthy();
  expect(getState()).toBe(before);
});
test('without a clipboard, tapping the seed shows it to copy by hand', async () => {
  Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
  show();
  root().querySelector<HTMLButtonElement>('.seed-copy')!.click();
  await vi.waitFor(() => expect(root().querySelector('textarea')!.value).toBe('7K3Q-92XM'));
  expect(root().querySelector('.seed-copy.copied')).toBeNull();
});
