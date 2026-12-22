// @vitest-environment jsdom
import { render } from '../../src/ui/howto';

beforeEach(() => { document.body.innerHTML = '<div id="app"></div>'; });

test('How to play has a closed section for playing with a real deck', () => {
  const root = document.getElementById('app')!;
  render(root);
  const d = root.querySelector('details')!;
  expect(d.open).toBe(false);
  expect(d.querySelector('summary')!.textContent).toBe('Play it with a real deck');
  expect(d.textContent).toContain('Take out the jokers, the red jacks, queens, kings and aces: 44 cards are left.');
  expect(d.textContent).toContain('Jack 11, Queen 12, King 13, Ace 14');
});
test('the original game is named only in the credit line', () => {
  const root = document.getElementById('app')!;
  render(root);
  expect(root.textContent!.match(/Scoundrel/g)).toHaveLength(1);
});
test('How to play explains Endless', () => {
  const root = document.getElementById('app')!;
  render(root);
  expect([...root.querySelectorAll('h2')].map(h => h.textContent)).toContain('Endless');
  expect(root.textContent).toContain('your score is the rooms you cleared');
});
test('Endless: the upgrade is named before the shuffle, as it happens', () => {
  const root = document.getElementById('app')!;
  render(root);
  expect(root.textContent!.indexOf('pick an upgrade')).toBeGreaterThan(-1);
  expect(root.textContent!.indexOf('pick an upgrade')).toBeLessThan(root.textContent!.indexOf('deck is shuffled again'));
});
