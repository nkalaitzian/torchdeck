import { dailyCode, dailyHero } from './daily';
import { flee, newGame, resolve, type GameState } from './game';
import { HEROES } from './heroes';
import { cardName } from './names';
import { decodeMoves, type Move } from './solver';

/** `states[i]` is the run before `moves[i]`; the last state is the win. */
export interface WinningRun { states: GameState[]; moves: Move[] }

/** A daily's saved line played through the real rules; null when there is none or it no longer wins. */
export function winningRun(dateKey: string, line: string | undefined): WinningRun | null {
  if (!line) return null;
  try {
    const moves = decodeMoves(line);
    let s = newGame({ mode: 'daily', code: dailyCode(dateKey), hero: dailyHero(dateKey), dateKey });
    const states = [s];
    for (const m of moves) states.push(s = 'flee' in m ? flee(s) : resolve(s, m.i, m.how));
    return s.status === 'won' ? { states, moves } : null;
  } catch {
    return null; // a later rules change made a move illegal
  }
}

/** What a move does, in words: "Fight the Goblin with the Axe: −3 health". */
export function moveText(before: GameState, move: Move, after: GameState): string {
  if ('flee' in move) return 'Flee: these cards go under the deck';
  const c = before.room[move.i];
  const name = cardName(c);
  const healed = after.stats.healed - before.stats.healed;
  if (c.kind === 'weapon') return `Take the ${name}`;
  if (c.kind === 'potion') return `Drink the ${name}: ${healed > 0 ? `+${healed} health` : 'no effect'}`;
  const damage = after.stats.damageTaken - before.stats.damageTaken;
  const drained = healed > 0 ? `, then +${healed}` : '';
  if (move.how === 'fireball') return `${HEROES[before.hero].charge === 'Rage' ? 'Use Rage on' : 'Throw a Fireball at'} the ${name}${drained}`;
  const how = move.how === 'weapon' ? `with the ${cardName(before.weapon!.card)}` : 'bare-handed';
  return `Fight the ${name} ${how}: ${damage > 0 ? `−${damage} health` : 'no damage'}${drained}`;
}
