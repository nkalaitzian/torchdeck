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

test('the daily card shows the streak and win record once a daily is finished', () => {
  const root = document.getElementById('app')!;
  render(root);
  expect(root.querySelector('.streak')).toBeNull();
  const back = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return localDateKey(d); };
  const save = (key: string, won: boolean) =>
    localStorage.setItem(`torchdeck:best:daily:${key}`, JSON.stringify({ won, health: won ? 4 : 0, cleared: won ? 44 : 9 }));
  const line = () => { root.replaceChildren(); render(root); return root.querySelector('.streak')!.textContent; };
  localStorage.setItem('torchdeck:ontime', JSON.stringify([back(1), back(2)]));
  save(back(1), true); save(back(2), false); save(back(3), true);
  expect(line()).toBe('🔥 2-day streak · won 2 of 3');
  localStorage.setItem('torchdeck:ontime', JSON.stringify([back(3)]));
  expect(line()).toBe('Won 2 of 3');
});
