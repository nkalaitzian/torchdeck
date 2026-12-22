// The only file that touches localStorage. Every call degrades to "nothing saved" if storage throws.
import { dailyHero, isDate, LAUNCH_DATE, streak } from './rules/daily';
import { noUpgrades } from './rules/endless';
import { FEATS, type FeatId } from './rules/feats';
import { emptyStats, type GameState } from './rules/game';
import { HEROES, HERO_ORDER, type HeroId } from './rules/heroes';
import { better, resultOf, type RunResult } from './rules/score';
import { TWIST_ORDER, type Twist } from './rules/twists';

export type ThemeId = 'parchment' | 'torchlit' | 'flat';
const THEMES: ThemeId[] = ['parchment', 'torchlit', 'flat'];
const P = 'torchdeck:';

function get(key: string): string | null {
  try { return localStorage.getItem(P + key); } catch { return null; }
}
function set(key: string, value: string): void {
  try { localStorage.setItem(P + key, value); } catch { /* private mode or quota: not saved */ }
}
function remove(key: string): void {
  try { localStorage.removeItem(P + key); } catch { /* nothing to do */ }
}
function getJson(key: string): unknown {
  const raw = get(key);
  if (raw === null) return null;
  try { return JSON.parse(raw); } catch { return undefined; } // undefined = unparseable
}

export function loadTheme(): ThemeId {
  const t = get('theme');
  return isTheme(t) ? t : 'torchlit';
}
const isTheme = (t: unknown): t is ThemeId => THEMES.includes(t as ThemeId);
export function saveTheme(t: ThemeId): void { set('theme', t); }

/** The newest release the player has seen on the What's new page. */
export const seenVersion = (): string | null => get('seen');
export function saveSeen(version: string): void { set('seen', version); }
/** Nothing saved yet, or nothing can be. */
export function isNewPlayer(): boolean {
  try { return !Object.keys(localStorage).some(k => k.startsWith(P)); } catch { return true; }
}

/** Home offers the tutorial until it has been finished or dismissed. */
export const offerTutorial = (): boolean => get('tutorial') === null;
export function hideTutorial(): void { set('tutorial', 'done'); }

/** Single-key shortcuts: on unless switched off, as they can get in the way of voice control. */
export const loadKeys = (): boolean => get('keys') !== 'off';
export function saveKeys(on: boolean): void { set('keys', on ? 'on' : 'off'); }

export type TrackId = 'torch' | 'lute' | 'deep';
export type MusicChoice = 'match' | TrackId | 'off';
/** Volumes run from 0 to 100. */
export interface Sound { music: MusicChoice; musicVolume: number; effectsVolume: number }
const MUSIC: unknown[] = ['match', 'torch', 'lute', 'deep', 'off'] satisfies MusicChoice[];

export const loadSound = (): Sound => soundFrom(getJson('sound'));
/** Each bad or missing value falls back on its own. */
function soundFrom(x: unknown): Sound {
  const s = (x ?? {}) as Partial<Sound>;
  const volume = (v: unknown, fallback: number) => typeof v === 'number' && v >= 0 && v <= 100 ? v : fallback;
  return {
    music: MUSIC.includes(s.music) ? s.music! : 'match',
    musicVolume: volume(s.musicVolume, 40),
    effectsVolume: volume(s.effectsVolume, 70),
  };
}
export function saveSound(s: Sound): void { set('sound', JSON.stringify(s)); }

/** Endless has its own saved run, so it can wait while a daily or a Free Run is played. */
export type Slot = 'run' | 'endless';
export const SLOTS: Slot[] = ['run', 'endless'];
export const slotOf = (s: Pick<GameState, 'mode'>): Slot => s.mode === 'endless' ? 'endless' : 'run';
const RUN_KEY: Record<Slot, string> = { run: 'run', endless: 'run:endless' };

export function saveRun(s: GameState): void { set(RUN_KEY[slotOf(s)], JSON.stringify(s)); }
export function clearRun(slot: Slot): void { remove(RUN_KEY[slot]); }

function isRun(x: unknown): x is GameState {
  const s = x as Partial<GameState> | null | undefined;
  return typeof s === 'object' && s !== null && s.v === 1 &&
    typeof s.code === 'string' && typeof s.hero === 'string' && Object.prototype.hasOwnProperty.call(HEROES, s.hero) &&
    Array.isArray(s.room) && Array.isArray(s.deck) && typeof s.status === 'string';
}

/** Moves an Endless run saved before it had its own key. With one already there, its rooms still count. */
function moveEndlessRun(): void {
  const s = getJson(RUN_KEY.run);
  if (!isRun(s) || s.mode !== 'endless') return;
  if (get(RUN_KEY.endless) === null) {
    set(RUN_KEY.endless, get(RUN_KEY.run)!);
    if (get(RUN_KEY.endless) === null) return; // not saved: keep the only copy
  } else offerEndless(s);
  clearRun('run');
}

/** The saved run, or null; anything unusable (bad JSON, old version, missing fields) is deleted. */
export function loadRun(slot: Slot): GameState | null {
  moveEndlessRun();
  if (get(RUN_KEY[slot]) === null) return null;
  const s = getJson(RUN_KEY[slot]);
  if (!isRun(s)) { clearRun(slot); return null; }
  // Runs saved before the new heroes have one flee flag, which became a streak.
  const { fledLastRoom, ...run } = s as GameState & { fledLastRoom?: boolean };
  // Runs saved before twists have none.
  const twists = TWIST_ORDER.filter(t => Array.isArray(s.twists) && s.twists.includes(t));
  // Dailies saved before the streak don't say when they were started: count them.
  const onTime = s.onTime ?? s.mode === 'daily';
  // Runs saved before stats existed: fill the new fields with defaults.
  return {
    ...run,
    twists,
    onTime,
    // Runs saved before Endless count no rooms and have no upgrades.
    rooms: s.rooms ?? 0,
    upgrades: s.upgrades ?? noUpgrades(),
    stats: { ...emptyStats(), ...s.stats },
    killedBy: s.killedBy ?? null,
    fleeStreak: s.fleeStreak ?? (fledLastRoom ? 1 : 0),
    foughtInRoom: s.foughtInRoom ?? false,
    // Runs saved before cards kept their place in the grid.
    slots: s.slots ?? s.room!.map((_, i) => i),
    weapon: s.weapon ? { ...s.weapon, kills: s.weapon.kills ?? 0 } : null,
    undo: isRun(s.undo) ? { ...s.undo, twists, onTime, rooms: s.undo.rooms ?? 0, upgrades: s.undo.upgrades ?? noUpgrades(), stats: { ...emptyStats(), ...s.undo.stats } } : null,
  };
}

function loadBest(key: string): RunResult | null {
  const r = getJson('best:' + key) as RunResult | null | undefined;
  return r && typeof r === 'object' && typeof r.won === 'boolean' && typeof r.health === 'number' && typeof r.cleared === 'number'
    ? r : null;
}
function offerBest(key: string, r: RunResult): void {
  const old = loadBest(key);
  if (!old || better(r, old)) set('best:' + key, JSON.stringify(r));
}

/** Dates with a saved daily result. */
function dailyDates(): string[] {
  const start = P + 'best:daily:';
  try {
    return Object.keys(localStorage).filter(k => k.startsWith(start)).map(k => k.slice(start.length)).filter(d => bestDaily(d));
  } catch { return []; }
}

/** Dates whose daily was finished in a run started that day. Bests from before this list existed all count, once. */
function onTimeDates(): string[] {
  const saved = getJson('ontime');
  if (Array.isArray(saved)) return saved.filter(d => typeof d === 'string');
  const dates = dailyDates();
  set('ontime', JSON.stringify(dates));
  return dates;
}

/** Twisted runs have their own bests; a run without twists keeps the plain key. */
const twistKey = (twists: Twist[]) => twists.length > 0 ? `:${twists.join('+')}` : '';

/** Store a finished run's result wherever it beats the best, and its feats. Free runs never touch a daily's best.
 * Returns the feats that are new. */
export function recordResult(s: GameState): FeatId[] {
  if (s.status === 'playing') return [];
  const before = earnedFeats();
  const r = resultOf(s);
  if (s.mode === 'daily' && s.dateKey) {
    const dates = onTimeDates(); // before saving the best, or a first late play would count as on time
    if (s.onTime && !dates.includes(s.dateKey)) set('ontime', JSON.stringify([...dates, s.dateKey]));
    offerBest(`daily:${s.dateKey}`, r);
  } else if (s.mode === 'endless') {
    offerBest(`endless:${s.hero}`, r);
  } else if (s.mode === 'free') {
    offerBest(`free:${s.code}:${s.hero}${twistKey(s.twists)}`, r);
    offerBest(`hero:${s.hero}${twistKey(s.twists)}`, r);
  }
  const earned = new Set([...earnedFeats(), ...FEATS.filter(f => f.earnedBy?.(s)).map(f => f.id)]);
  set('feats', JSON.stringify([...earned]));
  return FEATS.map(f => f.id).filter(id => earned.has(id) && !before.includes(id));
}

/** Keeps the rooms of an Endless run that is being left (restarted, abandoned or replaced). No feats: those need it to end.
 * Also the saved run's: in a second tab it may be another run than `s`, and it is about to be overwritten. */
export function keepEndlessScore(s: GameState | null): void {
  for (const run of [s, loadRun('endless')]) if (run) offerEndless(run);
}
function offerEndless(run: GameState): void {
  if (run.mode === 'endless' && run.status === 'playing' && run.rooms > 0) offerBest(`endless:${run.hero}`, resultOf(run));
}

export const bestEndless = (hero: HeroId) => loadBest(`endless:${hero}`);
export const bestDaily = (dateKey: string) => loadBest(`daily:${dateKey}`);
export const dailyStreak = (today: string): number => streak(onTimeDates(), today);
/** Dailies finished and won, late ones included; a day counts once, by its best. */
export function dailyRecord(): { won: number; played: number } {
  const dates = dailyDates();
  return { won: dates.filter(d => bestDaily(d)!.won).length, played: dates.length };
}
export const bestFree = (code: string, hero: HeroId, twists: Twist[] = []) => loadBest(`free:${code}:${hero}${twistKey(twists)}`);
export const bestHero = (hero: HeroId, twists: Twist[] = []) => loadBest(`hero:${hero}${twistKey(twists)}`);

const featsFrom = (x: unknown): FeatId[] => FEATS.map(f => f.id).filter(id => Array.isArray(x) && x.includes(id));
const TWIST_SETS: Twist[][] = [[], ['darkness'], ['current'], ['darkness', 'current']];

/** The heroes with a win, in a daily or a Free Run. A best never turns from a win into a loss, so none is ever lost. */
export function heroesWon(): Set<HeroId> {
  return new Set([
    ...HERO_ORDER.filter(hero => TWIST_SETS.some(twists => bestHero(hero, twists)?.won)),
    ...dailyDates().filter(d => bestDaily(d)!.won).map(d => dailyHero(d)),
  ]);
}

/** Feats earned: the saved ones, and what the bests prove, also those from before feats existed. */
export function earnedFeats(): FeatId[] {
  const earned = new Set(featsFrom(getJson('feats')));
  const heroes = heroesWon().size;
  if (heroes > 0) earned.add('first-light');
  if (heroes === HERO_ORDER.length) earned.add('full-party');
  if (HERO_ORDER.some(hero => TWIST_SETS.some(twists => twists.includes('darkness') && bestHero(hero, twists)?.won))) earned.add('into-the-dark');
  return FEATS.map(f => f.id).filter(id => earned.has(id));
}

// Export and import: bests, days on time, feats, theme, sound and the keyboard switch. The run in progress stays out.
const APP = 'torchdeck';
const VERSION = 1;
const MAX_HEALTH = Math.max(...HERO_ORDER.map(id => HEROES[id].startHealth));
const HERO_KEY = `(?:${HERO_ORDER.join('|')})(?::darkness|:current|:darkness\\+current)?`; // as twistKey writes them
const ENDLESS_KEY = new RegExp(`^endless:(?:${HERO_ORDER.join('|')})$`);
const FREE_KEY = new RegExp(`^(?:hero|free:[0-9A-HJKMNP-TV-Z]{8}):${HERO_KEY}$`);

export interface Progress {
  theme: ThemeId | null;
  sound: Sound | null;
  keys: boolean | null;
  bests: [string, RunResult][];
  onTime: string[];
  feats: FeatId[];
  /** How many daily, Free Run and Endless results it holds, and how many bad entries were left out. */
  daily: number;
  free: number;
  endless: number;
  skipped: number;
}

export function exportProgress(): string {
  const start = P + 'best:';
  let keys: string[] = [];
  try { keys = Object.keys(localStorage).filter(k => k.startsWith(start)).map(k => k.slice(start.length)); } catch { /* nothing saved */ }
  const bests = Object.fromEntries(keys.toSorted().flatMap(k => { const r = loadBest(k); return r ? [[k, r]] : []; }));
  return JSON.stringify({ app: APP, version: VERSION, theme: loadTheme(), sound: loadSound(), keys: loadKeys(), bests, onTime: onTimeDates(), feats: earnedFeats() }, null, 2);
}

function isDailyKey(key: string, today: string): boolean {
  const date = key.slice('daily:'.length);
  return key.startsWith('daily:') && isDate(date) && date >= LAUNCH_DATE && date <= today;
}

/** A result the game could have saved, without any extra fields; null for anything else. */
function resultFrom(x: unknown, endless: boolean): RunResult | null {
  const { won, health, cleared } = (x ?? {}) as Partial<RunResult>;
  const within = (n: unknown, min: number, max: number) => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;
  // Endless has only losses, in whole rooms of 3 cards, with no end in sight.
  const ok = endless ? won === false && health === 0 && within(cleared, 0, 300_000) && cleared! % 3 === 0
    : won === true ? within(health, 1, MAX_HEALTH) && cleared === 44 : won === false && health === 0 && within(cleared, 0, 44);
  return ok ? { won: won!, health: health!, cleared: cleared! } : null;
}

/** Checks an exported file, which anyone may have edited. Returns what can be imported, or why nothing can. */
export function readProgress(text: string, today: string): Progress | string {
  const bad = "This isn't a Torchdeck progress file, or it is damaged.";
  let f: Record<string, unknown>;
  try { f = JSON.parse(text) as Record<string, unknown>; } catch { return bad; }
  if (f?.app !== APP || !Number.isInteger(f.version)) return bad;
  if ((f.version as number) > VERSION) return 'This file comes from a newer version of Torchdeck. Reload the game and try again.';
  if (typeof f.bests !== 'object' || f.bests === null || Array.isArray(f.bests)) return bad;
  const entries = Object.entries(f.bests);
  const bests = entries.flatMap(([key, value]): [string, RunResult][] => {
    const endless = ENDLESS_KEY.test(key);
    const r = endless || isDailyKey(key, today) || FREE_KEY.test(key) ? resultFrom(value, endless) : null;
    return r ? [[key, r]] : [];
  });
  const count = (kind: string) => bests.filter(([key]) => key.startsWith(kind)).length;
  return {
    theme: isTheme(f.theme) ? f.theme : null,
    sound: typeof f.sound === 'object' && f.sound !== null ? soundFrom(f.sound) : null,
    keys: typeof f.keys === 'boolean' ? f.keys : null,
    bests,
    onTime: Array.isArray(f.onTime) ? f.onTime.filter(d => bests.some(([key]) => key === `daily:${d}`)) : [],
    feats: featsFrom(f.feats),
    daily: count('daily:'),
    free: count('free:'),
    endless: count('endless:'),
    skipped: entries.length - bests.length,
  };
}

/** Adds a file's progress, keeping the better result of each. All or nothing: null means it couldn't be saved. */
export function importProgress(p: Progress): { added: number; better: number } | null {
  const writes: [string, string][] = [['ontime', JSON.stringify([...new Set([...onTimeDates(), ...p.onTime])])]];
  writes.push(['feats', JSON.stringify([...new Set([...earnedFeats(), ...p.feats])])]);
  if (p.theme) writes.push(['theme', p.theme]);
  if (p.sound) writes.push(['sound', JSON.stringify(p.sound)]);
  if (p.keys !== null) writes.push(['keys', p.keys ? 'on' : 'off']);
  let added = 0;
  let improved = 0;
  for (const [key, r] of p.bests) {
    const old = loadBest(key);
    if (old && !better(r, old)) continue;
    writes.push([`best:${key}`, JSON.stringify(r)]);
    if (key.startsWith('hero:')) continue; // the same runs again, by hero
    if (old) improved += 1; else added += 1;
  }
  const before = writes.map(([key]) => [key, get(key)] as const);
  try {
    for (const [key, value] of writes) localStorage.setItem(P + key, value);
  } catch {
    for (const [key] of before) remove(key); // make room first
    for (const [key, value] of before) if (value !== null) set(key, value);
    return null;
  }
  return { added, better: improved };
}
