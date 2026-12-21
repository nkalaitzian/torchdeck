import type { GameState, Mode } from '../rules/game';
import { clearRun, loadRun, loadTheme, recordResult, saveRun, saveTheme, type ThemeId } from '../storage';
import * as home from './home';
import * as dungeon from './dungeon';
import * as end from './end';
import * as howto from './howto';
import { installInputLock, lockInput } from './inputlock';
import * as pick from './pick';

export type Screen = { name: 'home' } | { name: 'howto' } | { name: 'pick'; mode: Mode } | { name: 'dungeon' } | { name: 'end' };

type Render = (root: HTMLElement) => void;
const screens: Record<Screen['name'], Render> = {
  home: home.render, howto: howto.render, pick: pick.render, dungeon: dungeon.render, end: end.render,
};

let current: Screen = { name: 'home' };
let state: GameState | null = null;

export const currentScreen = (): Screen => current;
export const getState = (): GameState | null => state;

export function go(screen: Screen): void {
  current = screen;
  const root = document.getElementById('app')!;
  root.replaceChildren();
  screens[screen.name](root);
  lockInput();
  window.scrollTo?.(0, 0);
}

/** Every state change is saved; a run that just ended records its result and shows the end screen. */
export function setState(s: GameState | null): void {
  const wasPlaying = state?.status === 'playing';
  state = s;
  if (!s) { clearRun(); return; }
  saveRun(s);
  if (wasPlaying && s.status !== 'playing') {
    recordResult(s);
    go({ name: 'end' });
  }
}

export function applyTheme(t: ThemeId): void {
  document.documentElement.dataset.theme = t;
}
export function setTheme(t: ThemeId): void {
  saveTheme(t);
  applyTheme(t);
}

export function start(): void {
  applyTheme(loadTheme());
  installInputLock();
  const saved = loadRun();
  try {
    if (saved?.status === 'playing') {
      state = saved;
      go({ name: 'dungeon' });
    } else go({ name: 'home' });
  } catch {
    // A saved run that passed the checks but still can't be drawn: drop it rather than show a blank page.
    setState(null);
    go({ name: 'home' });
  }
}
