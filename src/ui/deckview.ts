import { buildDeck, type Suit } from '../rules/cards';
import { SHUFFLE_EVERY } from '../rules/endless';
import type { GameState } from '../rules/game';
import { cardsLeft } from './accent';
import { cardFace, KIND_CLASS } from './cardface';
import { h } from './dom';
import { openSheet } from './sheet';

const SUITS: [Suit, string][] = [['C', 'Clubs, monsters'], ['S', 'Spades, monsters'], ['H', 'Hearts, potions'], ['D', 'Diamonds, weapons']];

/** The whole deck by suit and value, with the played cards greyed. Room cards get no mark of their own:
 * that would give away the face-down card in Darkness. */
export function openDeckView(opener: HTMLElement, s: GameState, printed = buildDeck()): void {
  const endless = s.mode === 'endless';
  const growth = Math.floor(s.rooms / SHUFFLE_EVERY);
  const deck = endless ? printed.map(c => c.kind === 'monster' ? { ...c, value: c.rank + growth } : c) : printed;
  const left = new Set([...s.deck, ...s.room].map(c => c.id));
  const suits = SUITS.flatMap(([suit, name]) => {
    const cards = deck.filter(c => c.suit === suit);
    const still = cards.filter(c => left.has(c.id));
    return [
      h('p', { class: 'sr-only' }, `${name}: ${still.length > 0 ? `${still.length} left: ${still.map(c => c.value).join(', ')}` : 'none left'}.`),
      h('div', { class: 'deck-suit', 'aria-hidden': 'true' }, ...cards.map(c =>
        h('span', { class: `deck-card ${KIND_CLASS[c.kind]}${left.has(c.id) ? '' : ' played'}`, 'data-card': c.id }, ...cardFace(c).slice(0, 2)))),
    ];
  });
  openSheet(opener, { name: 'Deck', title: cardsLeft(left.size, deck.length), className: 'deck-view', closeLabel: 'Close' },
    [h('p', { class: 'deck-note' }, endless ? 'Greyed cards come back at the next shuffle.' : 'Cards you have played are greyed out.'), ...suits]);
}
