# Winnable dailies - implementation plan

**Status: done (2026-12-22).** History only: do not execute it. The code and specs win where they differ.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (owner chose native execution). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every daily from 2026-12-22 uses a deck proven winnable with that day's hero, read from a pre-solved table, with the old derivation as a failsafe.

**Architecture:** A solver in `src/rules/solver.ts` (not imported by the app, so it isn't bundled) finds one winning line. A generator script picks, per date, the first candidate code the solver proves, and writes `src/rules/dailies.json` (shipped) and `tests/fixtures/daily-solutions.json` (tests only). `dailyCode` reads the table and falls back to the old derivation.

**Tech Stack:** TypeScript, Vitest, Vite's `runnerImport` to run the TS generator from Node (no new dependency).

**Spec:** `docs/superpowers/specs/2026-12-22-winnable-dailies-design.md`

## Global Constraints

- Never change `seed.ts` (code format, hash32, mulberry32, codeFromString, shuffleDeck) or `dailyHero`, `dailyNumber`, `LAUNCH_DATE`.
- Candidates: `n = 0` is `codeFromString('daily:' + D)`; `n >= 1` is `codeFromString('daily:' + D + '#' + n)`.
- Table covers 2026-12-22 to at least 365 days after the generation date; attempt limit 200 per date.
- Never edit an entry for a date less than 3 days after the current date; `--redo-from <date>` refuses such dates.
- Replay test covers dates from 2 days before the current date onward; coverage guard fails below 60 days ahead.
- Failsafe: a date with no entry uses `codeFromString('daily:' + D)` and `dailyHero(D)`.
- `npm test` stays fast: the replay test must not call the solver.

## Review Focus

- A date key the table lacks (past LAUNCH_DATE-1, or far future): `dailyCode` returns the old derivation, never `undefined` (Task 2 failsafe test).
- A saved daily run from before the switch: it carries its own code, so it resumes unchanged (no code path reads `dailyCode` on resume; check `app.start`).
- Malformed or truncated solutions file: replay test must fail loudly, not pass vacuously (Task 2: assert every in-range table date has a solution).
- Solver returning a line that is illegal in the real engine: replay uses `resolve`/`flee`, which throw (Task 1 test replays the solver's own output).
- Generator re-run: existing entries unchanged byte for byte (Task 3 test of the merge function).

---

### Task 1: Solver

**Files:** Create `src/rules/solver.ts`; Test `tests/rules/solver.test.ts`.

**Interfaces:**
- Produces: `type Move = { flee: true } | { i: number; how: How }`; `encodeMoves(m: Move[]): string` / `decodeMoves(s: string): Move[]` (compact text, e.g. `F` for flee, `0u 1b 2w 3f` for index + use/bare/weapon/fireball, space-separated); `replay(start: GameState, moves: Move[]): GameState` (through `resolve`/`flee`); `solve(start: GameState, budget: number): Move[] | null` (null = not proven within `budget` search nodes).

- [ ] Write tests: `replay` of a hand-made line on a small rigged state reaches `won`; `decodeMoves(encodeMoves(m))` equals `m`; `solve` on a rigged trivially winnable state returns a line whose `replay` is `won`; `solve` on a rigged state where every line dies (e.g. 2 health, Barbarian, room of four 14s in the final room) returns `null`; `solve` on today's old-derivation deck for each hero either returns null or a line whose replay is `won`.
- [ ] Run, see them fail (module missing).
- [ ] Implement. DFS over `resolve`/`flee`/`options`/`canFlee`; memo of dead states keyed on health, weapon (+lastKill), fireballs, potionUsedInRoom, resolvedInRoom, fledLastRoom, room as a sorted set, deck order. Any pruning must be admissible (never cut a winnable branch). Order moves by resulting health, potions and weapons first.
- [ ] Measure: solve the first 30 dailies' candidate 0 per hero, budget tuned so most finish in ≤ 5 s; ledger the per-hero proven/undecided counts and times.
- [ ] Run `npm run check`; commit `feat(rules): solver that finds a winning line`.

### Task 2: Daily table, failsafe, proofs, coverage guard

**Files:** Create `src/rules/dailies.json` (start `{}`), `tests/fixtures/daily-solutions.json` (start `{}`), `tests/rules/dailies.test.ts`; Modify `src/rules/daily.ts`, `tests/rules/daily.test.ts`.

**Interfaces:**
- Consumes: `decodeMoves`, `replay` from Task 1.
- Produces: `dailyCode(dateKey: string): string` (table first, failsafe otherwise); `candidateCode(dateKey: string, n: number): string`.

- [ ] Write tests: `candidateCode('2026-12-25', 0) === codeFromString('daily:2026-12-25')` and `candidateCode(D, 3) === codeFromString('daily:' + D + '#3')`; failsafe: `dailyCode('2099-01-01') === codeFromString('daily:2099-01-01')`; table wins: with a mocked table entry, `dailyCode` returns it; replay: for every table date ≥ today − 2 days, a solution exists and `replay(newGame({mode:'daily', code: dailyCode(D), hero: dailyHero(D), dateKey: D}), decodeMoves(sol)).status === 'won'`; coverage: the table has entries for every date from 2026-12-22 to today + 60, else fail with "Run npm run dailies".
- [ ] Run, see the coverage test fail (empty table).
- [ ] Implement `daily.ts` changes; update its CONTRACT comment.
- [ ] Commit with Task 3 (the coverage test needs generated data).

### Task 3: Generator and data

**Files:** Create `scripts/dailies.ts` (logic), `scripts/dailies.mjs` (launcher: `runnerImport` from `vite`, then calls `main(process.argv)`); Modify `package.json` (`"dailies": "node scripts/dailies.mjs"`, lint path adds `scripts`), `tsconfig.json` (`include` adds `scripts`); Test `tests/rules/dailies-generate.test.ts`.

**Interfaces:**
- Produces: `mergeDailies(table, solutions, from: string, to: string, opts: { redoFrom?: string; today: string; solve: (D: string) => { code: string; line: string } }): { table; solutions }` (pure, testable with a fake solve); `main(argv: string[]): Promise<void>`.

- [ ] Write tests with a fake `solve`: existing entries are kept unchanged; missing dates in range are filled; `redoFrom` less than 3 days after `today` throws; `redoFrom` replaces entries from that date on only; output keys are in date order.
- [ ] Run, see them fail.
- [ ] Implement. Real `solve` tries `candidateCode(D, n)` for n = 0..199 with `dailyHero(D)`; throws naming the date if none is proven.
- [ ] Run `npm run dailies`; ledger the run time and how many dates needed n > 0 (and whether 2026-12-22 changed).
- [ ] Update `tests/rules/daily.test.ts` snapshots for 2026-12-25 / 2027-01-01 deliberately (`vitest -u` on that file only, then read the diff).
- [ ] Run `npm run check`, `npm run build`; commit Tasks 2+3 `feat: winnable dailies from a pre-solved table with failsafe`.

### Task 4: Rules and docs

**Files:** Modify `AGENTS.md`, `docs/HANDOVER.md`, `docs/superpowers/specs/2026-12-21-torchdeck-design.md` (pointer line).

- [ ] Replace "Seeds are permanent…" with: code format, hash, PRNG and shuffle never change; daily codes come from `src/rules/dailies.json`; never edit an entry less than 3 days ahead; extend with `npm run dailies` (CI fails when fewer than 60 days remain).
- [ ] Verify: page loads, Home shows Daily #1 with today's hero, entering it deals the table's deck (360x740 screenshot).
- [ ] Commit `docs: daily table rules`; push; watch CI and Deploy.
