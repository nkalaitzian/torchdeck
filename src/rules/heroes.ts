// All hero numbers live here (spec: "Keep them in one constants file").
import type { HeroId } from './seed';

export { HERO_ORDER, type HeroId } from './seed';

export interface Hero {
  id: HeroId;
  name: string;
  /** Short tile text for the hero pick. */
  blurb: string;
  /** Pick-screen label, from the share of random decks the solver proves winnable (see the new-heroes design). */
  difficulty: 'Easy' | 'Medium' | 'Hard';
  startHealth: number;
  canFlee: boolean;
  fireballs: number;
  fireballMax: number;
  /** Charges at the start of an Endless run and after each of its shuffles. */
  endlessFireballs: number;
  /** What this hero's Fireballs are called. */
  charge: 'Fireball' | 'Rage';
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
  /** Health back after the first monster beaten in each room, up to max. */
  firstKillHeal: number;
}

const base = {
  startHealth: 20, canFlee: true, fireballs: 0, fireballMax: 0, endlessFireballs: 0, charge: 'Fireball' as const, weaponHitsEqual: false, secondPotionHalf: false,
  firstFightReduction: 0, fleeAfterOne: false, maxFleeStreak: 1, seesNext: false, firstKillHeal: 0,
};

export const HEROES: Record<HeroId, Hero> = {
  knight: {
    ...base, id: 'knight', difficulty: 'Easy', blurb: 'Weapon also hits an equal monster', name: 'Knight', weaponHitsEqual: true,
  },
  cleric: {
    ...base, id: 'cleric', difficulty: 'Hard', blurb: '2nd potion in a room heals half', name: 'Cleric', secondPotionHalf: true,
  },
  mage: {
    ...base, id: 'mage', difficulty: 'Medium', blurb: 'Fireball ×2: destroy a monster ≤ 7', name: 'Mage', fireballs: 2, fireballMax: 7, endlessFireballs: 2,
  },
  barbarian: {
    ...base, id: 'barbarian', difficulty: 'Easy', blurb: "26 health, can't flee; Rage: 1 free kill", name: 'Barbarian', startHealth: 26, canFlee: false,
    fireballs: 1, fireballMax: Infinity, endlessFireballs: 4, charge: 'Rage',
  },
  paladin: {
    ...base, id: 'paladin', difficulty: 'Medium', blurb: 'First fight each room −1', name: 'Paladin', firstFightReduction: 1,
  },
  rogue: {
    ...base, id: 'rogue', difficulty: 'Hard', blurb: 'Flee after a card, twice in a row', name: 'Rogue', fleeAfterOne: true, maxFleeStreak: 2,
  },
  ranger: {
    ...base, id: 'ranger', difficulty: 'Hard', blurb: 'Sees the next card', name: 'Ranger', seesNext: true,
  },
  warlock: {
    ...base, id: 'warlock', difficulty: 'Easy', blurb: '16 health; first kill each room heals 1', name: 'Warlock', startHealth: 16, firstKillHeal: 1,
  },
};
