// @vitest-environment jsdom
import { dailyCode, dailyHero, localDateKey } from '../../src/rules/daily';
import { HEROES, HERO_ORDER } from '../../src/rules/heroes';
import { newGame } from '../../src/rules/game';
import { parseSeedInput } from '../../src/rules/seed';
import { getState, go, setState } from '../../src/ui/app';

const root = () => document.getElementById('app')!;
const tiles = () => [...root().querySelectorAll<HTMLButtonElement>('.hero-tile')];
const enter = () => [...root().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === 'Enter the dungeon')!;
const seedInput = () => root().querySelector<HTMLInputElement>('input')!;
const key = localDateKey(new Date());

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  setState(null);
});

test('daily pick has exactly one enabled hero tile: today\'s hero', () => {
  go({ name: 'pick', mode: 'daily' });
  expect(tiles()).toHaveLength(8);
  const enabled = tiles().filter(t => !t.disabled);
  expect(enabled).toHaveLength(1);
  expect(enabled[0].textContent).toContain(HEROES[dailyHero(key)].name);
  expect(seedInput()).toBeNull();
  enter().click();
  const s = getState()!;
  expect([s.mode, s.code, s.hero, s.dateKey]).toEqual(['daily', dailyCode(key), dailyHero(key), key]);
});
test('free pick: typed seed is parsed, default hero is Knight', () => {
  go({ name: 'pick', mode: 'free' });
  expect(tiles().every(t => !t.disabled)).toBe(true);
  expect(seedInput().getAttribute('autocapitalize')).toBe('characters');
  expect(seedInput().getAttribute('autocomplete')).toBe('off');
  expect(root().querySelector(`label[for="${seedInput().id}"]`)!.textContent).toBe('Seed (optional)');
  seedInput().value = 'pizza';
  enter().click();
  const s = getState()!;
  expect(s.code).toBe(parseSeedInput('pizza'));
  expect([s.mode, s.hero, s.dateKey]).toEqual(['free', 'knight', null]);
});
test('free pick: blank seed starts a random valid code', () => {
  go({ name: 'pick', mode: 'free' });
  seedInput().value = '   ';
  enter().click();
  expect(getState()!.code).toMatch(/^[0-9A-HJKMNP-TV-Z]{8}$/);
});
test('free pick with today\'s daily code and Cleric gives the daily deck', () => {
  go({ name: 'pick', mode: 'free' });
  tiles()[HERO_ORDER.indexOf('cleric')].click();
  expect(tiles()[HERO_ORDER.indexOf('cleric')].getAttribute('aria-pressed')).toBe('true');
  seedInput().value = dailyCode(key).toLowerCase();
  enter().click();
  const s = getState()!;
  expect(s.hero).toBe('cleric');
  expect(s.deck).toEqual(newGame({ mode: 'daily', code: dailyCode(key), hero: dailyHero(key), dateKey: key }).deck);
});
