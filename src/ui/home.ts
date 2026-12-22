import { dailyHero, dailyNumber, localDateKey } from '../rules/daily';
import { roomsText } from '../rules/endless';
import { HERO_ORDER } from '../rules/heroes';
import type { RunResult } from '../rules/score';
import { bestDaily, bestEndless, dailyRecord, dailyStreak, hideTutorial, loadTheme, offerTutorial, SLOTS, type Slot, type ThemeId } from '../storage';
import { twistText } from '../rules/twists';
import { currentScreen, go, resumeRun, savedRun, setTheme, startTutorial } from './app';
import { announce } from './announce';
import { cardsLeft, good, heroName } from './accent';
import { h } from './dom';
import { featCount } from './feats';
import { openSettings } from './settings';
import { unread } from './whatsnew';

const THEMES: { id: ThemeId; label: string; logo: string }[] = [
  { id: 'parchment', label: 'Parchment', logo: 'lockup-stacked-char.svg' },
  { id: 'torchlit', label: 'Torchlit', logo: 'lockup-stacked-ember.svg' },
  { id: 'flat', label: 'Bold flat', logo: 'lockup-stacked-white.svg' },
];

/** URL of the logo drawn for the current theme. */
export const themeLogo = (): string =>
  `${import.meta.env.BASE_URL}brand/${THEMES.find(t => t.id === loadTheme())!.logo}`;

/** bestText, with a win's health in green. */
export const resultText = (r: RunResult | null): string | HTMLElement => r?.won ? good(bestText(r)) : bestText(r);

export function bestText(r: RunResult | null): string {
  if (!r) return '—';
  return r.won ? `${r.health} HP left` : `${r.cleared} / 44 cards cleared`;
}

/** "🔥 5-day streak", or null without one. */
export function streakText(): HTMLElement | null {
  const n = dailyStreak(localDateKey(new Date()));
  return n > 0 ? h('span', { class: 'streak' }, h('span', { 'aria-hidden': 'true' }, '🔥 '), `${n}-day streak`) : null;
}

/** The daily card's last line: the streak and how many dailies were won; null before the first one. */
function recordLine(): HTMLElement | null {
  const { won, played } = dailyRecord();
  if (played === 0) return null;
  const line = streakText() ?? h('span', { class: 'streak' });
  line.append(`${line.textContent ? ' · won' : 'Won'} ${won} of ${played}`);
  return line;
}

/** A run paused from the dungeon menu (or left by closing the tab), shown first. */
function continueCard(slot: Slot): HTMLElement | null {
  const s = savedRun(slot);
  if (s?.status !== 'playing') return null;
  const endless = s.mode === 'endless';
  const where = s.mode === 'daily' && s.dateKey ? `Daily #${dailyNumber(s.dateKey)}` : endless ? 'Endless' : 'Free';
  return h('button', { class: 'panel mode continue', onclick: () => resumeRun(slot) },
    h('b', {}, h('span', { 'aria-hidden': 'true' }, '▶ '), 'Continue run'),
    h('span', {}, `${where} · `, heroName(s.hero), `${twistText(s.twists)} · `, endless && `Room ${s.rooms + 1} · `, good(`${Math.max(0, s.health)} HP`), !endless && ' · ', !endless && cardsLeft(s.deck.length + s.room.length)),
  );
}

/** The most rooms any hero has cleared. */
function endlessLine(): string {
  const bests = HERO_ORDER.flatMap(id => bestEndless(id)?.cleared ?? []);
  return bests.length > 0 ? `Best: ${roomsText(Math.max(...bests) / 3)}` : 'How far can you get?';
}

/** The tutorial, with an x of its own on top: a button can't hold another button. */
function learnCard(root: HTMLElement): HTMLElement | null {
  if (!offerTutorial()) return null;
  const dismiss = () => {
    hideTutorial();
    go({ name: 'home' });
    root.querySelector<HTMLButtonElement>('.mode')!.focus();
    announce('Tutorial hidden. You can still start it from How to play.');
  };
  return h('div', { class: 'learn-card' },
    h('button', { class: 'panel mode learn', onclick: startTutorial },
      h('b', {}, h('span', { 'aria-hidden': 'true' }, '🎓 '), 'Learn to play'),
      h('span', {}, 'A guided mini dungeon · 11 cards'),
    ),
    h('button', { class: 'dismiss', 'aria-label': 'Hide the tutorial', title: 'Hide the tutorial', onclick: dismiss }, '✕'),
  );
}

export function render(root: HTMLElement): void {
  const news = unread(); // first: it tells a new player by nothing being saved yet
  const key = localDateKey(new Date());
  const theme = loadTheme();
  const screen = currentScreen();
  const message = screen.name === 'home' && screen.message;
  const hasPast = dailyNumber(key) > 1;

  const settings = h('button', { class: 'panel mode open-settings', onclick: () => openSettings(settings) },
    h('b', {}, h('span', { 'aria-hidden': 'true' }, '⚙ '), 'Settings'),
    h('span', {}, 'Sound · progress'),
  );

  root.append(h('main', { class: 'screen home' },
    h('header', { class: 'title' },
      h('img', { class: 'logo', src: themeLogo(), alt: 'Torchdeck', width: 200, height: 129 }),
      h('p', { class: 'sub' }, 'a solo card dungeon'),
    ),
    message ? h('p', { class: 'panel notice' }, message) : null, // spoken through announce()
    ...SLOTS.map(continueCard),
    learnCard(root),
    h('button', { class: 'panel mode', onclick: () => go({ name: 'pick', mode: 'daily' }) },
      h('b', {}, h('span', { 'aria-hidden': 'true' }, '☀ '), `Daily Dungeon #${dailyNumber(key)}`),
      h('span', {}, "Today's deck · today's hero: ", heroName(dailyHero(key))),
      h('span', {}, 'Your best today: ', resultText(bestDaily(key))),
      recordLine(),
    ),
    h('div', { class: 'mode-pair' },
      h('button', { class: 'panel mode', onclick: () => go({ name: 'pick', mode: 'free' }) },
        h('b', {}, h('span', { 'aria-hidden': 'true' }, '🎲 '), 'Free Run'),
        h('span', {}, 'Any hero, any deck'),
      ),
      h('button', { class: 'panel mode', onclick: () => go({ name: 'pick', mode: 'endless' }) },
        h('b', {}, h('span', { 'aria-hidden': 'true' }, '♾ '), 'Endless'),
        h('span', {}, endlessLine()),
      ),
    ),
    h('div', { class: 'mode-pair' },
      h('button', { class: 'panel mode', disabled: !hasPast, onclick: () => go({ name: 'past' }) },
        h('b', {}, h('span', { 'aria-hidden': 'true' }, '📅 '), 'Past Dailies'),
        h('span', {}, hasPast ? 'Replay earlier days' : 'Opens tomorrow'),
      ),
      h('button', { class: 'panel mode open-feats', onclick: () => go({ name: 'feats' }) },
        h('b', {}, h('span', { 'aria-hidden': 'true' }, '🏆 '), 'Feats'),
        h('span', {}, `${featCount()} earned`),
      ),
    ),
    h('div', { class: 'mode-pair' },
      h('button', { class: 'panel mode open-cards', onclick: () => go({ name: 'gallery' }) },
        h('b', {}, h('span', { 'aria-hidden': 'true' }, '🃏 '), 'Cards'),
        h('span', {}, 'See all 44'),
      ),
      settings,
    ),
    h('div', { class: 'spacer' }),
    h('footer', { class: 'home-foot' },
      h('span', { class: 'foot-links' },
        h('button', { class: 'link', onclick: () => go({ name: 'howto' }) }, 'How to play'),
        ' · ',
        h('button', { class: 'link', onclick: () => go({ name: 'about' }) }, 'About'),
        ' · ',
        h('button', {
          class: news > 0 ? 'link whats-new unread' : 'link whats-new',
          'aria-label': news > 0 ? `What's new, ${news} unread` : undefined,
          onclick: () => go({ name: 'whatsnew' }),
        }, h('span', {}, "What's new", news > 0 && h('i', {}, String(news))))),
      h('div', { class: 'themes', role: 'group', 'aria-label': 'Theme' },
        ...THEMES.map(t => h('button', {
          class: `dot dot-${t.id}`,
          'aria-label': `${t.label} theme`,
          'aria-pressed': String(t.id === theme),
          onclick: () => { setTheme(t.id); root.replaceChildren(); render(root); },
        })),
      ),
    ),
  ));
}
