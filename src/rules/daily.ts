// CONTRACT: each day's code and hero come from dailies.json (proven winnable by `npm run dailies`);
// an entry must never be edited once its date may have been played. The derivations below are the
// failsafe for dates missing from the table and must never change either.
import DAILIES from './dailies.json';
import { HERO_ORDER, codeFromString, hash32, type HeroId } from './seed';

/** Daily #1. Set by the owner on 2026-12-22; changing it renumbers every daily. */
export const LAUNCH_DATE = '2026-12-22';

/** Local calendar date as YYYY-MM-DD. */
export function localDateKey(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function utcDay(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000; // UTC, so DST cannot shift it
}

/** A real calendar date as YYYY-MM-DD: 31 February is not one. */
export function isDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const d = new Date(text + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(text);
}

/** The date after this one. */
export const addDay = (dateKey: string): string => new Date((utcDay(dateKey) + 1) * 86_400_000).toISOString().slice(0, 10);

/** "Thu, 24 December 2026" for a date key, "December 2026" for a month (YYYY-MM). */
export function dateLabel(key: string): string {
  const day = key.length > 7;
  return new Date(day ? key : `${key}-01`).toLocaleDateString('en-GB', {
    ...(day && { weekday: 'short', day: 'numeric' }), month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}

/** Days since LAUNCH_DATE + 1. */
export function dailyNumber(dateKey: string): number {
  return utcDay(dateKey) - utcDay(LAUNCH_DATE) + 1;
}

/** Days in a row among `dateKeys` up to today, or up to yesterday while today's is still open. */
export function streak(dateKeys: string[], today: string): number {
  const days = new Set(dateKeys.map(utcDay));
  let day = utcDay(today);
  if (!days.has(day)) day -= 1;
  let n = 0;
  while (days.has(day - n)) n += 1;
  return n;
}

/** Attempt n's code for a date: n = 0 is the original derivation, later attempts add "#n". */
export function candidateCode(dateKey: string, n: number): string {
  return codeFromString('daily:' + dateKey + (n === 0 ? '' : '#' + n));
}

export interface Daily { code: string; hero: HeroId }
const TABLE = DAILIES as Record<string, Daily>;

/** The table's proven code; failsafe for a date the table doesn't have yet: the original derivation. */
export function dailyCode(dateKey: string, table: Record<string, Daily> = TABLE): string {
  return table[dateKey]?.code ?? candidateCode(dateKey, 0);
}

/** The table's hero for the day; failsafe: the original rotation. */
export function dailyHero(dateKey: string, table: Record<string, Daily> = TABLE): HeroId {
  return table[dateKey]?.hero ?? derivedHero(dateKey);
}

/** The original rotation over the first four heroes (% 4 stays even if heroes are added). */
export function derivedHero(dateKey: string): HeroId {
  return HERO_ORDER[hash32('hero:' + dateKey) % 4];
}
