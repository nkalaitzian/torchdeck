import type { GameState } from './game';

export interface RunResult { won: boolean; health: number; cleared: number }

export function resultOf(s: GameState): RunResult {
  // Endless only ever ends one way, so its rooms (as 3 cards each) are all there is to compare.
  if (s.mode === 'endless') return { won: false, health: 0, cleared: s.rooms * 3 };
  const won = s.status === 'won';
  return { won, health: s.status === 'dead' ? 0 : s.health, cleared: s.cleared };
}

/** True if a beats b: a win beats a death; wins rank by health, deaths by cards cleared. */
export function better(a: RunResult, b: RunResult): boolean {
  if (a.won !== b.won) return a.won;
  return a.won ? a.health > b.health : a.cleared > b.cleared;
}
