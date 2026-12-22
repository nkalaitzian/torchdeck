import { playEffect, refreshMusic, startAudio } from '../audio';
import { localDateKey } from '../rules/daily';
import { newGame, type GameState, type Mode } from '../rules/game';
import { clearRun, loadRun, loadTheme, recordResult, saveRun, saveTheme, type ThemeId } from '../storage';
import * as about from './about';
import { announce } from './announce';
import * as home from './home';
import * as dungeon from './dungeon';
import * as end from './end';
import * as howto from './howto';
import { installInputLock, lockInput } from './inputlock';
import * as past from './past';
import * as pick from './pick';
import * as whatsnew from './whatsnew';

/** `from: 'dungeon'` sends Back to the paused run instead of Home. A pick's `dateKey` is a past daily; `month` is YYYY-MM. */
export type Screen = { name: 'home' | 'whatsnew' } | { name: 'howto' | 'about'; from?: 'dungeon' } | { name: 'pick'; mode: Mode; dateKey?: string } | { name: 'past'; month?: string } | { name: 'dungeon' } | { name: 'end' };

type Render = (root: HTMLElement) => void;
const screens: Record<Screen['name'], Render> = {
  home: home.render, howto: howto.render, about: about.render, whatsnew: whatsnew.render, pick: pick.render, past: past.render, dungeon: dungeon.render, end: end.render,
};

let current: Screen = { name: 'home' };
let state: GameState | null = null;

export const currentScreen = (): Screen => current;
export const getState = (): GameState | null => state;
/** Back from How to play or About: to the paused run if that is where they were opened. */
export const back = (): void => go('from' in current && current.from === 'dungeon' ? { name: 'dungeon' } : { name: 'home' });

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

/** Deals the current run again from the start: same mode, deck, hero, date and twists. */
export function restartRun(): void {
  const s = state!;
  setState(newGame({ mode: s.mode, code: s.code, hero: s.hero, dateKey: s.dateKey ?? undefined, onTime: s.dateKey === localDateKey(new Date()), twists: s.twists }));
  playEffect('deal');
  go({ name: 'dungeon' });
}

export function applyTheme(t: ThemeId): void {
  document.documentElement.dataset.theme = t;
}
export function setTheme(t: ThemeId): void {
  saveTheme(t);
  applyTheme(t);
  refreshMusic();
}

export function start(): void {
  applyTheme(loadTheme());
  startAudio();
  installInputLock();
  announce(''); // the live region must exist before its first message, or that one may go unspoken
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
