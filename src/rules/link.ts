// CONTRACT: challenge links live on in chats, so these forms must keep working forever:
//   #seed=7K3Q92XM&hero=mage&twists=darkness,current   and   #daily=2026-12-24
//   and, for Endless,   #seed=7K3Q92XM&hero=mage&mode=endless
import { addDay, isDate, LAUNCH_DATE } from './daily';
import type { GameState } from './game';
import { HEROES, HERO_ORDER, type HeroId } from './heroes';
import { parseSeedInput } from './seed';
import { TWIST_ORDER, type Twist } from './twists';

/** The part after the page's address. It never reaches a server, and the offline page opens with it too. */
export function challengeHash(s: GameState): string {
  if (s.mode === 'daily' && s.dateKey) return `#daily=${s.dateKey}`;
  if (s.mode === 'endless') return `#seed=${s.code}&hero=${s.hero}&mode=endless`;
  return `#seed=${s.code}&hero=${s.hero}${s.twists.length > 0 ? `&twists=${s.twists.join(',')}` : ''}`;
}

export type Challenge =
  | { name: 'pick'; mode: 'daily'; dateKey?: string }
  | { name: 'pick'; mode: 'free'; seed: string; hero: HeroId; twists: Twist[] }
  | { name: 'pick'; mode: 'endless'; seed: string; hero: HeroId }
  | { name: 'home'; message: string };

const BROKEN: Challenge = { name: 'home', message: "This link doesn't work. Ask your friend to send it again." };

/** The screen a link opens, or null when the address isn't a challenge. Anyone can edit a link, so every part is checked. */
export function readChallenge(hash: string, today: string): Challenge | null {
  const q = new URLSearchParams(hash.replace(/^#/, ''));
  const day = q.get('daily');
  if (day !== null) {
    if (!isDate(day) || day < LAUNCH_DATE || day > addDay(today)) return BROKEN;
    if (day > today) return { name: 'home', message: "That daily isn't open yet where you are. Try again tomorrow." };
    return day === today ? { name: 'pick', mode: 'daily' } : { name: 'pick', mode: 'daily', dateKey: day };
  }
  const typed = q.get('seed');
  if (typed === null) return null;
  const seed = parseSeedInput(typed);
  const hero = HERO_ORDER.find(id => id === (q.get('hero') ?? 'knight'));
  const named = (q.get('twists') ?? '').split(',').filter(Boolean);
  const mode = q.get('mode');
  if (!seed || !hero || (mode !== null && mode !== 'endless') || named.some(t => !TWIST_ORDER.includes(t as Twist))) return BROKEN;
  if (mode === 'endless') return { name: 'pick', mode, seed, hero };
  const twists = TWIST_ORDER.filter(t => named.includes(t) && (t !== 'current' || HEROES[hero].canFlee));
  return { name: 'pick', mode: 'free', seed, hero, twists };
}
