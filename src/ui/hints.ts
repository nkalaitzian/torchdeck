import type { GameState } from '../rules/game';
import { canFlee } from '../rules/game';
import { HEROES } from '../rules/heroes';
import { FLEE_COST } from '../rules/twists';
import { hasPlayed, loadHints, saveHints } from '../storage';

type HintId = 'room' | 'flee' | 'weapon' | 'kill' | 'potion' | 'deck' | 'menu';
/** `target` is the part of the dungeon it is about; `opens` means that part is a button Show me can press. */
export interface Hint { id: HintId; text: string; target?: string; opens?: boolean }

/** Each is shown once, the first time it is useful. What just happened comes before general advice. */
const HINTS: { id: HintId; when: (s: GameState) => boolean; text: (s: GameState) => string; target?: string; opens?: boolean }[] = [
  {
    id: 'kill', target: '.wpn', when: s => !!s.weapon && s.weapon.lastKill !== null,
    text: s => `Now it only hits monsters ${HEROES[s.hero].weaponHitsEqual ? `of ${s.weapon!.lastKill} or below` : `below ${s.weapon!.lastKill}`}. Weaker with each kill!`,
  },
  { id: 'weapon', target: '.wpn', when: s => !!s.weapon, text: () => "Your weapon takes its value off a monster's hit." },
  {
    id: 'potion', target: '.room .pot', when: s => [...s.deck, ...s.room].filter(c => c.kind === 'potion').length < 9,
    text: s => HEROES[s.hero].secondPotionHalf ? 'The second potion in a room heals only half, a third nothing.' : 'Only the first potion in a room heals.',
  },
  {
    id: 'room', target: '.room', when: s => s.resolvedInRoom === 0 && !s.finalRoom,
    text: () => 'Play 3 of these 4 cards. The last one stays for the next room.',
  },
  {
    id: 'flee', target: '.flee', when: s => s.resolvedInRoom === 0 && canFlee(s).ok,
    text: s => `Don't like this room? Flee${s.twists.includes('current') ? ` as often as you like, for ${FLEE_COST} health each time`
      : HEROES[s.hero].maxFleeStreak > 1 ? ', up to two rooms in a row' : ', but not twice in a row'}.`,
  },
  {
    id: 'deck', target: '.deck-open', opens: true, when: s => s.cleared >= 3,
    text: () => 'Tap "cards left" to see the whole deck, and what you have already played.',
  },
  {
    id: 'menu', target: '.menu-btn', opens: true, when: s => s.cleared >= 6,
    text: () => 'Your run is saved: walk away and resume whenever you like. The menu has Settings too.',
  },
];

/** At launch, before anything is saved: only someone who has never played gets hints. */
export function startHints(): void {
  if (loadHints() === null) saveHints(hasPlayed() ? HINTS.map(t => t.id) : []);
}
export const skipHints = (): void => saveHints(HINTS.map(t => t.id));
export const resetHints = (): void => saveHints([]);

/** The hint to show now. None when the seen ones can't be saved, or they would never go away. */
export function hintFor(s: GameState): Hint | null {
  const seen = loadHints();
  if (!seen || s.status !== 'playing') return null;
  const t = HINTS.find(x => !seen.includes(x.id) && x.when(s));
  return t ? { id: t.id, text: t.text(s), target: t.target, opens: t.opens } : null;
}
export function markSeen(id: HintId | undefined): void {
  const seen = loadHints();
  if (id && seen && !seen.includes(id)) saveHints([...seen, id]);
}
