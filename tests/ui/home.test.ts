// @vitest-environment jsdom
import { dailyHero, dailyNumber, localDateKey } from '../../src/rules/daily';
import { HEROES } from '../../src/rules/heroes';
import { loadTheme } from '../../src/storage';
import { render } from '../../src/ui/home';

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; });

test('home shows the daily number and today\'s hero', () => {
  const root = document.getElementById('app')!;
  render(root);
  const key = localDateKey(new Date());
  expect(root.textContent).toContain(`Daily Dungeon #${dailyNumber(key)}`);
  expect(root.textContent).toContain(HEROES[dailyHero(key)].name);
  expect(root.textContent).toContain('Your best today: —');
  expect(root.querySelector('img')!.getAttribute('alt')).toBe('Torchdeck');
});
test('theme dots switch and save the theme', () => {
  const root = document.getElementById('app')!;
  render(root);
  root.querySelector<HTMLButtonElement>('[aria-label="Parchment theme"]')!.click();
  expect(document.documentElement.dataset.theme).toBe('parchment');
  expect(loadTheme()).toBe('parchment');
  expect(root.querySelector('[aria-label="Parchment theme"]')!.getAttribute('aria-pressed')).toBe('true');
  expect(root.querySelector('[aria-label="Torchlit theme"]')!.getAttribute('aria-pressed')).toBe('false');
  expect(root.querySelector('img')!.getAttribute('src')).toContain('lockup-stacked-char.svg');
});
