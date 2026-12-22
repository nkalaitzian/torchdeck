// @vitest-environment jsdom
import { announce } from '../../src/ui/announce';
import { start } from '../../src/ui/app';

const region = () => document.getElementById('announce');
beforeEach(() => { document.body.innerHTML = '<div id="app"></div>'; localStorage.clear(); });

test('the same message twice in a row changes the live region, so it is spoken again', () => {
  const seen = ['Seed copied', 'Seed copied', 'Seed copied'].map(t => { announce(t); return region()!.textContent!; });
  expect(seen[1]).not.toBe(seen[0]);
  expect(seen[2]).not.toBe(seen[1]);
  expect(seen.map(t => t.trim())).toEqual(['Seed copied', 'Seed copied', 'Seed copied']);
});

test('the live region is there, empty, before the first message', () => {
  start();
  expect(region()?.textContent).toBe('');
});
