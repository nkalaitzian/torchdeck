import { appendHero, insertHeroes, mergeDailies, redoFromArg } from '../../scripts/dailies';
import { HERO_ORDER, hash32, type HeroId } from '../../src/rules/seed';

const fake = (d: string, hero: HeroId) => ({ code: 'NEW' + d.slice(-2), hero, line: 'line' + d.slice(-2) });
const e = (code: string) => ({ code, hero: 'knight' as const });
const base = { from: '2026-12-22', to: '2026-12-28', today: '2026-12-22', solve: fake };

test('fills missing dates and keeps existing entries unchanged', () => {
  const r = mergeDailies({ '2026-12-23': e('OLD'), '2026-12-22': e('OLD2') }, { '2026-12-23': 'x', '2026-12-22': 'y' }, base);
  expect(r.table['2026-12-23']).toEqual(e('OLD'));
  expect(r.solutions['2026-12-23']).toBe('x');
  expect(r.table['2026-12-24']).toEqual({ code: 'NEW24', hero: appendHero('2026-12-24') });
  expect(r.solutions['2026-12-28']).toBe('line28');
  expect(Object.keys(r.table)).toEqual(['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28']);
  expect(Object.keys(r.solutions)).toEqual(Object.keys(r.table));
});
test('redo refuses dates that may already have been played', () => {
  expect(() => mergeDailies({}, {}, { ...base, redoFrom: '2026-12-24' })).toThrow(/at least 3 days/);
});
test('redo replaces entries from that date on only', () => {
  const old = { '2026-12-24': e('A'), '2026-12-25': e('B'), '2026-12-26': e('C') };
  const r = mergeDailies(old, { '2026-12-24': 'a', '2026-12-25': 'b', '2026-12-26': 'c' }, { ...base, redoFrom: '2026-12-25' });
  expect(r.table['2026-12-24']).toEqual(e('A'));
  expect(r.table['2026-12-25']).toEqual({ code: 'NEW25', hero: 'knight' }); // redo keeps the day's hero
  expect(r.table['2026-12-26']?.code).toBe('NEW26');
});
test('a date with no proven deck stops the run', () => {
  expect(() => mergeDailies({}, {}, { ...base, solve: () => { throw new Error('no winnable deck for 2026-12-22'); } })).toThrow(/2026-12-22/);
});
test('--redo-from needs a date', () => {
  expect(redoFromArg([])).toBeUndefined();
  expect(redoFromArg(['--redo-from', '2027-02-01'])).toBe('2027-02-01');
  expect(() => redoFromArg(['--redo-from'])).toThrow(/YYYY-MM-DD/);
  expect(() => redoFromArg(['--redo-from', 'feb'])).toThrow(/YYYY-MM-DD/);
});
test('appended dates rotate through all eight heroes', () => {
  expect(appendHero('2028-03-01')).toBe(HERO_ORDER[hash32('hero:2028-03-01') % 8]);
});
test('the solver is told which codes are taken', () => {
  const seen: number[] = [];
  mergeDailies({ '2026-12-22': e('OLD') }, { '2026-12-22': 'x' }, { ...base, to: '2026-12-23', solve: (d, hero, used) => { seen.push(used.size); return fake(d, hero); } });
  expect(seen).toEqual([1]);
});

describe('inserting the new heroes', () => {
  const old = { '2026-12-22': e('A'), '2026-12-23': e('B'), '2026-12-24': e('C'), '2026-12-25': e('D'), '2026-12-26': e('E') };
  const lines = { '2026-12-22': 'a', '2026-12-23': 'b', '2026-12-24': 'c', '2026-12-25': 'd', '2026-12-26': 'e' };
  const heroes: HeroId[] = ['paladin', 'rogue', 'ranger', 'warlock'];
  const calls: [string, HeroId, number][] = [];
  const r = insertHeroes(old, lines, {
    from: '2026-12-24', heroes,
    solve: (d, hero, used) => { calls.push([d, hero, used.size]); return { code: 'N' + d.slice(-2), hero, line: 'n' + d.slice(-2) }; },
  });
  test('dates before from stay put', () => {
    expect(r.table['2026-12-22']).toEqual(e('A'));
    expect(r.table['2026-12-23']).toEqual(e('B'));
  });
  test('existing entries keep their order and data on every other date', () => {
    expect([r.table['2026-12-24'], r.table['2026-12-26'], r.table['2026-12-28']]).toEqual([e('C'), e('D'), e('E')]);
    expect([r.solutions['2026-12-24'], r.solutions['2026-12-26'], r.solutions['2026-12-28']]).toEqual(['c', 'd', 'e']);
  });
  test('new-hero days fill the gaps, cycling the new heroes', () => {
    expect(calls.map(([d, h]) => [d, h])).toEqual([['2026-12-25', 'paladin'], ['2026-12-27', 'rogue'], ['2026-12-29', 'ranger']]);
    expect(r.table['2026-12-25']).toEqual({ code: 'N25', hero: 'paladin' });
    expect(r.solutions['2026-12-29']).toBe('n29');
    expect(calls.map(c => c[2])).toEqual([5, 6, 7]);
    expect(Object.keys(r.table)).toEqual(Object.keys(r.solutions));
    expect(Object.keys(r.table)).toHaveLength(8);
  });
});
