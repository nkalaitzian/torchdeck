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
  /** Damage taken off the first monster fought in each room. */
  firstFightReduction: number;
  /** May flee with one card of the room already played. */
  fleeAfterOne: boolean;
  /** How many rooms in a row may be fled. */
  maxFleeStreak: number;
  /** The dungeon shows the deck's next card. */
  seesNext: boolean;
  /** Health back after each monster beaten, up to max. */
  healPerKill: number;
}

const base = {
  startHealth: 20, canFlee: true, fireballs: 0, fireballMax: 0, weaponHitsEqual: false, secondPotionHalf: false,
  firstFightReduction: 0, fleeAfterOne: false, maxFleeStreak: 1, seesNext: false, healPerKill: 0,
};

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
  paladin: {
    ...base, id: 'paladin', blurb: 'First fight each room −2', name: 'Paladin', firstFightReduction: 2,
    ability: 'Aegis: the first monster fought in each room deals 2 less damage, whatever it is fought with',
  },
  rogue: {
    ...base, id: 'rogue', blurb: 'Flee after a card, twice in a row', name: 'Rogue', fleeAfterOne: true, maxFleeStreak: 2,
    ability: 'Slippery: may flee after playing one card of a room, and may flee two rooms in a row (not three)',
  },
  ranger: {
    ...base, id: 'ranger', blurb: 'Sees the next card', name: 'Ranger', seesNext: true,
    ability: 'Scout: always sees the next card of the deck',
  },
  warlock: {
    ...base, id: 'warlock', blurb: '16 health; each kill heals 1', name: 'Warlock', startHealth: 16, healPerKill: 1,
    ability: 'Drain: starts with 16 health; every monster beaten heals 1, up to 16',
  },
};
