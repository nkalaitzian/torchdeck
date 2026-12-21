import { candidateCode, dailyCode, dailyHero, derivedHero, localDateKey, type Daily } from '../../src/rules/daily';
import table from '../../src/rules/dailies.json';
import { newGame } from '../../src/rules/game';
import { HERO_ORDER, codeFromString, hash32 } from '../../src/rules/seed';
import { decodeMoves, replay } from '../../src/rules/solver';
import solutions from '../fixtures/daily-solutions.json';

const DAY = 86_400_000;
const addDays = (key: string, n: number) => new Date(Date.parse(key + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
const today = localDateKey(new Date());
const entries = table as Record<string, Daily>;
const lines = solutions as Record<string, string>;

test('candidate codes: attempt 0 is the old derivation, later ones add #n', () => {
  expect(candidateCode('2026-12-25', 0)).toBe(codeFromString('daily:2026-12-25'));
  expect(candidateCode('2026-12-25', 3)).toBe(codeFromString('daily:2026-12-25#3'));
});
test('failsafe: a date missing from the table uses the old derivation', () => {
  expect(dailyCode('2099-01-01')).toBe(codeFromString('daily:2099-01-01'));
  expect(dailyCode('2099-01-01', {})).toBe(codeFromString('daily:2099-01-01'));
  expect(dailyHero('2099-01-01')).toBe(HERO_ORDER[hash32('hero:2099-01-01') % 4]);
  expect(dailyHero('2099-01-01', {})).toBe(derivedHero('2099-01-01'));
});
test('the table wins when it has the date', () => {
  const t: Record<string, Daily> = { '2026-12-25': { code: '7K3Q92XM', hero: 'barbarian' } };
  expect(dailyCode('2026-12-25', t)).toBe('7K3Q92XM');
  expect(dailyHero('2026-12-25', t)).toBe('barbarian');
  expect(derivedHero('2026-12-25')).toBe('cleric');
});
test('every entry names a real hero, and the first year keeps the original rotation', () => {
  const all = Object.entries(entries);
  expect(all.filter(([, e]) => !HERO_ORDER.includes(e.hero))).toEqual([]);
  const firstYear = all.filter(([d]) => d <= '2027-12-22');
  expect(firstYear.map(([d, e]) => [d, e.hero])).toEqual(firstYear.map(([d]) => [d, derivedHero(d)]));
});
test('the table covers every day from Daily #1 to 60 days ahead', () => {
  const missing: string[] = [];
  for (let d = '2026-12-22'; d <= addDays(today, 60); d = addDays(d, 1)) if (!entries[d]) missing.push(d);
  expect(missing.length ? `Daily table is running out from ${missing[0]}: run npm run dailies` : "covered").toBe("covered");
});
test('every daily has a saved winning line', () => {
  expect(Object.keys(entries).filter(d => !lines[d])).toEqual([]);
});
// Dates nearer than 3 days may already have been played and can't be regenerated, so a rules change
// that breaks one of them must not block CI (same as past dailies); everything after is re-proved.
test('every daily from 3 days ahead replays its saved winning line', () => {
  const from = addDays(today, 3);
  const dates = Object.keys(entries).filter(d => d >= from);
  expect(dates.length).toBeGreaterThan(57);
  for (const d of dates) {
    const s = newGame({ mode: 'daily', code: dailyCode(d), hero: dailyHero(d), dateKey: d });
    expect([d, replay(s, decodeMoves(lines[d])).status]).toEqual([d, 'won']);
  }
});
