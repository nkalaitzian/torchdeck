// @vitest-environment jsdom
import { dailyCode, dailyHero, localDateKey } from '../../src/rules/daily';
import { HEROES, HERO_ORDER, type HeroId } from '../../src/rules/heroes';
import { newGame } from '../../src/rules/game';
import { parseSeedInput } from '../../src/rules/seed';
import { dailyStreak } from '../../src/storage';
import { getState, go, restartRun, setState } from '../../src/ui/app';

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

describe('hero bests on the free pick', () => {
  const save = (bestKey: string, won: boolean, health: number, cleared: number) =>
    localStorage.setItem(`torchdeck:best:hero:${bestKey}`, JSON.stringify({ won, health, cleared }));
  const best = (id: HeroId) => tiles()[HERO_ORDER.indexOf(id)].querySelector('.hero-best')!;
  const twist = (name: string) => [...root().querySelectorAll<HTMLButtonElement>('.twist')].find(b => b.textContent!.startsWith(name))!;

  test('each tile shows a win, a loss or no best', () => {
    save('knight', true, 14, 44);
    save('mage', false, 0, 31);
    go({ name: 'pick', mode: 'free' });
    expect(best('knight').textContent).toBe('Best: 14 HP');
    expect(best('knight').querySelector('.good')!.textContent).toBe('14 HP');
    expect(best('mage').textContent).toBe('Best: 31/44');
    expect(best('mage').querySelector('.good')).toBeNull();
    expect(best('rogue').textContent).toBe('Best: —');
  });
  test('the tiles follow the twist switches', () => {
    save('knight', true, 14, 44);
    save('knight:darkness', false, 0, 20);
    save('knight:current', true, 3, 44);
    save('knight:darkness+current', false, 0, 9);
    go({ name: 'pick', mode: 'free' });
    twist('Darkness').click();
    expect(best('knight').textContent).toBe('Best: 20/44');
    twist('The current').click();
    expect(best('knight').textContent).toBe('Best: 9/44');
    twist('Darkness').click();
    expect(best('knight').textContent).toBe('Best: 3 HP');
    twist('The current').click();
    expect(best('knight').textContent).toBe('Best: 14 HP');
  });
  test('the Barbarian never plays The current: its tile ignores it, and picking it resets the others', () => {
    save('barbarian', true, 5, 44);
    save('knight', true, 14, 44);
    go({ name: 'pick', mode: 'free' });
    twist('The current').click();
    expect(best('barbarian').textContent).toBe('Best: 5 HP');
    expect(best('knight').textContent).toBe('Best: —');
    tiles()[HERO_ORDER.indexOf('barbarian')].click();
    expect(best('knight').textContent).toBe('Best: 14 HP');
  });
  test('the daily pick shows none', () => {
    save('knight', true, 14, 44);
    go({ name: 'pick', mode: 'daily' });
    expect(root().querySelector('.hero-best')).toBeNull();
  });
});

describe('a daily counts toward the streak only when started on its day', () => {
  afterEach(() => vi.useRealTimers());
  const at = (time: string) => vi.useFakeTimers({ now: new Date(time), toFake: ['Date'] });

  test('today\'s daily, a past one and a free run', () => {
    at('2026-12-26T12:00:00');
    go({ name: 'pick', mode: 'daily' }); enter().click();
    expect(getState()!.onTime).toBe(true);
    setState(null);
    go({ name: 'pick', mode: 'daily', dateKey: '2026-12-25' }); enter().click();
    expect(getState()!.onTime).toBe(false);
    setState(null);
    go({ name: 'pick', mode: 'free' }); enter().click();
    expect(getState()!.onTime).toBe(false);
  });
  test('a run ending after midnight still counts; playing it again does not', () => {
    at('2026-12-26T23:50:00');
    go({ name: 'pick', mode: 'daily' }); enter().click();
    at('2026-12-27T00:10:00');
    setState({ ...getState()!, status: 'dead', health: 0, cleared: 12 });
    expect(dailyStreak('2026-12-27')).toBe(1);
    restartRun();
    expect(getState()!.dateKey).toBe('2026-12-26');
    expect(getState()!.onTime).toBe(false);
  });
});
