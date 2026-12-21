import type { GameState } from './game';

export interface RunResult { won: boolean; health: number; cleared: number }

export function resultOf(s: GameState): RunResult {
  const won = s.status === 'won';
  return { won, health: s.status === 'dead' ? 0 : s.health, cleared: s.cleared };
}

/** True if a beats b: a win beats a death; wins rank by health, deaths by cards cleared. */
export function better(a: RunResult, b: RunResult): boolean {
  if (a.won !== b.won) return a.won;
  return a.won ? a.health > b.health : a.cleared > b.cleared;
}
