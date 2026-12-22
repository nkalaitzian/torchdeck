import { candidateCode, dailyCode, dailyHero, derivedHero, localDateKey, type Daily } from '../../src/rules/daily';
import table from '../../src/rules/dailies.json';
import { newGame } from '../../src/rules/game';
import { HERO_ORDER, codeFromString, hash32 } from '../../src/rules/seed';
import { decodeMoves, replay } from '../../src/rules/solver';
import solutions from '../../src/rules/daily-solutions.json';
import { HEROES_INSERTED_FROM, HEROES_INSERTED_UNTIL, addDays } from '../../scripts/dailies';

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
  for (const odd of ['toString', 'constructor', '__proto__']) { // names every object inherits
    expect([dailyCode(odd), dailyHero(odd)]).toEqual([candidateCode(odd, 0), derivedHero(odd)]);
  }
});
test('the table wins when it has the date', () => {
  const t: Record<string, Daily> = { '2026-12-25': { code: '7K3Q92XM', hero: 'barbarian' } };
  expect(dailyCode('2026-12-25', t)).toBe('7K3Q92XM');
  expect(dailyHero('2026-12-25', t)).toBe('barbarian');
  expect(derivedHero('2026-12-25')).toBe('cleric');
});
test('every entry names a real hero, and every code is used once', () => {
  const all = Object.values(entries);
  expect(all.filter(e => !HERO_ORDER.includes(e.hero))).toEqual([]);
  expect(new Set(all.map(e => e.code)).size).toBe(all.length);
});
test('days before the new heroes keep the original rotation', () => {
  const before = Object.keys(entries).filter(d => d < HEROES_INSERTED_FROM);
  expect(before.length).toBeGreaterThan(0);
  expect(before.map(d => [d, entries[d].hero])).toEqual(before.map(d => [d, derivedHero(d)]));
});
// Proven from the codes themselves: each moved day is the original entry of from+k, and each new day was
// solved for its own hero.
const madeFrom = (seedText: string, code: string) => Array.from({ length: 200 }, (_, n) => codeFromString(seedText + (n ? '#' + n : ''))).includes(code);
test('from the insert on, original days (in order) alternate with Paladin, Rogue, Ranger and Warlock days', () => {
  const NEW = ['paladin', 'rogue', 'ranger', 'warlock'];
  const bad: string[] = [];
  let k = 0;
  for (let d = HEROES_INSERTED_FROM; d <= HEROES_INSERTED_UNTIL; d = addDays(d, 2), k++) {
    const orig = addDays(HEROES_INSERTED_FROM, k);
    const old = entries[d];
    if (!old || old.hero !== derivedHero(orig) || !madeFrom('daily:' + orig, old.code)) bad.push(`${d} (was ${orig})`);
    const nd = addDays(d, 1);
    const fresh = entries[nd];
    if (!fresh || fresh.hero !== NEW[k % 4] || !madeFrom(`daily:${nd}:${fresh.hero}`, fresh.code)) bad.push(nd);
  }
  expect(bad).toEqual([]);
  expect(k).toBeGreaterThan(300);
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
