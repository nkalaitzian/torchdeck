// Finds one winning line for a run. Used offline by `npm run dailies` and by tests; the app only reads saved lines (`decodeMoves`).
// The search runs on a compact copy of the rules for speed; every line it returns is meant to be checked
// with `replay`, which goes through the real engine, so a mismatch shows up as an error, not a bad daily.
import type { Card } from './cards';
import { canFlee, flee, resolve, type GameState, type How } from './game';
import { HEROES } from './heroes';

export type Move = { flee: true } | { i: number; how: How };

const HOW_CODE: Record<How, string> = { use: 'u', bare: 'b', weapon: 'w', fireball: 'f' };
const CODE_HOW: Record<string, How> = { u: 'use', b: 'bare', w: 'weapon', f: 'fireball' };

/** "F 0u 1w 3f": F flees; otherwise room index then u/b/w/f. */
export function encodeMoves(moves: Move[]): string {
  return moves.map(m => ('flee' in m ? 'F' : `${m.i}${HOW_CODE[m.how]}`)).join(' ');
}

export function decodeMoves(text: string): Move[] {
  if (text.trim() === '') return [];
  return text.trim().split(/\s+/).map(t => {
    if (t === 'F') return { flee: true } as const;
    if (!/^[0-3][ubwf]$/.test(t)) throw new Error(`Bad move "${t}"`);
    return { i: Number(t[0]), how: CODE_HOW[t[1]] };
  });
}

/** Plays a line through the real engine; throws on an illegal move. */
export function replay(start: GameState, moves: Move[]): GameState {
  let s = start;
  for (const m of moves) {
    if ('flee' in m) {
      if (!canFlee(s).ok) throw new Error('Illegal flee');
      s = flee(s);
    } else s = resolve(s, m.i, m.how);
  }
  return s;
}

interface Node {
  health: number;
  weapon: number; // 0 = none
  lastKill: number; // 99 = no kill yet
  fireballs: number;
  potionUsed: number;
  resolved: number;
  fleeStreak: number;
  fought: boolean;
  finalRoom: boolean;
  room: Card[];
  deck: Card[];
}

/** One winning line, or null when none was found within `budget` search steps (or none exists). */
export function solve(start: GameState, budget: number): Move[] | null {
  if (start.twists.length > 0) throw new Error("The solver doesn't know twists");
  if (start.mode === 'endless') throw new Error("The solver doesn't know Endless");
  if (start.status !== 'playing') return null;
  const hero = HEROES[start.hero];
  const left = { steps: budget }; // shared by both searches
  // Extra flee options explode the search. Any line that flees by the normal rules is legal for the Rogue
  // too, so look for one of those first, then search with the full rules.
  if (hero.fleeAfterOne || hero.maxFleeStreak > 1) {
    const plain = search(start, left, { fleeAfterOne: false, maxFleeStreak: 1 });
    if (plain) return plain;
  }
  return search(start, left, hero);
}

function search(start: GameState, left: { steps: number }, fleeRules: { fleeAfterOne: boolean; maxFleeStreak: number }): Move[] | null {
  const hero = HEROES[start.hero];
  const max = start.maxHealth;
  // Same state with this much health or less is already known to lose.
  const deadAt = new Map<string, number>();
  const path: Move[] = [];

  const key = (n: Node) => `${n.weapon}.${n.lastKill}.${n.fireballs}.${n.potionUsed}.${n.resolved}.${n.fleeStreak}.${+n.fought}|${n.room.map(c => c.id).join(',')}|${n.deck.map(c => c.id).join(',')}`;

  function deal(n: Node): Node {
    const take = Math.max(0, 4 - n.room.length);
    const deck = n.deck.slice(take);
    return { ...n, room: [...n.room, ...n.deck.slice(0, take)], deck, finalRoom: deck.length === 0, resolved: 0, potionUsed: 0, fought: false };
  }

  /** The state after a move, 'won', or null when the move kills you. */
  function after(n: Node, i: number, how: How): Node | 'won' | null {
    const c = n.room[i];
    let { health, weapon, lastKill, fireballs, potionUsed, fought } = n;
    if (c.kind === 'monster') {
      let damage = 0;
      if (how === 'fireball') fireballs -= 1;
      else if (how === 'weapon') { damage = Math.max(0, c.value - weapon); lastKill = c.value; }
      else damage = c.value;
      const first = !fought;
      if (first) damage = Math.max(0, damage - hero.firstFightReduction);
      fought = true;
      health -= damage;
      if (health <= 0) return null;
      if (first) health = Math.min(max, health + hero.firstKillHeal);
    } else if (c.kind === 'weapon') { weapon = c.value; lastKill = 99; }
    else {
      const heal = potionUsed === 0 ? c.value : potionUsed === 1 && hero.secondPotionHalf ? Math.floor(c.value / 2) : 0;
      health = Math.min(max, health + heal);
      potionUsed += 1;
    }
    const room = n.room.filter((_, k) => k !== i);
    const next: Node = { ...n, health, weapon, lastKill, fireballs, potionUsed, fought, room, resolved: n.resolved + 1 };
    const done = n.finalRoom ? room.length === 0 : next.resolved === 3;
    if (!done) return next;
    if (n.finalRoom) return 'won';
    return deal({ ...next, fleeStreak: 0 });
  }

  function moves(n: Node): [Move, Node | 'won'][] {
    const out: [Move, Node | 'won'][] = [];
    const add = (i: number, how: How) => { const r = after(n, i, how); if (r) out.push([{ i, how }, r]); };
    n.room.forEach((c, i) => {
      if (c.kind !== 'monster') return add(i, 'use');
      if (n.fireballs > 0 && c.value <= hero.fireballMax) add(i, 'fireball');
      if (n.weapon > 0 && (c.value < n.lastKill || (hero.weaponHitsEqual && c.value === n.lastKill))) add(i, 'weapon');
      add(i, 'bare');
    });
    if (hero.canFlee && !n.finalRoom && n.fleeStreak < fleeRules.maxFleeStreak && n.resolved <= (fleeRules.fleeAfterOne ? 1 : 0)) {
      out.push([{ flee: true }, deal({ ...n, deck: [...n.deck, ...n.room], room: [], fleeStreak: n.fleeStreak + 1 })]);
    }
    // Most health first; a win beats everything.
    const score = (r: Node | 'won') => (r === 'won' ? Infinity : r.health);
    return out.toSorted((a, b) => score(b[1]) - score(a[1]));
  }

  function dfs(n: Node): boolean | null {
    if (--left.steps < 0) return null;
    const k = key(n);
    if ((deadAt.get(k) ?? 0) >= n.health) return false;
    let unknown = false;
    for (const [m, r] of moves(n)) {
      path.push(m);
      if (r === 'won') return true;
      const found = dfs(r);
      if (found) return true;
      if (found === null) unknown = true;
      path.pop();
      if (unknown) break; // out of budget: stop exploring
    }
    if (unknown) return null;
    deadAt.set(k, Math.max(deadAt.get(k) ?? 0, n.health));
    return false;
  }

  const root: Node = {
    health: start.health, weapon: start.weapon?.card.value ?? 0, lastKill: start.weapon?.lastKill ?? 99,
    fireballs: start.fireballs, potionUsed: start.potionUsedInRoom, resolved: start.resolvedInRoom,
    fleeStreak: start.fleeStreak, fought: start.foughtInRoom, finalRoom: start.finalRoom, room: start.room, deck: start.deck,
  };
  return dfs(root) ? path : null;
}
