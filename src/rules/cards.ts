export type Suit = 'C' | 'S' | 'H' | 'D';
export type Kind = 'monster' | 'potion' | 'weapon';

export interface Card {
  id: string;
  suit: Suit;
  rank: number;
  kind: Kind;
  value: number;
}

// Clubs and spades 2-14 are monsters; hearts 2-10 potions; diamonds 2-10 weapons.
const SUITS: [Suit, Kind, number][] = [
  ['C', 'monster', 14],
  ['S', 'monster', 14],
  ['H', 'potion', 10],
  ['D', 'weapon', 10],
];

/** The 44-card deck in canonical order: suits C, S, H, D; ranks ascending. */
export function buildDeck(): Card[] {
  const deck: Card[] = [];
  for (const [suit, kind, top] of SUITS) {
    for (let rank = 2; rank <= top; rank++) {
      deck.push({ id: `${suit}${rank}`, suit, rank, kind, value: rank });
    }
  }
  return deck;
}
