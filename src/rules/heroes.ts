// All hero numbers live here (spec: "Keep them in one constants file").
import type { HeroId } from './seed';

export { HERO_ORDER, type HeroId } from './seed';

export interface Hero {
  id: HeroId;
  name: string;
  ability: string;
  /** Short tile text for the hero pick. */
  blurb: string;
  startHealth: number;
  canFlee: boolean;
  fireballs: number;
  fireballMax: number;
  weaponHitsEqual: boolean;
  secondPotionHalf: boolean;
}

const base = { startHealth: 20, canFlee: true, fireballs: 0, fireballMax: 0, weaponHitsEqual: false, secondPotionHalf: false };

export const HEROES: Record<HeroId, Hero> = {
  knight: {
    ...base, id: 'knight', blurb: 'Weapon also hits an equal monster', name: 'Knight', weaponHitsEqual: true,
    ability: 'Steadfast: a weapon may also hit a monster equal to its last kill',
  },
  cleric: {
    ...base, id: 'cleric', blurb: '2nd potion in a room heals half', name: 'Cleric', secondPotionHalf: true,
    ability: 'Blessing: the second potion in a room heals half its value, rounded down. A third does nothing',
  },
  mage: {
    ...base, id: 'mage', blurb: 'Fireball ×2: destroy a monster ≤ 7', name: 'Mage', fireballs: 2, fireballMax: 7,
    ability: 'Fireball, 2 per run: destroy one monster of value 7 or lower, no damage. Counts as resolving that card; does not touch the weapon',
  },
  barbarian: {
    ...base, id: 'barbarian', blurb: '26 health, can never flee', name: 'Barbarian', startHealth: 26, canFlee: false,
    ability: 'Unbowed: can never flee',
  },
};
