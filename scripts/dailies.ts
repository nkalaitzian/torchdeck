/// <reference types="node" />
// `npm run dailies`: extends src/rules/dailies.json with proven-winnable daily codes (and their winning
// lines in tests/fixtures/daily-solutions.json). Existing entries are never changed, except with
// `--redo-from YYYY-MM-DD` for dates at least 3 days ahead (after a rules change).
import { readFileSync, writeFileSync } from 'node:fs';
import { localDateKey, type Daily } from '../src/rules/daily';
import { newGame } from '../src/rules/game';
import { HERO_ORDER, codeFromString, hash32, type HeroId } from '../src/rules/seed';
import { encodeMoves, replay, solve } from '../src/rules/solver';

type Table = Record<string, Daily>;
type Lines = Record<string, string>;
export interface Solved extends Daily { line: string }

const FIRST = '2026-12-22';
const AHEAD = 365;
const ATTEMPTS = 200;
const BUDGET = 2_000_000;
const TABLE = 'src/rules/dailies.json';
const SOLUTIONS = 'tests/fixtures/daily-solutions.json';

export const addDays = (key: string, n: number): string =>
  new Date(Date.parse(key + 'T00:00:00Z') + n * 86_400_000).toISOString().slice(0, 10);

const sorted = <T>(t: Record<string, T>): Record<string, T> => Object.fromEntries(Object.entries(t).toSorted(([a], [b]) => a.localeCompare(b)));

type Solve = (date: string, hero: HeroId, used: ReadonlySet<string>) => Solved;

/** Heroes for dates added after the new heroes shipped: all eight (the app's failsafe keeps the first four). */
export const appendHero = (date: string): HeroId => HERO_ORDER[hash32('hero:' + date) % 8];

/** `--insert-heroes` laid the old days out on every other date from HEROES_INSERTED_FROM, with new-hero
 * days in between, through the new-hero day after HEROES_INSERTED_UNTIL (the last moved old day). */
export const HEROES_INSERTED_FROM = '2026-12-25';
export const HEROES_INSERTED_UNTIL = '2028-12-18';

/** The first unused candidate code proven winnable with the hero: seedText, then seedText#1, #2 ... */
export function solveDate(date: string, hero: HeroId, used: ReadonlySet<string>, seedText = 'daily:' + date): Solved {
  for (let n = 0; n < ATTEMPTS; n++) {
    const code = codeFromString(seedText + (n === 0 ? '' : '#' + n));
    if (used.has(code)) continue;
    const start = newGame({ mode: 'daily', code, hero, dateKey: date });
    const line = solve(start, BUDGET);
    if (!line) continue;
    if (replay(start, line).status !== 'won') throw new Error(`Solver line for ${date} #${n} doesn't win in the real engine`);
    return { code, hero, line: encodeMoves(line) };
  }
  throw new Error(`No winnable deck found for ${date} in ${ATTEMPTS} attempts; raise ATTEMPTS or BUDGET`);
}

export function mergeDailies(
  table: Table, solutions: Lines,
  opts: { from: string; to: string; today: string; redoFrom?: string; solve: Solve; log?: (msg: string) => void },
): { table: Table; solutions: Lines } {
  const t = { ...table };
  const s = { ...solutions };
  const keepHero: Record<string, HeroId> = {};
  if (opts.redoFrom) {
    if (opts.redoFrom < addDays(opts.today, 3)) throw new Error(`--redo-from must be at least 3 days after today (${opts.today}); nearer dailies may already have been played`);
    for (const d of Object.keys(t)) if (d >= opts.redoFrom) { keepHero[d] = t[d].hero; delete t[d]; delete s[d]; }
  }
  for (let d = opts.from; d <= opts.to; d = addDays(d, 1)) {
    if (t[d]) continue;
    const r = opts.solve(d, keepHero[d] ?? appendHero(d), new Set(Object.values(t).map(e => e.code)));
    t[d] = { code: r.code, hero: r.hero };
    s[d] = r.line;
    opts.log?.(`${d} ${r.hero} ${r.code}`);
  }
  return { table: sorted(t), solutions: sorted(s) };
}

/** Lays the entries from `from` on out on every other date and fills the gaps with new-hero days. */
export function insertHeroes(
  table: Table, solutions: Lines, opts: { from: string; heroes: HeroId[]; solve: Solve; log?: (msg: string) => void },
): { table: Table; solutions: Lines } {
  const t: Table = {};
  const s: Lines = {};
  const moving: string[] = [];
  for (const d of Object.keys(table).toSorted()) {
    if (d < opts.from) { t[d] = table[d]; s[d] = solutions[d]; } else moving.push(d);
  }
  const used = new Set(Object.values(table).map(e => e.code));
  moving.forEach((d, i) => {
    const oldDay = addDays(opts.from, 2 * i);
    t[oldDay] = table[d];
    s[oldDay] = solutions[d];
    const newDay = addDays(oldDay, 1);
    const hero = opts.heroes[i % opts.heroes.length];
    const r = opts.solve(newDay, hero, used);
    used.add(r.code);
    t[newDay] = { code: r.code, hero };
    s[newDay] = r.line;
    opts.log?.(`${newDay} ${hero} ${r.code}`);
  });
  return { table: sorted(t), solutions: sorted(s) };
}

/** The date after --redo-from; throws when the flag is there without a YYYY-MM-DD date. */
export function redoFromArg(argv: string[]): string | undefined {
  const at = argv.indexOf('--redo-from');
  if (at < 0) return undefined;
  const date = argv[at + 1];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) throw new Error('--redo-from needs a date: --redo-from YYYY-MM-DD');
  return date;
}

export function main(argv: string[]): void {
  const redoFrom = redoFromArg(argv);
  const today = localDateKey(new Date());
  const read = <T>(path: string): T => JSON.parse(readFileSync(path, 'utf8')) as T;
  const log = (msg: string) => console.log(msg);
  const out = argv.includes('--insert-heroes')
    ? insertHeroes(read<Table>(TABLE), read<Lines>(SOLUTIONS), {
      from: addDays(today, 3), heroes: ['paladin', 'rogue', 'ranger', 'warlock'], log,
      solve: (d, hero, used) => solveDate(d, hero, used, `daily:${d}:${hero}`),
    })
    : mergeDailies(read<Table>(TABLE), read<Lines>(SOLUTIONS), {
      from: FIRST, to: addDays(today, AHEAD), today, redoFrom, solve: (d, hero, used) => solveDate(d, hero, used), log,
    });
  if (argv.includes('--insert-heroes')) {
    const last = Object.keys(out.table).at(-1)!;
    console.log(`Set HEROES_INSERTED_FROM = '${addDays(today, 3)}' and HEROES_INSERTED_UNTIL = '${addDays(last, -1)}'.`);
  }
  // One date per line, so diffs show exactly which days changed.
  writeFileSync(TABLE, `{\n${Object.entries(out.table).map(([d, e]) => `  ${JSON.stringify(d)}: ${JSON.stringify(e)}`).join(',\n')}\n}\n`);
  writeFileSync(SOLUTIONS, JSON.stringify(out.solutions, null, 2) + '\n');
  console.log(`Dailies cover ${FIRST} to ${Object.keys(out.table).at(-1)}.`);
}
