import { newGame } from '../../src/rules/game';
import { challengeHash, readChallenge } from '../../src/rules/link';
import { parseSeedInput } from '../../src/rules/seed';

const TODAY = '2026-12-26';
const free = { mode: 'free', code: '7K3Q92XM' } as const;

// CONTRACT: links live on in chats, so these exact forms must keep working forever.
test('the link format is pinned', () => {
  expect(challengeHash(newGame({ ...free, hero: 'mage' }))).toBe('#seed=7K3Q92XM&hero=mage');
  expect(challengeHash(newGame({ ...free, hero: 'mage', twists: ['darkness'] }))).toBe('#seed=7K3Q92XM&hero=mage&twists=darkness');
  expect(challengeHash(newGame({ ...free, hero: 'mage', twists: ['current', 'darkness'] }))).toBe('#seed=7K3Q92XM&hero=mage&twists=darkness,current');
  expect(challengeHash(newGame({ mode: 'daily', code: '7K3Q92XM', hero: 'mage', dateKey: '2026-12-24' }))).toBe('#daily=2026-12-24');
});
test('a free link opens its seed, hero and twists', () => {
  expect(readChallenge('#seed=7K3Q92XM&hero=mage&twists=darkness,current', TODAY))
    .toEqual({ name: 'pick', mode: 'free', seed: '7K3Q92XM', hero: 'mage', twists: ['darkness', 'current'] });
  expect(readChallenge('#seed=7k3q-92xm', TODAY)).toEqual({ name: 'pick', mode: 'free', seed: '7K3Q92XM', hero: 'knight', twists: [] });
  expect(readChallenge('#seed=pizza', TODAY)).toMatchObject({ seed: parseSeedInput('pizza') });
  expect(readChallenge('#seed=7K3Q92XM&hero=barbarian&twists=darkness,current', TODAY)).toMatchObject({ twists: ['darkness'] });
});
test("a daily link opens that day: today's, or a past one", () => {
  expect(readChallenge('#daily=2026-12-26', TODAY)).toEqual({ name: 'pick', mode: 'daily' });
  expect(readChallenge('#daily=2026-12-24', TODAY)).toEqual({ name: 'pick', mode: 'daily', dateKey: '2026-12-24' });
});
test('a daily that is not open yet says so', () => {
  expect(readChallenge('#daily=2026-12-27', TODAY)).toEqual({ name: 'home', message: "That daily isn't open yet where you are. Try again tomorrow." });
});
test.each(['#seed=', '#seed=%20', '#seed=7K3Q92XM&hero=wizard', '#seed=7K3Q92XM&hero=toString', '#seed=7K3Q92XM&twists=fog', '#seed=7K3Q92XM&twists=darkness,fog',
  '#daily=', '#daily=2026-12-21', '#daily=2026-02-31', '#daily=2027-02-31', '#daily=soon', '#daily=2028-01-01'])('a broken link goes Home with a message: %s', hash => {
  expect(readChallenge(hash, TODAY)).toEqual({ name: 'home', message: "This link doesn't work. Ask your friend to send it again." });
});
test('any other address is not a challenge', () => {
  for (const hash of ['', '#', '#about', '#hero=mage']) expect(readChallenge(hash, TODAY)).toBeNull();
});

test('the Endless link format is pinned', () => {
  expect(challengeHash(newGame({ mode: 'endless', code: '7K3Q92XM', hero: 'mage' }))).toBe('#seed=7K3Q92XM&hero=mage&mode=endless');
  const opens = { name: 'pick', mode: 'endless', seed: '7K3Q92XM', hero: 'mage' };
  expect(readChallenge('#seed=7K3Q92XM&hero=mage&mode=endless', TODAY)).toEqual(opens);
  expect(readChallenge('#seed=7K3Q92XM&hero=mage&mode=endless&twists=darkness', TODAY)).toEqual(opens);
  expect(readChallenge('#seed=7K3Q92XM&mode=banana', TODAY)).toMatchObject({ name: 'home', message: "This link doesn't work. Ask your friend to send it again." });
});
