/// <reference types="node" />
// `npm run dailies`: extends src/rules/dailies.json with proven-winnable daily codes (and their winning
// lines in tests/fixtures/daily-solutions.json). Existing entries are never changed, except with
// `--redo-from YYYY-MM-DD` for dates at least 3 days ahead (after a rules change).
import { readFileSync, writeFileSync } from 'node:fs';
import { candidateCode, dailyHero, localDateKey } from '../src/rules/daily';
import { newGame } from '../src/rules/game';
import { encodeMoves, replay, solve } from '../src/rules/solver';

type Table = Record<string, string>;
export interface Solved { code: string; line: string }

const FIRST = '2026-12-22';
const AHEAD = 365;
const ATTEMPTS = 200;
const BUDGET = 2_000_000;
const TABLE = 'src/rules/dailies.json';
const SOLUTIONS = 'tests/fixtures/daily-solutions.json';

export const addDays = (key: string, n: number): string =>
  new Date(Date.parse(key + 'T00:00:00Z') + n * 86_400_000).toISOString().slice(0, 10);

const sorted = (t: Table): Table => Object.fromEntries(Object.entries(t).toSorted(([a], [b]) => a.localeCompare(b)));

/** The first candidate code proven winnable with the day's hero. */
export function solveDate(date: string): Solved {
  const hero = dailyHero(date);
  for (let n = 0; n < ATTEMPTS; n++) {
    const code = candidateCode(date, n);
    const start = newGame({ mode: 'daily', code, hero, dateKey: date });
    const line = solve(start, BUDGET);
    if (!line) continue;
    if (replay(start, line).status !== 'won') throw new Error(`Solver line for ${date} #${n} doesn't win in the real engine`);
    return { code, line: encodeMoves(line) };
  }
  throw new Error(`No winnable deck found for ${date} in ${ATTEMPTS} attempts; raise ATTEMPTS or BUDGET`);
}

export function mergeDailies(
  table: Table, solutions: Table,
  opts: { from: string; to: string; today: string; redoFrom?: string; solve: (date: string) => Solved; log?: (msg: string) => void },
): { table: Table; solutions: Table } {
  const t = { ...table };
  const s = { ...solutions };
  if (opts.redoFrom) {
    if (opts.redoFrom < addDays(opts.today, 3)) throw new Error(`--redo-from must be at least 3 days after today (${opts.today}); nearer dailies may already have been played`);
    for (const d of Object.keys(t)) if (d >= opts.redoFrom) { delete t[d]; delete s[d]; }
  }
  for (let d = opts.from; d <= opts.to; d = addDays(d, 1)) {
    if (t[d]) continue;
    const r = opts.solve(d);
    t[d] = r.code;
    s[d] = r.line;
    opts.log?.(`${d} ${dailyHero(d)} ${r.code}`);
  }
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
  const read = (path: string): Table => JSON.parse(readFileSync(path, 'utf8')) as Table;
  const out = mergeDailies(read(TABLE), read(SOLUTIONS), {
    from: FIRST, to: addDays(today, AHEAD), today, redoFrom, solve: solveDate, log: msg => console.log(msg),
  });
  writeFileSync(TABLE, JSON.stringify(out.table, null, 2) + '\n');
  writeFileSync(SOLUTIONS, JSON.stringify(out.solutions, null, 2) + '\n');
  console.log(`Dailies cover ${FIRST} to ${Object.keys(out.table).at(-1)}.`);
}
