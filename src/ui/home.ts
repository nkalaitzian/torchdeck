import { dailyHero, dailyNumber, localDateKey } from '../rules/daily';
import type { RunResult } from '../rules/score';
import { bestDaily, loadTheme, type ThemeId } from '../storage';
import { getState, go, setTheme } from './app';
import { cardsLeft, good, heroName } from './accent';
import { h, icon } from './dom';
import { openSettings } from './settings';

const GEAR_PATH = 'M19.14 12.94a7.07 7.07 0 0 0 0-1.88l2.03-1.58a.5.5 0 0 0 .12-.61l-1.92-3.32a.5.5 0 0 0-.59-.22l-2.39.96a7 7 0 0 0-1.62-.94l-.36-2.54a.48.48 0 0 0-.48-.41h-3.84a.48.48 0 0 0-.47.41l-.36 2.54a7.2 7.2 0 0 0-1.62.94l-2.39-.96a.49.49 0 0 0-.59.22L2.74 8.87a.48.48 0 0 0 .12.61l2.03 1.58a7.5 7.5 0 0 0 0 1.88l-2.03 1.58a.5.5 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54a7 7 0 0 0 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.48.48 0 0 0-.12-.61zM12 15.6a3.6 3.6 0 1 1 0-7.2 3.6 3.6 0 0 1 0 7.2z';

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

/** A run paused from the dungeon menu (or left by closing the tab), shown first. */
function continueCard(): HTMLElement | null {
  const s = getState();
  if (s?.status !== 'playing') return null;
  const where = s.mode === 'daily' && s.dateKey ? `Daily #${dailyNumber(s.dateKey)}` : 'Free';
  return h('button', { class: 'panel mode continue', onclick: () => go({ name: 'dungeon' }) },
    h('b', {}, h('span', { 'aria-hidden': 'true' }, '▶ '), 'Continue run'),
    h('span', {}, `${where} · `, heroName(s.hero), ' · ', good(`${Math.max(0, s.health)} HP`), ' · ', cardsLeft(s.deck.length + s.room.length)),
  );
}

export function render(root: HTMLElement): void {
  const key = localDateKey(new Date());
  const theme = loadTheme();
  const hasPast = dailyNumber(key) > 1;

  const gear = h('button', { class: 'menu-btn gear', 'aria-label': 'Settings', onclick: () => openSettings(gear) }, icon(GEAR_PATH));

  root.append(h('main', { class: 'screen home' },
    gear,
    h('header', { class: 'title' },
      h('img', { class: 'logo', src: themeLogo(), alt: 'Torchdeck', width: 200, height: 129 }),
      h('p', { class: 'sub' }, 'a solo card dungeon'),
    ),
    continueCard(),
    h('button', { class: 'panel mode', onclick: () => go({ name: 'pick', mode: 'daily' }) },
      h('b', {}, h('span', { 'aria-hidden': 'true' }, '☀ '), `Daily Dungeon #${dailyNumber(key)}`),
      h('span', {}, "Today's deck · today's hero: ", heroName(dailyHero(key))),
      h('span', {}, 'Your best today: ', resultText(bestDaily(key))),
    ),
    h('button', { class: 'panel mode', onclick: () => go({ name: 'pick', mode: 'free' }) },
      h('b', {}, h('span', { 'aria-hidden': 'true' }, '🎲 '), 'Free Run'),
      h('span', {}, 'Any hero · random deck or type a seed'),
    ),
    h('button', { class: 'panel mode', disabled: !hasPast, onclick: () => go({ name: 'past' }) },
      h('b', {}, h('span', { 'aria-hidden': 'true' }, '📅 '), 'Past Dailies'),
      h('span', {}, hasPast ? 'Replay any earlier day' : 'Opens tomorrow: replay any earlier day'),
    ),
    h('div', { class: 'spacer' }),
    h('footer', { class: 'home-foot' },
      h('span', {},
        h('button', { class: 'link', onclick: () => go({ name: 'howto' }) }, 'How to play'),
        ' · ',
        h('button', { class: 'link', onclick: () => go({ name: 'about' }) }, 'About')),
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
