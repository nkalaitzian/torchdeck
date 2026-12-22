import { buildDeck, type Card } from './cards';
import { armorOf, fleeLimit, noUpgrades, offered, SHUFFLE_EVERY, upgradeDue, type Upgrade, type Upgrades } from './endless';
import { HEROES, type HeroId } from './heroes';
import { cardName } from './names';
import { endlessShuffle, shuffleDeck } from './seed';
import { FLEE_COST, TWIST_ORDER, type Twist } from './twists';

export type Mode = 'daily' | 'free' | 'endless';

/** Counted as you play; shown on the end screen. */
export interface RunStats {
  damageTaken: number;
  biggestHit: { card: Card; damage: number } | null;
  roomsPlayed: number;
  monstersBeaten: number;
  strengthBeaten: number;
  biggestBeaten: Card | null;
  weaponKills: number;
  acesSlain: number;
  damageBlocked: number;
  bestWeapon: { card: Card; kills: number } | null;
  healed: number;
  potionsWasted: number;
  fled: number;
  fireballsUsed: number;
}

export function emptyStats(): RunStats {
  return {
    damageTaken: 0, biggestHit: null, roomsPlayed: 0, monstersBeaten: 0, strengthBeaten: 0, biggestBeaten: null,
    weaponKills: 0, acesSlain: 0, damageBlocked: 0, bestWeapon: null, healed: 0, potionsWasted: 0, fled: 0, fireballsUsed: 0,
  };
}

export interface GameState {
  v: 1;
  mode: Mode;
  dateKey: string | null;
  /** A daily started on its own day: finishing it counts toward the streak. */
  onTime: boolean;
  code: string;
  hero: HeroId;
  /** In TWIST_ORDER; always empty for a daily. */
  twists: Twist[];
  health: number;
  maxHealth: number;
  deck: Card[];
  room: Card[];
  /** Where each room card sits in the 2×2 grid (0-3), in `room` order. Display only: no rule reads it. */
  slots: number[];
  resolvedInRoom: number;
  potionUsedInRoom: number;
  /** Rooms fled in a row; a completed room resets it. */
  fleeStreak: number;
  /** A monster has been fought in this room (the Paladin's shield is spent). */
  foughtInRoom: boolean;
  finalRoom: boolean;
  /** Endless only, else 0: rooms completed, not counting a fled or fatal one. */
  rooms: number;
  upgrades: Upgrades;
  weapon: { card: Card; lastKill: number | null; kills: number } | null;
  fireballs: number;
  cleared: number;
  status: 'playing' | 'won' | 'dead';
  stats: RunStats;
  killedBy: { card: Card; damage: number } | null;
  /** The run before this room's first card; null at any other moment. */
  undo: GameState | null;
}

/** Top the room up to 4 from the deck; when the deck runs dry this is the final room. */
function dealRoom(s: GameState): GameState {
  const take = Math.max(0, 4 - s.room.length);
  const room = [...s.room, ...s.deck.slice(0, take)];
  const deck = s.deck.slice(take);
  const free = [0, 1, 2, 3].filter(p => !s.slots.includes(p));
  const slots = [...s.slots, ...free].slice(0, room.length);
  return { ...s, room, slots, deck, finalRoom: s.mode !== 'endless' && deck.length === 0, resolvedInRoom: 0, potionUsedInRoom: 0, foughtInRoom: false, undo: null };
}

export function newGame(opts: { mode: Mode; code: string; hero: HeroId; dateKey?: string; onTime?: boolean; twists?: Twist[] }): GameState {
  const hero = HEROES[opts.hero];
  return dealRoom({
    v: 1,
    mode: opts.mode,
    dateKey: opts.dateKey ?? null,
    onTime: opts.onTime ?? false,
    code: opts.code,
    hero: opts.hero,
    twists: opts.mode === 'endless' ? [] : TWIST_ORDER.filter(t => opts.twists?.includes(t) && (t !== 'current' || hero.canFlee)),
    health: hero.startHealth,
    maxHealth: hero.startHealth,
    deck: shuffleDeck(opts.code),
    room: [],
    slots: [],
    resolvedInRoom: 0,
    potionUsedInRoom: 0,
    fleeStreak: 0,
    foughtInRoom: false,
    finalRoom: false,
    rooms: 0,
    upgrades: noUpgrades(),
    weapon: null,
    fireballs: opts.mode === 'endless' ? hero.endlessFireballs : hero.fireballs,
    cleared: 0,
    status: 'playing',
    stats: emptyStats(),
    killedBy: null,
    undo: null,
  });
}

/** Darkness: the room's last dealt card is face down until another card is played. A lone card never is. */
export function isDark(s: GameState, i: number): boolean {
  return s.twists.includes('darkness') && s.resolvedInRoom === 0 && s.room.length > 1 && i === s.room.length - 1;
}

export function canFlee(s: GameState): { ok: boolean; reason?: string } {
  const hero = HEROES[s.hero];
  if (upgradeDue(s)) return { ok: false, reason: 'Choose an upgrade first' };
  if (!hero.canFlee) return { ok: false, reason: 'Barbarians never flee' };
  if (s.finalRoom) return { ok: false, reason: 'Last room' };
  const current = s.twists.includes('current');
  if (!current && s.fleeStreak >= fleeLimit(s)) return { ok: false, reason: fleeLimit(s) > 1 ? 'You fled twice! Clear this room to flee again' : 'You fled! Clear this room to flee again' };
  if (s.resolvedInRoom > (hero.fleeAfterOne ? 1 : 0)) return { ok: false, reason: 'Room already started' };
  if (current && s.health <= FLEE_COST) return { ok: false, reason: `Fleeing costs ${FLEE_COST} health` };
  return { ok: true };
}

/** The room's unplayed cards go to the bottom of the deck in order; a fresh room is dealt. */
export function flee(s: GameState): GameState {
  const check = canFlee(s);
  if (!check.ok) throw new Error(`Cannot flee: ${check.reason}`);
  const cost = s.twists.includes('current') ? FLEE_COST : 0;
  const stats = { ...s.stats, fled: s.stats.fled + 1, damageTaken: s.stats.damageTaken + cost };
  return dealRoom({ ...s, health: s.health - cost, deck: [...s.deck, ...s.room], room: [], slots: [], fleeStreak: s.fleeStreak + 1, stats });
}

export type How = 'use' | 'bare' | 'weapon' | 'fireball';

/** What a monster at room[i] can be fought with. */
export function options(s: GameState, i: number): { bare: boolean; weapon: boolean; weaponReason?: string; fireball: boolean } {
  const card = s.room[i];
  if (!card || card.kind !== 'monster' || isDark(s, i) || upgradeDue(s)) return { bare: false, weapon: false, fireball: false };
  const hero = HEROES[s.hero];
  const fireball = s.fireballs > 0 && card.value <= hero.fireballMax;
  if (!s.weapon) return { bare: true, weapon: false, weaponReason: 'No weapon', fireball };
  const last = s.weapon.lastKill;
  if (last === null || card.value < last || (hero.weaponHitsEqual && card.value === last)) {
    return { bare: true, weapon: true, fireball };
  }
  const name = cardName(s.weapon.card);
  const weaponReason = hero.weaponHitsEqual ? `${name} only hits ${last} or below` : `${name} only hits below ${last}`;
  return { bare: true, weapon: false, weaponReason, fireball };
}

/** Resolve room[i]. Throws on an illegal move or a finished game. */
export function resolve(s: GameState, i: number, how: How): GameState {
  if (s.status !== 'playing') throw new Error('Game is over');
  if (upgradeDue(s)) throw new Error('Choose an upgrade first');
  const card = s.room[i];
  if (!card) throw new Error(`No card at ${i}`);
  if (isDark(s, i)) throw new Error(`Card ${i} is face down`);

  let { health, weapon, fireballs, potionUsedInRoom, foughtInRoom } = s;
  const hero = HEROES[s.hero];
  const stats = { ...s.stats };
  if (s.resolvedInRoom === 0) stats.roomsPlayed += 1;
  if (card.kind === 'monster') {
    const opt = options(s, i);
    let damage = 0;
    if (how === 'bare') damage = card.value;
    else if (how === 'weapon' && opt.weapon) {
      damage = Math.max(0, card.value - weapon!.card.value);
      weapon = { card: weapon!.card, lastKill: card.value, kills: weapon!.kills };
    } else if (how === 'fireball' && opt.fireball) {
      fireballs -= 1;
      stats.fireballsUsed += 1;
    } else throw new Error(`Cannot use ${how} on ${card.id}`);
    const first = !foughtInRoom;
    if (first) damage = Math.max(0, damage - armorOf(s));
    foughtInRoom = true;
    health -= damage;
    stats.damageTaken += damage;
    if (damage > 0 && (!stats.biggestHit || damage > stats.biggestHit.damage)) stats.biggestHit = { card, damage };
    if (health > 0) {
      const drained = first ? Math.min(s.maxHealth, health + hero.firstKillHeal) - health : 0;
      health += drained;
      stats.healed += drained;
      stats.monstersBeaten += 1;
      stats.strengthBeaten += card.value;
      if (!stats.biggestBeaten || card.value > stats.biggestBeaten.value) stats.biggestBeaten = card;
      if (how === 'weapon') {
        weapon = { ...weapon!, kills: weapon!.kills + 1 };
        stats.weaponKills += 1;
        if (card.rank === 14) stats.acesSlain += 1;
        stats.damageBlocked += Math.min(card.value, weapon.card.value);
        if (!stats.bestWeapon || weapon.kills > stats.bestWeapon.kills) stats.bestWeapon = { card: weapon.card, kills: weapon.kills };
      }
    }
  } else {
    if (how !== 'use') throw new Error(`Cannot use ${how} on ${card.id}`);
    if (card.kind === 'weapon') weapon = { card, lastKill: null, kills: 0 };
    else {
      const heal = potionUsedInRoom === 0 ? card.value
        : potionUsedInRoom === 1 && HEROES[s.hero].secondPotionHalf ? Math.floor(card.value / 2) : 0;
      const before = health;
      health = Math.min(s.maxHealth, health + heal);
      stats.healed += health - before;
      if (health === before) stats.potionsWasted += 1;
      potionUsedInRoom += 1;
    }
  }

  const next: GameState = {
    ...s, health, weapon, fireballs, potionUsedInRoom, foughtInRoom, stats,
    room: s.room.filter((_, k) => k !== i),
    slots: s.slots.filter((_, k) => k !== i),
    cleared: s.cleared + 1,
    resolvedInRoom: s.resolvedInRoom + 1,
    // No undo in Darkness: it would be a free look at the dark card.
    undo: s.resolvedInRoom === 0 && !s.twists.includes('darkness') ? s : null,
  };
  if (health <= 0) return { ...next, status: 'dead', undo: null, killedBy: { card, damage: s.health - health } };
  const roomDone = s.finalRoom ? next.room.length === 0 : next.resolvedInRoom === 3;
  if (!roomDone) return next;
  const cleared = { ...next, fleeStreak: 0 };
  if (s.finalRoom) return { ...cleared, status: 'won', undo: null };
  if (s.mode !== 'endless') return dealRoom(cleared);
  const rooms = s.rooms + 1;
  // Every few rooms the next one is dealt only after the upgrade, by chooseUpgrade.
  return rooms % SHUFFLE_EVERY === 0 ? { ...cleared, rooms, undo: null } : dealRoom({ ...cleared, rooms });
}

/** Takes the waiting upgrade (null only when none is left), then grows every monster by 1, shuffles all the cards
 * but the leftover and the weapon into a new deck, refills the hero's charges and deals the next room. */
export function chooseUpgrade(s: GameState, pick: Upgrade | null): GameState {
  if (!upgradeDue(s)) throw new Error('No upgrade is waiting');
  const open = offered(s);
  if (pick === null ? open.length > 0 : !open.includes(pick)) throw new Error(`Cannot pick ${pick}`);
  const upgrades = { ...s.upgrades };
  let { health, maxHealth } = s;
  if (pick === 'health') {
    upgrades.health += 2;
    maxHealth += 2;
    health = Math.min(maxHealth, health + 2);
  } else if (pick) upgrades[pick] += 1;
  const shuffle = s.rooms / SHUFFLE_EVERY;
  const grow = (c: Card): Card => c.kind === 'monster' ? { ...c, value: c.rank + shuffle } : c;
  const held = [...s.room, s.weapon?.card].map(c => c?.id);
  const deck = endlessShuffle(s.code, shuffle, buildDeck().filter(c => !held.includes(c.id))).map(grow);
  return dealRoom({ ...s, upgrades, health, maxHealth, deck, room: s.room.map(grow), fireballs: HEROES[s.hero].endlessFireballs });
}
