import type { HeroId } from '../rules/heroes';
import { HEROES } from '../rules/heroes';
import { h } from './dom';

/** Coloured bits of text: hero names, health, and cards left (yellow at a full deck, red near the end). */
export const heroClass = (id: HeroId): string => `hero-${id}`;
export const heroName = (id: HeroId): HTMLElement => h('span', { class: heroClass(id) }, HEROES[id].name);
export const good = (text: string): HTMLElement => h('span', { class: 'good' }, text);
export const cardsLeft = (n: number, total = 44): HTMLElement =>
  h('span', { class: 'left', style: `--t:${Math.round((1 - n / total) * 100) / 100}` }, `${n} card${n === 1 ? '' : 's'} left`);
