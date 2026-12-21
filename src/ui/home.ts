import { dailyHero, dailyNumber, localDateKey } from '../rules/daily';
import { HEROES } from '../rules/heroes';
import type { RunResult } from '../rules/score';
import { bestDaily, loadTheme, type ThemeId } from '../storage';
import { go, setTheme } from './app';
import { h } from './dom';

const THEMES: { id: ThemeId; label: string; logo: string }[] = [
  { id: 'parchment', label: 'Parchment', logo: 'lockup-stacked-char.svg' },
  { id: 'torchlit', label: 'Torchlit', logo: 'lockup-stacked-ember.svg' },
  { id: 'flat', label: 'Bold flat', logo: 'lockup-stacked-white.svg' },
];

export function bestText(r: RunResult | null): string {
  if (!r) return '—';
  return r.won ? `${r.health} HP left` : `${r.cleared} / 44 cards cleared`;
}

export function render(root: HTMLElement): void {
  const key = localDateKey(new Date());
  const theme = loadTheme();
  const logo = THEMES.find(t => t.id === theme)!.logo;

  root.append(h('main', { class: 'screen home' },
    h('header', { class: 'title' },
      h('img', { class: 'logo', src: `${import.meta.env.BASE_URL}brand/${logo}`, alt: 'Torchdeck', width: 200, height: 129 }),
      h('p', { class: 'sub' }, 'a solo card dungeon'),
    ),
    h('button', { class: 'panel mode', onclick: () => go({ name: 'pick', mode: 'daily' }) },
      h('b', {}, h('span', { 'aria-hidden': 'true' }, '☀ '), `Daily Dungeon #${dailyNumber(key)}`),
      h('span', {}, `Today's deck · today's hero: ${HEROES[dailyHero(key)].name}`),
      h('span', {}, `Your best today: ${bestText(bestDaily(key))}`),
    ),
    h('button', { class: 'panel mode', onclick: () => go({ name: 'pick', mode: 'free' }) },
      h('b', {}, h('span', { 'aria-hidden': 'true' }, '🎲 '), 'Free Run'),
      h('span', {}, 'Any hero · random deck or type a seed'),
    ),
    h('button', { class: 'panel mode', disabled: true },
      h('b', {}, h('span', { 'aria-hidden': 'true' }, '📅 '), 'Past Dailies'),
      h('span', {}, 'Coming later: replay any earlier day'),
    ),
    h('div', { class: 'spacer' }),
    h('footer', { class: 'home-foot' },
      h('button', { class: 'link', onclick: () => go({ name: 'howto' }) }, 'How to play'),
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
