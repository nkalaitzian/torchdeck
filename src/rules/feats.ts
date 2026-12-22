import type { GameState } from './game';
import { HEROES } from './heroes';

export type FeatId = 'first-light' | 'full-party' | 'never-look-back' | 'giant-slayer' | 'untouched' | 'no-drop-wasted' | 'into-the-dark' | 'against-the-current' | 'bottomless';

/** `earnedBy` reads a finished run, won or lost. Missing: it takes several runs, and storage.ts counts them. */
export interface Feat { id: FeatId; name: string; goal: string; earnedBy?: (s: GameState) => boolean }

const won = (s: GameState) => s.status === 'won';

/** Ids are saved: never change or reuse one. Names and goals can change. */
export const FEATS: Feat[] = [
  { id: 'first-light', name: 'First light', goal: 'Win a run', earnedBy: won },
  { id: 'full-party', name: 'Full party', goal: 'Win with all eight heroes' },
  { id: 'never-look-back', name: 'Never look back', goal: 'Win without fleeing, with a hero who can', earnedBy: s => won(s) && HEROES[s.hero].canFlee && s.stats.fled === 0 },
  { id: 'giant-slayer', name: 'Giant slayer', goal: 'Beat an Ace with a weapon, then finish the run', earnedBy: s => s.stats.acesSlain > 0 },
  { id: 'untouched', name: 'Untouched', goal: 'Win with full health', earnedBy: s => won(s) && s.health === s.maxHealth },
  { id: 'no-drop-wasted', name: 'Not a drop wasted', goal: 'Win with every potion healing you', earnedBy: s => won(s) && s.stats.potionsWasted === 0 },
  { id: 'into-the-dark', name: 'Into the dark', goal: 'Win in Darkness', earnedBy: s => won(s) && s.twists.includes('darkness') },
  { id: 'against-the-current', name: 'Against the current', goal: 'Win in The current after fleeing at least once', earnedBy: s => won(s) && s.twists.includes('current') && s.stats.fled > 0 },
  { id: 'bottomless', name: 'Bottomless', goal: 'Clear 30 rooms in one Endless run', earnedBy: s => s.mode === 'endless' && s.rooms >= 30 },
];
