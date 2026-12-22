// @vitest-environment jsdom
import { dailyCode, dailyHero } from '../../src/rules/daily';
import { formatCode } from '../../src/rules/seed';
import { bestDaily } from '../../src/storage';
import { getState, go, setState } from '../../src/ui/app';

const root = () => document.getElementById('app')!;
const buttons = () => [...root().querySelectorAll<HTMLButtonElement>('button')];
const button = (text: string) => buttons().find(b => b.textContent!.includes(text))!;
const labelled = (label: string) => root().querySelector<HTMLButtonElement>(`[aria-label^="${label}"]`)!;
const openDays = () => [...root().querySelectorAll<HTMLButtonElement>('.day:not(:disabled)')].map(b => b.dataset.date);
const today = (y: number, m: number, d: number) => vi.setSystemTime(new Date(y, m - 1, d, 12));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  setState(null);
});
afterEach(() => { vi.useRealTimers(); });

test('Home: closed on launch day, open from the next day', () => {
  today(2026, 12, 22);
  go({ name: 'home' });
  expect(button('Past Dailies').disabled).toBe(true);
  expect(button('Past Dailies').textContent).toContain('tomorrow');
  today(2026, 12, 23);
  go({ name: 'home' });
  button('Past Dailies').click();
  expect(root().querySelector('h1')!.textContent).toBe('Past Dailies');
});

test('only days from launch to yesterday can be opened', () => {
  today(2026, 12, 25);
  go({ name: 'past' });
  expect(root().querySelectorAll('.day')).toHaveLength(31);
  expect(openDays()).toEqual(['2026-12-22', '2026-12-23', '2026-12-24']);
  expect(labelled('Previous month').disabled).toBe(true);
  expect(labelled('Next month').disabled).toBe(true);
});

test('months run from launch to yesterday, across the new year', () => {
  today(2027, 1, 1); // January has nothing to replay yet
  go({ name: 'past' });
  expect(root().textContent).toContain('December 2026');
  expect(labelled('Next month').disabled).toBe(true);
  today(2027, 1, 3);
  go({ name: 'past' });
  expect(root().textContent).toContain('January 2027');
  expect(openDays()).toEqual(['2027-01-01', '2027-01-02']);
  expect(root().querySelector<HTMLElement>('.day')!.style.gridColumnStart).toBe('5'); // a Friday, weeks start on Monday
  labelled('Previous month').click();
  expect(root().textContent).toContain('December 2026');
  expect(openDays()).toHaveLength(10);
  expect(document.activeElement).toBe(labelled('Next month')); // Previous is now off
  labelled('Next month').click();
  expect(root().textContent).toContain('January 2027');
});

test('a past day plays its own deck and hero, and only its own best changes', () => {
  today(2027, 1, 3);
  const key = '2026-12-24';
  go({ name: 'past', month: '2026-12' });
  root().querySelector<HTMLButtonElement>(`[data-date="${key}"]`)!.click();
  expect(root().textContent).toContain('Daily #3');
  expect(root().textContent).toContain('24 December 2026');
  expect(root().textContent).toContain(formatCode(dailyCode(key)));
  expect(root().textContent).not.toContain('today');
  expect(root().querySelectorAll('.hero-tile:not(:disabled)')).toHaveLength(1);
  button('Back').click();
  expect(root().textContent).toContain('December 2026');

  root().querySelector<HTMLButtonElement>(`[data-date="${key}"]`)!.click();
  button('Enter the dungeon').click();
  const s = getState()!;
  expect([s.mode, s.code, s.hero, s.dateKey]).toEqual(['daily', dailyCode(key), dailyHero(key), key]);
  setState({ ...s, status: 'won', health: 9 });
  expect(bestDaily(key)).toMatchObject({ won: true, health: 9 });
  expect(bestDaily('2027-01-03')).toBeNull();
  expect(root().textContent).toContain('Your best for this day: 9 HP left');

  button('New run').click();
  const day = root().querySelector<HTMLButtonElement>(`[data-date="${key}"]`)!;
  expect(day.textContent).toBe('249 HP');
  expect(day.getAttribute('aria-label')).toContain('9 HP left');
});

test("today's daily still says today on the end screen", () => {
  today(2027, 1, 3);
  go({ name: 'pick', mode: 'daily' });
  button('Enter the dungeon').click();
  setState({ ...getState()!, status: 'dead', health: 0 });
  expect(root().textContent).toContain('Your best today');
});
