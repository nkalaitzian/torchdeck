# Winnable dailies - design

Change to the approved Torchdeck design (`2026-12-21-torchdeck-design.md`, Daily Dungeon). Approved by the owner on 2026-12-22.

## Intent

Every Daily Dungeon should be winnable with that day's hero: at least one line of play clears all 44 cards. Today a daily's deck is a pure hash of the date, and a throwaway solver showed some are hopeless: of the 30 dailies from 2026-12-22, 4 were proven unwinnable (all Barbarian days, who can't flee) and 11 were undecided within ~3 s each, including Daily #1. A daily that nobody can win feels unfair, and the daily is the shared, "everyone plays this" mode.

The game hasn't been shared yet, so Daily #1 (2026-12-22) is included: its deck may change.

## Goals

- Every daily from Daily #1 (2026-12-22) onward uses a deck proven winnable with that day's hero.
- The proof is re-checked on every CI run, quickly, without re-solving.
- The daily table never runs out silently.

## Non-goals

- Free Run seeds stay unchecked: a random or typed seed can still be unwinnable.
- Difficulty tuning. "Winnable" means at least one winning line, not easy.
- Changing the day's hero: the table stores the original rotation's hero for every day.
- ~~Showing the winning line to players.~~ Reversed 2026-12-22: [Could I have won?](2026-12-22-winning-run-design.md)

## Anti-goals

- Solving in the browser (too slow on a phone).
- Changing the code format, hash, PRNG or shuffle: shared Free Run codes must keep producing the same decks.
- Editing a table entry for a date that may already have been played (any date up to 2 days after the current date; local dates run ahead of UTC in some time zones). A date's deck must not change under a player who played it.

## Constraints

- Static site, no server: the table ships inside the bundle.
- Codes stay 8-character Crockford base32 made by `codeFromString`; decks still come from `shuffleDeck(code)`.
- The proof check must keep `npm test` fast (well under a second for a year of dailies).
- No new runtime dependencies.

## Approaches considered

1. **Pre-solved daily table (chosen).** An offline script picks, per date, the first candidate code the solver proves winnable for that day's hero, and writes it to a table the game reads. The winning line is saved separately so a test can replay it. Costs: a generated file to maintain, and the "date-to-code is permanent" rule becomes "table entries are permanent".
2. **Solve in the browser.** No file, but too slow: ~3 s per deck in Node and often undecided.
3. **Cheap "obviously unwinnable" filter at runtime** (e.g. reroll when the first rooms are all big monsters). No file, but catches only blatant cases; it doesn't meet "at least one solution".
4. **Build decks backwards from a winning line.** Guaranteed, but replaces the shuffle and makes decks that don't feel like a real shuffle.

## Design

### Candidate codes

For a date `D` and attempt `n`:

- `n = 0`: `codeFromString('daily:' + D)` (today's derivation, so a day that is already winnable keeps its deck).
- `n >= 1`: `codeFromString('daily:' + D + '#' + n)`.

The first candidate the solver proves winnable with `dailyHero(D)` becomes that date's code.

### The daily table (shipped)

`src/rules/dailies.json`: an object from date key to that day's code and hero, one date per line, e.g. `{ "2026-12-22": {"code":"863FA867","hero":"knight"}, ... }`. Storing the hero (owner's request) freezes each day's hero even if heroes are added or the rotation changes later; new dates got `derivedHero(D)` (the original `% 4` rotation) until the new heroes were inserted (`2026-12-22-new-heroes-design.md`); dates appended after that rotate all eight heroes (`appendHero`), while the app's failsafe keeps `% 4`. The table covers covering 2026-12-22 to at least 365 days ahead. About 9 KB raw, a few KB gzipped.

`dailyCode(D)` and `dailyHero(D)` return the table's code and hero for `D`.

**Failsafe (owner's request):** for a date with no table entry, the daily is calculated exactly as before this change: code `codeFromString('daily:' + D)` and hero `dailyHero(D)`. It isn't proven winnable, but the daily always exists, even if nobody extends the table in time. The coverage guard below is the reminder that should keep this from happening; a test pins the failsafe so it can't be removed by accident.

`dailyHero`, `dailyNumber`, `LAUNCH_DATE` and everything in `seed.ts` stay as they are.

### The proofs (tests only)

**Since v1.20** the file is `src/rules/daily-solutions.json` and ships separately, fetched only by the winning run screen. As first built:

`tests/fixtures/daily-solutions.json`: date to the winning line, as a compact list of moves (resolve card at room index `i` with `use`/`bare`/`weapon`/`fireball`, or `flee`). Not imported by the app, so it doesn't ship.

A test replays each line from `newGame({ mode: 'daily', code: dailyCode(D), hero: dailyHero(D), dateKey: D })` through the real `resolve`/`flee` and expects `status === 'won'`, for every date at least 3 days after the current date (the dates `--redo-from` can still regenerate); a separate test requires a saved line for every date. Any rules change that breaks a regenerable daily fails this test.

*Builder's call (rules changes later):* past dailies are history. If a later rules change makes a past daily unwinnable, it stays as it is and its proof is no longer checked; that's why the replay skips them, along with the next 2 days, which may already have been played somewhere and can't be regenerated either. Upcoming dates broken by a rules change are regenerated by `npm run dailies -- --redo-from <date>`, which refuses any date less than 3 days after the current date. The rules themselves are not frozen.

### Coverage guard

A test fails when the table covers fewer than 60 days after the current date, with a message saying to run `npm run dailies`. This deliberately turns CI red over time, which also blocks deploys, so the table gets extended well before it runs out.

### The generator

`npm run dailies` runs a script (in `scripts/`) that:

1. Loads the existing table and proofs; never changes an existing entry (except with `--redo-from`, above).
2. For each missing date from 2026-12-22 to 365 days after today: tries attempts `n = 0, 1, 2, ...` with the solver, and records the first proven code and its winning line.
3. Stops with an error if a date needs more than a fixed number of attempts (say 200), rather than looping forever.

*Builder's call (hard Barbarian days):* no manual-override format. In the spike, about 1 in 3 random Barbarian decks was proven winnable, and Barbarian solves were the fastest (no flee, so fewer moves to try), so 200 attempts is ample. If a date ever hits the limit, raise the budget or the limit and rerun. Measure solve times per hero early in the build.
4. Writes both files in date order, so diffs stay readable.

### The solver

A depth-first search over the real engine (`resolve`, `flee`, `options`, `canFlee`), returning one winning line or "not proven". The spike version (memo of dead states, moves ordered by health) was too slow on hard decks; the builder improves it, e.g. better state keys (room as a set, deck order), pruning (health can't be recovered beyond the potions left), smarter move order, and a per-candidate node budget. A candidate that isn't proven within the budget counts as not winnable and the generator moves on.

Since quickly proven decks may lean easier, the budget should be generous (seconds per candidate is fine offline).

### Rule and doc updates

- `AGENTS.md` and `docs/HANDOVER.md`: "Seeds are permanent" becomes: the code format, hash, PRNG and shuffle must never change; daily codes come from `src/rules/dailies.json`, and an entry must never be edited once committed; extend the table with `npm run dailies`.
- `src/rules/daily.ts`: its CONTRACT comment updated to match.
- `tests/rules/daily.test.ts`: the snapshots of `dailyCode('2026-12-25')`/`('2027-01-01')` and their decks are updated once, deliberately, to the table's codes.
- The main design doc's Daily Dungeon section gets a line pointing here.

### Today's run

Only the owner has played Daily #1. A saved run keeps its own code and finishes normally. A best already recorded for 2026-12-22 may belong to the old deck; it is left as is.

## Left to the builder

- The solver's algorithm, budget and the attempt limit.
- The move encoding in the proofs file.
- How the script runs TypeScript (no new runtime dependency; a dev dependency is fine if needed).
- Whether the generator can run in CI too (it isn't required to).
