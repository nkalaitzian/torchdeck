import type { Card, Kind } from './cards';

// Index = value - 2. Clubs and spades share monster names. Goblin, Ogre, Mace and Sword match the mockups.
const NAMES: Record<Kind, string[]> = {
  monster: ['Rat', 'Bat', 'Slime', 'Kobold', 'Spider', 'Skeleton', 'Zombie', 'Goblin', 'Wraith', 'Orc', 'Troll', 'Ogre', 'Dragon'],
  potion: ['Herb', 'Tonic', 'Salve', 'Draught', 'Potion', 'Elixir', 'Remedy', 'Panacea', 'Phoenix Tear'],
  weapon: ['Dagger', 'Club', 'Spear', 'Sword', 'Axe', 'Mace', 'Warhammer', 'Halberd', 'Greatsword'],
};

const KIND_LABEL: Record<Kind, string> = { monster: 'Monster', potion: 'Potion', weapon: 'Weapon' };

export function cardName(c: Card): string {
  return NAMES[c.kind][c.value - 2];
}

/** e.g. "Monster, Goblin, 9" */
export function accessibleName(c: Card): string {
  return `${KIND_LABEL[c.kind]}, ${cardName(c)}, ${c.value}`;
}
