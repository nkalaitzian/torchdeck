// @vitest-environment jsdom
import { HERO_ORDER } from '../../src/rules/heroes';
import { newGame, type GameState } from '../../src/rules/game';
import { getState, go, setState } from '../../src/ui/app';

const root = () => document.getElementById('app')!;
const q = (sel: string) => root().querySelector<HTMLElement>(sel);
function play(over: Partial<GameState> = {}) {
  setState({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'mage' }), ...over });
}

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; setState(null); });

test('the dungeon colours the hero, health and cards left', () => {
  play({ health: 14 });
  go({ name: 'dungeon' });
  expect(q('.top .hero-mage')!.textContent).toBe('Mage · Fireball ×2');
  expect(q('.meta .good')!.textContent).toBe('14 / 20');
  const left = q('.meta .left')!;
  expect(left.textContent).toBe('44 cards left');
  expect(left.style.getPropertyValue('--t')).toBe('0');
});
test('cards left turns redder as the deck runs out', () => {
  play();
  const s = getState()!;
  setState({ ...s, deck: [] });
  go({ name: 'dungeon' });
  expect(q('.meta .left')!.style.getPropertyValue('--t')).toBe(String(Math.round((1 - s.room.length / 44) * 100) / 100));
});
test('Home colours the Continue run line and today\'s hero', () => {
  play({ health: 9 });
  go({ name: 'home' });
  const cont = q('.continue')!;
  expect(cont.querySelector('.hero-mage')!.textContent).toBe('Mage');
  expect(cont.querySelector('.good')!.textContent).toBe('9 HP');
  expect(cont.querySelector('.left')!.textContent).toBe('44 cards left');
  expect(root().querySelectorAll('.mode [class^="hero-"]').length).toBe(2);
});
test('hero tiles carry their colour', () => {
  go({ name: 'pick', mode: 'free' });
  expect([...root().querySelectorAll('.hero-tile b')].map(b => b.className))
    .toEqual(HERO_ORDER.map(id => `hero-${id}`));
});
test('the end screen shows a win\'s HP in green, a death\'s score plain', () => {
  play();
  setState({ ...getState()!, status: 'won', health: 7, cleared: 44 });
  expect(q('.end-head .hero-mage')!.textContent).toBe('Mage');
  expect(q('.score')!.querySelector('.good')!.textContent).toBe('7 HP left');
  expect(q('.best .good')!.textContent).toBe('7 HP left');
  play();
  setState({ ...getState()!, status: 'dead', health: 0, cleared: 12 });
  expect(q('.score .good')).toBeNull();
});
