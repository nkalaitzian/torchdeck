// @vitest-environment jsdom
import {
  bestDaily, bestFree, bestHero, dailyRecord, dailyStreak, exportProgress, importProgress, loadKeys, loadSound, loadTheme,
  bestEndless, readProgress, saveKeys, saveSound, saveTheme, type Progress,
} from '../src/storage';

const TODAY = '2026-12-26';
const won = (health: number) => ({ won: true, health, cleared: 44 });
const lost = (cleared: number) => ({ won: false, health: 0, cleared });
const save = (key: string, value: unknown) => localStorage.setItem(`torchdeck:${key}`, JSON.stringify(value));
const everything = () => Object.fromEntries(Object.keys(localStorage).toSorted().map(k => [k, localStorage.getItem(k)]));
const file = (over: Record<string, unknown> = {}) => JSON.stringify({ app: 'torchdeck', version: 1, bests: {}, onTime: [], ...over });
/** Reads a file that must be good. */
function read(text: string): Progress {
  const p = readProgress(text, TODAY);
  if (typeof p === 'string') throw new Error(p);
  return p;
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

function fill(): void {
  saveTheme('parchment');
  saveSound({ music: 'deep', musicVolume: 15, effectsVolume: 90 });
  saveKeys(false);
  save('feats', ['first-light', 'giant-slayer']);
  save('ontime', ['2026-12-24', '2026-12-25']);
  save('best:daily:2026-12-24', lost(20));
  save('best:daily:2026-12-25', won(7));
  save('best:free:7K3Q92XM:knight', won(12));
  save('best:free:7K3Q92XM:knight:darkness+current', lost(31));
  save('best:hero:knight', won(12));
  save('best:hero:knight:darkness+current', lost(31));
}

test('export, clear, import: everything is back as it was', () => {
  fill();
  const before = everything();
  const text = exportProgress();
  localStorage.clear();
  expect(importProgress(read(text))).toEqual({ added: 4, better: 0 });
  expect(everything()).toEqual(before);
  expect(bestFree('7K3Q92XM', 'knight', ['darkness', 'current'])).toEqual(lost(31));
  expect([dailyStreak('2026-12-25'), dailyRecord()]).toEqual([2, { won: 1, played: 2 }]);
});
test('the keyboard switch travels too; a file without it changes nothing', () => {
  saveKeys(false);
  const text = exportProgress();
  importProgress(read(file({})));
  expect(loadKeys()).toBe(false);
  saveKeys(true);
  importProgress(read(text));
  expect(loadKeys()).toBe(false);
});
test('the run in progress and anything else saved stay out of the file', () => {
  fill();
  save('run', { v: 1, secret: 'x' });
  save('other', 'x');
  expect(Object.keys(JSON.parse(exportProgress()) as object)).toEqual(['app', 'version', 'theme', 'sound', 'keys', 'bests', 'onTime', 'feats']);
  expect(exportProgress()).not.toContain('secret');
});
test('the better result stays, whichever side it is on, and days on time add up', () => {
  save('ontime', ['2026-12-25']);
  save('best:daily:2026-12-25', won(9));
  save('best:hero:mage', lost(10));
  save('best:free:7K3Q92XM:mage', lost(10));
  const text = file({
    onTime: ['2026-12-24'],
    bests: { 'daily:2026-12-24': lost(5), 'daily:2026-12-25': won(3), 'hero:mage': won(1), 'free:7K3Q92XM:mage': won(1) },
  });
  expect(importProgress(read(text))).toEqual({ added: 1, better: 1 });
  expect(bestDaily('2026-12-25')).toEqual(won(9));
  expect(bestHero('mage')).toEqual(won(1));
  expect(dailyStreak('2026-12-25')).toBe(2);
  const after = everything();
  expect(importProgress(read(text))).toEqual({ added: 0, better: 0 });
  expect(everything()).toEqual(after);
});
test('settings are replaced, and a file without them keeps yours', () => {
  saveTheme('flat');
  saveSound({ music: 'lute', musicVolume: 1, effectsVolume: 2 });
  importProgress(read(file()));
  expect([loadTheme(), loadSound().music]).toEqual(['flat', 'lute']);
  importProgress(read(file({ theme: 'parchment', sound: { music: 'off', musicVolume: 10, effectsVolume: 999 } })));
  expect(loadTheme()).toBe('parchment');
  expect(loadSound()).toEqual({ music: 'off', musicVolume: 10, effectsVolume: 70 });
});
test.each([
  ['not JSON', '{bad'], ['empty', ''], ['null', 'null'], ['a list', '[]'], ['another app', JSON.stringify({ app: 'x', version: 1, bests: {} })],
  ['no results', JSON.stringify({ app: 'torchdeck', version: 1 })], ['results as a list', file({ bests: [] })], ['a bad version', file({ version: 'one' })],
])('refuses a file that is %s', (_, text) => {
  expect(readProgress(text, TODAY)).toBe("This isn't a Torchdeck progress file, or it is damaged.");
});
test('refuses a newer format', () => {
  expect(readProgress(file({ version: 2 }), TODAY)).toBe('This file comes from a newer version of Torchdeck. Reload the game and try again.');
});
test('bad entries are left out and counted; good ones still come in', () => {
  const p = read(file({
    onTime: ['2026-12-25', '2026-12-24', '2026-12-99', 7],
    bests: {
      'daily:2026-12-25': won(3),
      'daily:2026-12-21': won(3), 'daily:2026-12-27': won(3), 'daily:2026-02-31': won(3), 'daily:2027-13-01': won(3), // before launch, future, not dates
      'free:7K3Q92XU:mage': won(3), 'free:7K3Q92XM:wizard': won(3), 'hero:mage:fog': won(3), 'hero:mage:current+darkness': won(3),
      '../run': won(3), 'daily:2026-12-24': won(99), 'hero:mage': won(0), 'hero:rogue': { won: false, health: 4, cleared: 9 },
      'hero:cleric': lost(45), 'hero:knight': lost(1.5), 'hero:ranger': { won: 'yes', health: 3, cleared: 44 }, 'hero:paladin': null,
    },
  }));
  expect(p.bests).toEqual([['daily:2026-12-25', won(3)]]);
  expect(p.onTime).toEqual(['2026-12-25']);
  expect([p.daily, p.free, p.skipped]).toEqual([1, 0, 16]);
});
test('unknown fields of a result are dropped', () => {
  const p = read(file({ bests: { 'hero:mage': { ...won(3), extra: '<b>' } } }));
  expect(p.bests).toEqual([['hero:mage', won(3)]]);
});
test('when storage is full, everything is put back and it says so', () => {
  fill();
  const text = file({ theme: 'flat', bests: { 'daily:2026-12-24': won(1), 'daily:2026-12-26': won(2) } });
  const before = everything();
  const real = Storage.prototype.setItem;
  let writes = 0;
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, k: string, v: string) {
    if (++writes === 3) throw new Error('QuotaExceeded');
    real.call(this, k, v);
  });
  expect(importProgress(read(text))).toBeNull();
  expect(everything()).toEqual(before);
});

test('Endless bests export and import', () => {
  save('best:endless:knight', lost(111));
  const text = exportProgress();
  localStorage.clear();
  const p = read(text);
  expect([p.endless, p.daily, p.free, p.skipped]).toEqual([1, 0, 0, 0]);
  expect(importProgress(p)).toEqual({ added: 1, better: 0 });
  expect(bestEndless('knight')).toEqual(lost(111));
});
test('an Endless best is only a loss, in whole rooms', () => {
  for (const bad of [won(1), { won: false, health: 1, cleared: 3 }, lost(4), lost(-3), lost(300003)]) {
    expect(read(file({ bests: { 'endless:knight': bad } }))).toMatchObject({ bests: [], skipped: 1 });
  }
  expect(read(file({ bests: { 'endless:wizard': lost(3) } })).skipped).toBe(1);
  expect(read(file({ bests: { 'free:7K3Q92XM:knight': lost(45) } })).skipped).toBe(1);
});
