import { playEffect, refreshMusic, startAudio } from '../audio';
import { localDateKey } from '../rules/daily';
import { newGame, type GameState, type Mode } from '../rules/game';
import type { FeatId } from '../rules/feats';
import type { HeroId } from '../rules/heroes';
import { readChallenge } from '../rules/link';
import type { Twist } from '../rules/twists';
import { clearRun, hideTutorial, keepEndlessScore, loadRun, loadTheme, recordResult, saveRun, saveTheme, SLOTS, slotOf, type Slot, type ThemeId } from '../storage';
import * as about from './about';
import { announce } from './announce';
import { installControls } from './controls';
import * as home from './home';
import * as dungeon from './dungeon';
import * as end from './end';
import * as feats from './feats';
import * as gallery from './gallery';
import * as howto from './howto';
import { installInputLock, lockInput } from './inputlock';
import * as past from './past';
import * as pick from './pick';
import * as upgrade from './upgrade';
import { newTutorial, renderReady } from './tutorial';
import * as watch from './watch';
import * as whatsnew from './whatsnew';

/** `from: 'dungeon'` sends Back to the paused run instead of Home. A pick's `dateKey` is a past daily; its
 * `seed`, `hero` and `twists` come from a challenge link. `month` is YYYY-MM.
 * `watch` shows a past daily's winning run; closing it goes back to `from`. */
export type Screen = { name: 'home'; message?: string } | { name: 'whatsnew' | 'gallery' | 'feats' } | { name: 'howto' | 'about'; from?: 'dungeon' } | { name: 'pick'; mode: Mode; dateKey?: string; seed?: string; hero?: HeroId; twists?: Twist[] } | { name: 'past'; month?: string } | { name: 'watch'; dateKey: string; from: Screen } | { name: 'dungeon' | 'tutorial' | 'ready' | 'upgrade' } | { name: 'end'; feats?: FeatId[] };

type Render = (root: HTMLElement) => void;
const screens: Record<Screen['name'], Render> = {
  home: home.render, howto: howto.render, about: about.render, gallery: gallery.render, feats: feats.render, whatsnew: whatsnew.render, pick: pick.render, past: past.render, watch: watch.render, dungeon: dungeon.render, end: end.render, tutorial: dungeon.render, ready: renderReady, upgrade: upgrade.render,
};

let current: Screen = { name: 'home' };
const runs: Record<Slot, GameState | null> = { run: null, endless: null };
/** The slot of the run on the screen, or last on it. */
let open: Slot = 'run';
/** The tutorial's own run, never saved, so the player's run and bests stay as they are. */
let lesson: GameState | null = null;

export const currentScreen = (): Screen => current;
export const getState = (): GameState | null => current.name === 'tutorial' ? lesson : runs[open];
export const savedRun = (slot: Slot): GameState | null => runs[slot];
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
  if (current.name === 'tutorial') {
    lesson = s;
    if (s?.status === 'won') { hideTutorial(); go({ name: 'ready' }); }
    return;
  }
  if (!s) { runs[open] = null; clearRun(open); return; }
  open = slotOf(s);
  const wasPlaying = runs[open]?.status === 'playing';
  runs[open] = s;
  saveRun(s);
  if (wasPlaying && s.status !== 'playing') {
    go({ name: 'end', feats: recordResult(s) });
  }
}

/** Deals the current run again from the start: same mode, deck, hero, date and twists. */
export function restartRun(): void {
  const s = getState()!;
  if (s.mode === 'endless') keepEndlessScore(s);
  setState(newGame({ mode: s.mode, code: s.code, hero: s.hero, dateKey: s.dateKey ?? undefined, onTime: s.dateKey === localDateKey(new Date()), twists: s.twists }));
  playEffect('deal');
  go({ name: 'dungeon' });
}

export function resumeRun(slot: Slot): void {
  open = slot;
  try {
    go({ name: 'dungeon' });
  } catch {
    // A saved run that passed the checks but still can't be drawn: drop it rather than show a blank page.
    setState(null);
    go({ name: 'home' });
  }
}

export function startTutorial(): void {
  lesson = newTutorial();
  playEffect('deal');
  go({ name: 'tutorial' });
}

export function applyTheme(t: ThemeId): void {
  document.documentElement.dataset.theme = t;
}
export function setTheme(t: ThemeId): void {
  saveTheme(t);
  applyTheme(t);
  refreshMusic();
}

/** Opens the challenge in the page's address, if there is one. It is cleared, so a reload doesn't open it again. */
export function openLink(): boolean {
  const challenge = readChallenge(location.hash, localDateKey(new Date()));
  if (!challenge) return false;
  history.replaceState(null, '', location.pathname + location.search);
  go(challenge);
  if (challenge.name === 'home') announce(challenge.message);
  return true;
}

export function start(): void {
  applyTheme(loadTheme());
  startAudio();
  installInputLock();
  installControls();
  announce(''); // the live region must exist before its first message, or that one may go unspoken
  whatsnew.unread(); // before anything is saved, even when a link skips Home: it tells a new player by that
  window.addEventListener('hashchange', openLink);
  for (const slot of SLOTS) {
    const saved = loadRun(slot);
    if (saved?.status === 'playing') runs[slot] = saved;
  }
  if (openLink()) return; // the saved runs wait on Home
  const playing = SLOTS.filter(slot => runs[slot]);
  if (playing.length === 1) resumeRun(playing[0]);
  else go({ name: 'home' }); // with both, the player picks
}
