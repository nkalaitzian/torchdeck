// @vitest-environment jsdom
import { RELEASES } from '../../src/changelog';
import { go, setState } from '../../src/ui/app';

const root = () => document.getElementById('app')!;
const link = () => root().querySelector<HTMLButtonElement>('.whats-new')!;
const seen = () => localStorage.getItem('torchdeck:seen');
const fresh = () => [...root().querySelectorAll('.release.unread b')].map(b => b.textContent);
const newest = RELEASES[0].version;
const home = () => go({ name: 'home' });

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  setState(null);
});
afterEach(() => vi.restoreAllMocks());

test('releases run from newest to oldest, each with a date, a title and something to say', () => {
  const number = (v: string) => { const [major, minor] = v.split('.').map(Number); return major * 1000 + minor; };
  const versions = RELEASES.map(r => number(r.version));
  expect(versions).toEqual([...new Set(versions)].toSorted((a, b) => b - a));
  expect(RELEASES.map(r => r.date)).toEqual(RELEASES.map(r => r.date).toSorted().toReversed());
  for (const r of RELEASES) {
    expect(r.version).toMatch(/^\d+\.\d+$/);
    expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(r.title && r.items.length).toBeTruthy();
  }
});
test("a player from before this page has everything since 1.10 unread, starting with the page itself", () => {
  localStorage.setItem('torchdeck:theme', 'flat');
  home();
  const n = RELEASES.findIndex(r => r.version === '1.10');
  expect(n).toBeGreaterThan(0);
  expect(RELEASES[n - 1].title).toBe("What's new page");
  expect(link().getAttribute('aria-label')).toBe(`What's new, ${n} unread`);
  expect(link().textContent).toBe(`What's new${n}`);
});
test('a brand-new player has nothing unread, also after playing', () => {
  home();
  expect(link().textContent).toBe("What's new");
  expect(link().hasAttribute('aria-label')).toBe(false);
  localStorage.setItem('torchdeck:theme', 'flat');
  home();
  expect(link().textContent).toBe("What's new");
});
test('opening the page marks the unread ones and clears the highlight', () => {
  localStorage.setItem('torchdeck:seen', RELEASES[2].version);
  home();
  expect(link().textContent).toBe("What's new2");
  link().click();
  expect(fresh()).toEqual([RELEASES[0].title, RELEASES[1].title]);
  expect(root().querySelectorAll('.release')).toHaveLength(RELEASES.length);
  expect(root().textContent).toContain('Earlier updates');
  expect(seen()).toBe(newest);
  [...root().querySelectorAll('button')].find(b => b.textContent === 'Back')!.click();
  expect(link().textContent).toBe("What's new");
  link().click();
  expect(fresh()).toEqual([]);
  expect(root().textContent).not.toContain('Earlier updates');
});
test('a version this build does not know counts as read and is kept', () => {
  localStorage.setItem('torchdeck:seen', '99.0');
  home();
  expect(link().textContent).toBe("What's new");
  expect(seen()).toBe('99.0');
});
test('nothing is highlighted when nothing can be saved', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('SecurityError'); });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('QuotaExceeded'); });
  home();
  expect(link().textContent).toBe("What's new");
});
