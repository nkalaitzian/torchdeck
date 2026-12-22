// @vitest-environment jsdom
import * as audio from '../../src/audio';
import { newGame } from '../../src/rules/game';
import { loadSound } from '../../src/storage';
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

test('Settings comes right after Past Dailies on Home and opens on the current choice', () => {
  expect(entry().previousElementSibling!.textContent).toContain('Past Dailies');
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
