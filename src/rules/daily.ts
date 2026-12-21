// CONTRACT: date-to-hero must never change. Daily codes come from dailies.json (proven winnable by
// `npm run dailies`); an entry must never be edited once its date may have been played.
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

/** Days since LAUNCH_DATE + 1. */
export function dailyNumber(dateKey: string): number {
  return utcDay(dateKey) - utcDay(LAUNCH_DATE) + 1;
}

/** Attempt n's code for a date: n = 0 is the original derivation, later attempts add "#n". */
export function candidateCode(dateKey: string, n: number): string {
  return codeFromString('daily:' + dateKey + (n === 0 ? '' : '#' + n));
}

/** The table's proven code; failsafe for a date the table doesn't have yet: the original derivation. */
export function dailyCode(dateKey: string, table: Record<string, string> = DAILIES): string {
  return table[dateKey] ?? candidateCode(dateKey, 0);
}

export function dailyHero(dateKey: string): HeroId {
  return HERO_ORDER[hash32('hero:' + dateKey) % 4];
}
