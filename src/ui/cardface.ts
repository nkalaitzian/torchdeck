import type { Card } from '../rules/cards';
import { cardName, growthOf, shortName } from '../rules/names';
import { h } from './dom';

const GLYPH = { C: '♣', S: '♠', H: '♥', D: '♦' } as const;
const FACE: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
export const KIND_CLASS = { monster: 'mon', potion: 'pot', weapon: 'wep' } as const;

/** Value, suit glyph and name: the inside of a card, shared by the dungeon and end screens. */
export function cardFace(c: Card): HTMLElement[] {
  const face = growthOf(c) > 0 ? undefined : FACE[c.value]; // a grown monster is never a letter
  return [
    h('span', { class: 'v', 'aria-hidden': 'true' }, face ?? String(c.value)),
    h('span', { class: 'g', 'aria-hidden': 'true' }, GLYPH[c.suit]),
    h('span', { class: 'n', 'aria-hidden': 'true' }, face ? `${cardName(c)} · ${c.value}` : shortName(c)),
  ];
}
