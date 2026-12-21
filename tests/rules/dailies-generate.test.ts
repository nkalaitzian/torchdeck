import { mergeDailies, redoFromArg } from '../../scripts/dailies';

const fake = (d: string) => ({ code: 'NEW' + d.slice(-2), line: 'line' + d.slice(-2) });
const base = { from: '2026-12-22', to: '2026-12-28', today: '2026-12-22', solve: fake };

test('fills missing dates and keeps existing entries unchanged', () => {
  const r = mergeDailies({ '2026-12-23': 'OLD', '2026-12-22': 'OLD2' }, { '2026-12-23': 'x', '2026-12-22': 'y' }, base);
  expect(r.table['2026-12-23']).toBe('OLD');
  expect(r.solutions['2026-12-23']).toBe('x');
  expect(r.table['2026-12-24']).toBe('NEW24');
  expect(r.solutions['2026-12-28']).toBe('line28');
  expect(Object.keys(r.table)).toEqual(['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28']);
  expect(Object.keys(r.solutions)).toEqual(Object.keys(r.table));
});
test('redo refuses dates that may already have been played', () => {
  expect(() => mergeDailies({}, {}, { ...base, redoFrom: '2026-12-24' })).toThrow(/at least 3 days/);
});
test('redo replaces entries from that date on only', () => {
  const old = { '2026-12-24': 'A', '2026-12-25': 'B', '2026-12-26': 'C' };
  const r = mergeDailies(old, { '2026-12-24': 'a', '2026-12-25': 'b', '2026-12-26': 'c' }, { ...base, redoFrom: '2026-12-25' });
  expect(r.table['2026-12-24']).toBe('A');
  expect(r.table['2026-12-25']).toBe('NEW25');
  expect(r.table['2026-12-26']).toBe('NEW26');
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
