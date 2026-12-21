import { LAUNCH_DATE, dailyCode, dailyHero, dailyNumber, localDateKey } from '../../src/rules/daily';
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
      "PG2Y90XC",
      "cleric",
    ]
  `);
  expect([dailyCode('2027-01-01'), dailyHero('2027-01-01')]).toMatchInlineSnapshot(`
    [
      "4C073VN1",
      "knight",
    ]
  `);
});
test('CONTRACT: daily decks pinned', () => {
  // spec: "assert the exact deck for two fixed dates"
  expect(shuffleDeck(dailyCode('2026-12-25')).slice(0, 8).map(c => c.id)).toMatchInlineSnapshot(`
    [
      "D10",
      "C11",
      "C2",
      "D9",
      "C6",
      "D2",
      "H2",
      "H8",
    ]
  `);
  expect(shuffleDeck(dailyCode('2027-01-01')).slice(0, 8).map(c => c.id)).toMatchInlineSnapshot(`
    [
      "S7",
      "C10",
      "D10",
      "S12",
      "C8",
      "H8",
      "C2",
      "H10",
    ]
  `);
});
