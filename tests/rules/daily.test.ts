import { LAUNCH_DATE, dailyCode, dailyHero, dailyNumber, localDateKey, streak } from '../../src/rules/daily';
import { shuffleDeck } from '../../src/rules/seed';

test('daily numbering and derivation', () => {
  expect(dailyNumber(LAUNCH_DATE)).toBe(1);
  expect(dailyNumber('2027-03-28')).toBe(dailyNumber('2027-03-27') + 1); // DST weekend
  expect(dailyCode('2026-12-25')).toBe(dailyCode('2026-12-25'));
  expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
});
test('CONTRACT: daily code and hero pinned', () => {
  expect([dailyCode('2026-12-25'), dailyHero('2026-12-25')]).toMatchInlineSnapshot(`
    [
      "46FF2ABA",
      "cleric",
    ]
  `);
  expect([dailyCode('2027-01-01'), dailyHero('2027-01-01')]).toMatchInlineSnapshot(`
    [
      "A5XWDC9Y",
      "warlock",
    ]
  `);
});
test('CONTRACT: daily decks pinned', () => {
  // spec: "assert the exact deck for two fixed dates"
  expect(shuffleDeck(dailyCode('2026-12-25')).slice(0, 8).map(c => c.id)).toMatchInlineSnapshot(`
    [
      "S10",
      "C2",
      "S9",
      "H5",
      "D2",
      "C7",
      "H4",
      "H3",
    ]
  `);
  expect(shuffleDeck(dailyCode('2027-01-01')).slice(0, 8).map(c => c.id)).toMatchInlineSnapshot(`
    [
      "S5",
      "D4",
      "C4",
      "C3",
      "H8",
      "C6",
      "C12",
      "C5",
    ]
  `);
});

test('streak: days in a row up to today, or to yesterday while today is still open', () => {
  const days = ['2026-12-28', '2026-12-30', '2026-12-31', '2027-01-01'];
  expect(streak(days, '2027-01-01')).toBe(3); // over a new year
  expect(streak(days, '2027-01-02')).toBe(3); // today not played yet
  expect(streak(days, '2027-01-03')).toBe(0); // a whole day missed
  expect(streak(days, '2026-12-29')).toBe(1);
  expect(streak(['2027-02-28', '2027-03-01'], '2027-03-01')).toBe(2);
  expect(streak([], '2027-01-01')).toBe(0);
});
