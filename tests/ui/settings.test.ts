// @vitest-environment jsdom
import * as audio from '../../src/audio';
import { newGame } from '../../src/rules/game';
import { bestDaily, loadSound, loadTheme } from '../../src/storage';
import { go, setState, setTheme } from '../../src/ui/app';

const root = () => document.getElementById('app')!;
const sheet = () => root().querySelector<HTMLElement>('.settings');
const button = (text: string) => [...root().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === text)!;
const entry = () => [...root().querySelectorAll<HTMLButtonElement>('.home .mode')].find(b => b.textContent!.includes('Settings'))!;
const radio = (value: string) => sheet()!.querySelector<HTMLInputElement>(`input[value="${value}"]`)!;
const slider = (i: number) => sheet()!.querySelectorAll<HTMLInputElement>('input[type="range"]')[i];
const escape = () => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

beforeEach(() => {
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  setState(null);
  audio.setSound({ music: 'match', musicVolume: 40, effectsVolume: 70 });
  setTheme('torchlit');
  go({ name: 'home' });
});
afterEach(() => { vi.restoreAllMocks(); });

test('Settings comes right after Past Dailies and Cards on Home and opens on the current choice', () => {
  expect(entry().parentElement!.previousElementSibling!.textContent).toContain('Past Dailies');
  entry().click();
  expect(sheet()!.getAttribute('role')).toBe('dialog');
  expect(document.activeElement).toBe(radio('match'));
  expect(radio('match').checked).toBe(true);
  expect(sheet()!.textContent).toContain('Match theme · Torchlight');
  expect([...sheet()!.querySelectorAll<HTMLInputElement>('input[type="radio"]')].map(r => r.value)).toEqual(['match', 'torch', 'lute', 'deep', 'off']);
  expect([slider(0).value, slider(1).value]).toEqual(['40', '70']);
  expect(root().querySelector('.home')!.hasAttribute('inert')).toBe(true);
});
test("the match row names the current theme's track", () => {
  setTheme('parchment');
  entry().click();
  expect(sheet()!.textContent).toContain('Match theme · Old lute');
});
test('changes are saved at once, and releasing the effects slider plays a sample', () => {
  const play = vi.spyOn(audio, 'playEffect');
  entry().click();
  radio('deep').click();
  expect(loadSound().music).toBe('deep');
  slider(0).value = '15';
  slider(0).dispatchEvent(new Event('input', { bubbles: true }));
  slider(1).value = '90';
  slider(1).dispatchEvent(new Event('input', { bubbles: true }));
  expect(loadSound()).toEqual({ music: 'deep', musicVolume: 15, effectsVolume: 90 });
  expect(sheet()!.textContent).toContain('15');
  expect(play).not.toHaveBeenCalled();
  slider(1).dispatchEvent(new Event('change', { bubbles: true }));
  expect(play.mock.calls).toEqual([['slash']]);
});
test('Done, Escape and a tap outside close it and return focus', () => {
  const ways = [() => button('Done').click(), escape, () => root().querySelector<HTMLElement>('.menu-backdrop')!.click()];
  for (const close of ways) {
    entry().click();
    expect(sheet()).toBeTruthy();
    close();
    expect(sheet()).toBeNull();
    expect(document.activeElement).toBe(entry());
    expect(root().querySelector('.home')!.hasAttribute('inert')).toBe(false);
  }
});
test('over the pause menu, Escape closes Settings only', () => {
  setState(newGame({ mode: 'free', code: '7K3Q92XM', hero: 'cleric' }));
  go({ name: 'dungeon' });
  root().querySelector<HTMLButtonElement>('button[aria-label="Menu"]')!.click();
  button('Settings').click();
  expect(sheet()).toBeTruthy();
  escape();
  expect(sheet()).toBeNull();
  expect(root().querySelector('.menu-sheet')).toBeTruthy();
  expect(document.activeElement).toBe(button('Settings'));
});
test('the second press of a double tap cannot move a slider or take the focus', () => {
  const press = (el: Element, type: string) => {
    const e = new Event(type, { bubbles: true, cancelable: true });
    el.dispatchEvent(e);
    return e.defaultPrevented;
  };
  vi.useFakeTimers();
  entry().click();
  for (const el of [slider(0), root().querySelector('.menu-backdrop')!]) {
    expect(press(el, 'mousedown')).toBe(true);
    expect(press(el, 'touchstart')).toBe(true);
  }
  vi.advanceTimersByTime(400);
  expect(press(slider(0), 'mousedown')).toBe(false);
  expect(press(slider(0), 'touchstart')).toBe(false);
  vi.useRealTimers();
});

describe('your progress', () => {
  const status = () => sheet()!.querySelector('.copy-status')!.textContent;
  const daily = JSON.stringify({ won: true, health: 5, cleared: 44 });
  const pick = async (text: string) => {
    const input = sheet()!.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, 'files', { value: [{ text: () => Promise.resolve(text) }], configurable: true });
    input.dispatchEvent(new Event('change'));
    await new Promise(r => setTimeout(r, 0));
  };
  const text = `{"app":"torchdeck","version":1,"theme":"parchment","sound":{"music":"deep","musicVolume":15,"effectsVolume":90},"bests":{"daily:2026-12-22":${daily}},"onTime":["2026-12-22"]}`;

  test('is only there when Settings is opened from Home', () => {
    entry().click();
    expect(button('Export')).toBeTruthy();
    expect(button('Import')).toBeTruthy();
    setState(newGame({ mode: 'free', code: '7K3Q92XM', hero: 'cleric' }));
    go({ name: 'dungeon' });
    root().querySelector<HTMLButtonElement>('button[aria-label="Menu"]')!.click();
    button('Settings').click();
    expect(button('Export')).toBeUndefined();
  });
  test('Export downloads a dated file', async () => {
    let blob: Blob | undefined;
    URL.createObjectURL = b => { blob = b as Blob; return 'blob:progress'; };
    URL.revokeObjectURL = () => {};
    let name = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { name = this.download; });
    entry().click();
    button('Export').click();
    expect(name).toMatch(/^torchdeck-progress-\d{4}-\d\d-\d\d\.json$/);
    expect(blob!.type).toBe('application/json');
    expect(blob!.size).toBeGreaterThan(50);
  });
  test('Import asks first; refusing changes nothing', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    entry().click();
    await pick(text);
    expect(confirm).toHaveBeenCalledWith('Add 1 daily and 0 Free Run results and replace your settings? Better results you already have are kept.');
    expect(bestDaily('2026-12-22')).toBeNull();
    expect(loadTheme()).toBe('torchlit');
  });
  test('the question names Endless results when the file has some', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const file = JSON.parse(text) as { bests: Record<string, unknown> };
    file.bests['endless:knight'] = { won: false, health: 0, cleared: 30 };
    entry().click();
    await pick(JSON.stringify(file));
    expect(confirm).toHaveBeenCalledWith('Add 1 daily, 0 Free Run and 1 Endless results and replace your settings? Better results you already have are kept.');
  });
  test('Import applies the settings at once and says what happened', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    entry().click();
    await pick(text);
    expect(document.documentElement.dataset.theme).toBe('parchment');
    expect(audio.getSound()).toEqual({ music: 'deep', musicVolume: 15, effectsVolume: 90 });
    expect(radio('deep').checked).toBe(true);
    expect(status()).toBe('Imported: 1 new result, 0 better than yours.');
    button('Done').click();
    expect(root().querySelector('.home')!.textContent).toMatch(/won 1 of 1/i);
    expect(document.activeElement).toBe(entry());
  });
  test('a bad file is refused without asking', async () => {
    const confirm = vi.spyOn(window, 'confirm');
    entry().click();
    await pick('{bad');
    expect(confirm).not.toHaveBeenCalled();
    expect(status()).toBe("This isn't a Torchdeck progress file, or it is damaged.");
  });
});
