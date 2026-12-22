import { FEATS } from '../rules/feats';
import { HERO_ORDER } from '../rules/heroes';
import { earnedFeats, heroesWon } from '../storage';
import { back } from './app';
import { h } from './dom';

export const featCount = (): string => `${earnedFeats().length} of ${FEATS.length}`;

/** Every feat, earned or not. */
export function render(root: HTMLElement): void {
  const earned = earnedFeats();
  root.append(h('main', { class: 'screen feats' },
    h('h1', {}, 'Feats'),
    h('p', { class: 'sub' }, `${featCount()} earned · dailies and Free Runs both count`),
    h('ul', {}, ...FEATS.map(f => {
      const has = earned.includes(f.id);
      return h('li', { class: has ? 'panel feat earned' : 'panel feat', 'data-feat': f.id },
        h('span', { class: 'feat-mark', 'aria-hidden': 'true' }, has ? '🏆' : ''),
        h('div', {}, h('b', {}, f.name), h('span', {}, f.goal)),
        h('small', {}, has ? 'Earned' : f.id === 'full-party' ? `${heroesWon().size}/${HERO_ORDER.length}` : 'Not yet'));
    })),
    h('div', { class: 'spacer' }),
    h('div', { class: 'float-foot' }, h('button', { class: 'btn primary', onclick: back }, 'Back')),
  ));
}
