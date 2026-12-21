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

export type How = 'use' | 'bare' | 'weapon' | 'fireball';

/** What a monster at room[i] can be fought with. */
export function options(s: GameState, i: number): { bare: boolean; weapon: boolean; weaponReason?: string; fireball: boolean } {
  const card = s.room[i];
  if (!card || card.kind !== 'monster') return { bare: false, weapon: false, fireball: false };
  const hero = HEROES[s.hero];
  const fireball = s.fireballs > 0 && card.value <= hero.fireballMax;
  if (!s.weapon) return { bare: true, weapon: false, weaponReason: 'No weapon', fireball };
  const last = s.weapon.lastKill;
  if (last === null || card.value < last || (hero.weaponHitsEqual && card.value === last)) {
    return { bare: true, weapon: true, fireball };
  }
  // shortcut: generic "Weapon" until Task 5's cardName supplies the weapon's name
  const weaponReason = hero.weaponHitsEqual ? `Weapon only hits ${last} or below` : `Weapon only hits below ${last}`;
  return { bare: true, weapon: false, weaponReason, fireball };
}

/** Resolve room[i]. Throws on an illegal move or a finished game. */
export function resolve(s: GameState, i: number, how: How): GameState {
  if (s.status !== 'playing') throw new Error('Game is over');
  const card = s.room[i];
  if (!card) throw new Error(`No card at ${i}`);

  let { health, weapon, fireballs, potionUsedInRoom } = s;
  if (card.kind === 'monster') {
    const opt = options(s, i);
    if (how === 'bare') health -= card.value;
    else if (how === 'weapon' && opt.weapon) {
      health -= Math.max(0, card.value - weapon!.card.value);
      weapon = { card: weapon!.card, lastKill: card.value };
    } else if (how === 'fireball' && opt.fireball) fireballs -= 1;
    else throw new Error(`Cannot use ${how} on ${card.id}`);
  } else {
    if (how !== 'use') throw new Error(`Cannot use ${how} on ${card.id}`);
    if (card.kind === 'weapon') weapon = { card, lastKill: null };
    else {
      const heal = potionUsedInRoom === 0 ? card.value
        : potionUsedInRoom === 1 && HEROES[s.hero].secondPotionHalf ? Math.floor(card.value / 2) : 0;
      health = Math.min(s.maxHealth, health + heal);
      potionUsedInRoom += 1;
    }
  }

  const next: GameState = {
    ...s, health, weapon, fireballs, potionUsedInRoom,
    room: s.room.filter((_, k) => k !== i),
    cleared: s.cleared + 1,
    resolvedInRoom: s.resolvedInRoom + 1,
  };
  if (health <= 0) return { ...next, status: 'dead' };
  const roomDone = s.finalRoom ? next.room.length === 0 : next.resolvedInRoom === 3;
  if (!roomDone) return next;
  const cleared = { ...next, fledLastRoom: false };
  return s.finalRoom ? { ...cleared, status: 'won' } : dealRoom(cleared);
}
