// Endless mode's numbers and read-only questions. The moves themselves are in game.ts.
import type { GameState } from './game';
import { HEROES } from './heroes';

/** Cleared rooms between shuffles, each with an upgrade. */
export const SHUFFLE_EVERY = 5;

/** "1 room", "37 rooms": Endless's score. */
export const roomsText = (n: number): string => `${n} room${n === 1 ? '' : 's'}`;

/** What leaving an Endless run says about its rooms; nothing before the first one. */
export const keptText = (n: number): string => n === 0 ? '' : ` The ${roomsText(n)} you cleared still count${n === 1 ? 's' : ''}.`;

export type Upgrade = 'health' | 'flee' | 'armor';
/** What the upgrades have added so far. */
export interface Upgrades { health: number; flee: number; armor: number }
export const noUpgrades = (): Upgrades => ({ health: 0, flee: 0, armor: 0 });

/** The one state with 3 resolved cards and no new room: an Endless run waiting for its upgrade. */
export const upgradeDue = (s: GameState): boolean => s.mode === 'endless' && s.status === 'playing' && s.resolvedInRoom === 3;
export const fleeLimit = (s: GameState): number => HEROES[s.hero].maxFleeStreak + s.upgrades.flee;
export const armorOf = (s: GameState): number => HEROES[s.hero].firstFightReduction + s.upgrades.armor;

/** The upgrades not yet at their maximum; a hero's own rule counts toward it. */
export function offered(s: GameState): Upgrade[] {
  const open = { health: s.upgrades.health < 10, flee: HEROES[s.hero].canFlee && fleeLimit(s) < 2, armor: armorOf(s) < 3 };
  return (['health', 'flee', 'armor'] as const).filter(u => open[u]);
}
