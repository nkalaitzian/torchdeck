import type { Card } from './cards';
import { HEROES, type HeroId } from './heroes';
import { shuffleDeck } from './seed';

export type Mode = 'daily' | 'free';

export interface GameState {
  v: 1;
  mode: Mode;
  dateKey: string | null;
  code: string;
  hero: HeroId;
  health: number;
  maxHealth: number;
  deck: Card[];
  room: Card[];
  resolvedInRoom: number;
  potionUsedInRoom: number;
  fledLastRoom: boolean;
  finalRoom: boolean;
  weapon: { card: Card; lastKill: number | null } | null;
  fireballs: number;
  cleared: number;
  status: 'playing' | 'won' | 'dead';
}

/** Top the room up to 4 from the deck; when the deck runs dry this is the final room. */
function dealRoom(s: GameState): GameState {
  const take = Math.max(0, 4 - s.room.length);
  const room = [...s.room, ...s.deck.slice(0, take)];
  const deck = s.deck.slice(take);
  return { ...s, room, deck, finalRoom: deck.length === 0, resolvedInRoom: 0, potionUsedInRoom: 0 };
}

export function newGame(opts: { mode: Mode; code: string; hero: HeroId; dateKey?: string }): GameState {
  const hero = HEROES[opts.hero];
  return dealRoom({
    v: 1,
    mode: opts.mode,
    dateKey: opts.dateKey ?? null,
    code: opts.code,
    hero: opts.hero,
    health: hero.startHealth,
    maxHealth: hero.startHealth,
    deck: shuffleDeck(opts.code),
    room: [],
    resolvedInRoom: 0,
    potionUsedInRoom: 0,
    fledLastRoom: false,
    finalRoom: false,
    weapon: null,
    fireballs: hero.fireballs,
    cleared: 0,
    status: 'playing',
  });
}

export function canFlee(s: GameState): { ok: boolean; reason?: string } {
  if (!HEROES[s.hero].canFlee) return { ok: false, reason: 'Barbarians never flee' };
  if (s.finalRoom) return { ok: false, reason: 'Last room' };
  if (s.fledLastRoom) return { ok: false, reason: 'Already fled last room' };
  if (s.resolvedInRoom > 0) return { ok: false, reason: 'Room already started' };
  return { ok: true };
}

/** Room goes to the bottom of the deck in its order; a fresh room is dealt. */
export function flee(s: GameState): GameState {
  const check = canFlee(s);
  if (!check.ok) throw new Error(`Cannot flee: ${check.reason}`);
  return dealRoom({ ...s, deck: [...s.deck, ...s.room], room: [], fledLastRoom: true });
}
