# New heroes - implementation plan

**Status: done (2026-12-22).** History only: do not execute it. The code and specs win where they differ.

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (owner chose native execution). Branch `new-heroes`, PR to `main` at the end with screenshots (`gh pr create --attach`).

**Goal:** Add Paladin, Rogue, Ranger and Warlock, and insert proven-winnable dailies for them, alternating with the existing days.

**Architecture:** One `Hero` field per rule, implemented in the engine (`game.ts`) and mirrored in the solver (`solver.ts`); replay tests prove they agree. A pure `insertHeroes` function re-lays the daily table; the generator solves the new days.

**Tech Stack:** TypeScript, Vitest, plain DOM.

**Spec:** `docs/superpowers/specs/2026-12-22-new-heroes-design.md`

## Global Constraints

- `HERO_ORDER` becomes `['knight', 'cleric', 'mage', 'barbarian', 'paladin', 'rogue', 'ranger', 'warlock']`; nothing else in `seed.ts` changes; `derivedHero` keeps `% 4`.
- Paladin: first monster fought in a room deals 2 less (min 0). Rogue: may flee with `resolvedInRoom <= 1`, at most 2 flees in a row, never the final room. Ranger: sees the deck's top card. Warlock: start and max health 16; each monster beaten heals 1, up to max.
- Blurbs: "First fight each room −2", "Flee after a card, twice in a row", "Sees the next card", "16 health; each kill heals 1".
- No daily before `from` (3 days after the insert runs) changes; existing entries keep code, hero, line and order; nothing is deleted; every table code is unique.
- New-day candidates: `codeFromString('daily:' + D + ':' + hero)` for n = 0, `+ '#' + n` after, skipping codes already in the table.
- Old saves load (`loadRun` defaults); `GameState` stays `v: 1`.
- Balance stop: a new hero (except Ranger) more than 15 points outside the current four's win-rate range stops the build before generating dailies.

## Review Focus

- A Rogue that flees, flees, then is offered a third flee: refused (Task 1 test).
- A saved run from before this change (has `fledLastRoom`, no new fields) resumes with the same flee rights (Task 1 test).
- Warlock killing a monster at exactly 1 health left, and at full health: heals to 2 / stays at 16 (Task 1 test).
- Paladin fighting bare, then with a weapon in the same room: only the first fight gets −2 (Task 1 test).
- Ranger in the final room (deck empty): no "Next" line, no crash (Task 3 test).

---

### Task 1: Heroes and engine rules

**Files:** Modify `src/rules/seed.ts` (HERO_ORDER, HeroId), `src/rules/heroes.ts`, `src/rules/game.ts`, `src/storage.ts`, `tests/rules/resolve.test.ts`; Test `tests/rules/new-heroes.test.ts`.

**Interfaces:**
- Produces: `Hero` gains `firstFightReduction: number`, `fleeAfterOne: boolean`, `maxFleeStreak: number`, `seesNext: boolean`, `healPerKill: number`. `GameState` replaces `fledLastRoom: boolean` with `fleeStreak: number` and adds `foughtInRoom: boolean` (both reset rules below). `canFlee(s)` keeps its signature.

- [ ] Write tests in `tests/rules/new-heroes.test.ts`: Paladin bare 9 then bare 5 in one room → health 20−7−5; Paladin weapon kill as first fight → reduction applied after weapon; new room resets. Rogue: flee with one card played sends 3 cards to the deck bottom in room order; flee, flee allowed, third refused with reason "You fled twice! Clear this room to flee again"; completing a room resets; final room refused. Warlock: starts 16/16; bare kill at 1 health left heals to 2; kill at full stays 16; fatal hit doesn't heal; `stats.healed` counts drain. Ranger and the others: unchanged rules (a Ranger game matches a Knight-less baseline: same damage as Cleric without potions). Old save: `loadRun` of a state with `fledLastRoom: true` and no new fields gives `fleeStreak: 1, foughtInRoom: false`.
- [ ] Run `npx vitest run tests/rules/new-heroes.test.ts`; expect failures (unknown heroes).
- [ ] Implement. Flee: allowed when the hero can flee, not the final room, `fleeStreak < hero.maxFleeStreak`, and `resolvedInRoom === 0 || (hero.fleeAfterOne && resolvedInRoom === 1)`; flee increments `fleeStreak`; completing a room sets it to 0. Reasons: "Last room", "You fled! Clear this room to flee again" (streak 1, max 1), "You fled twice! Clear this room to flee again" (Rogue), "Room already started". Update `resolve.test.ts` for the renamed field.
- [ ] `npm run check`; commit `feat(rules): Paladin, Rogue, Ranger and Warlock rules`.

### Task 2: Solver mirrors the new rules

**Files:** Modify `src/rules/solver.ts`; Test `tests/rules/solver.test.ts`.

**Interfaces:** Consumes Task 1's fields. `solve`/`replay` signatures unchanged.

- [ ] Write tests: for each new hero, `solve(newGame({mode:'free', code: X, hero}), 2_000_000)` on a code it can win (find one in the test with a short loop over `codeFromString('t:' + i)`, max 20 tries) returns a line whose `replay` is `won`; a rigged Rogue state where only a flee-after-one-card wins is solved; a rigged Paladin state where only the −2 makes it survivable is solved; a rigged Warlock state where only the heal makes it survivable is solved.
- [ ] Run; expect the rigged ones to fail.
- [ ] Implement: node gains `fleeStreak`, `fought`; key includes both; moves follow Task 1 exactly.
- [ ] `npm run check`; commit `feat(solver): new hero rules`.

### Task 3: UI

**Files:** Modify `src/ui/dungeon.ts`, `src/ui/howto.ts`, `src/styles/themes.css`, `src/styles/base.css`; Test `tests/ui/new-heroes-ui.test.ts`.

- [ ] Write tests: pick screen shows 8 tiles with `hero-<id>` classes in `HERO_ORDER`; Paladin header contains "Shield ready" before the first fight and not after; Ranger header shows "Next: <cardName> <value>" of `deck[0]` and nothing when the deck is empty; Rogue's Flee button is enabled after one card and disabled after two; How to play lists all eight heroes.
- [ ] Run; expect failures.
- [ ] Implement; add `--paladin`, `--rogue`, `--ranger`, `--warlock` to all three themes (contrast ≥ 4.5:1 on the theme's background and panel, checked with a script) and `.hero-*` rules.
- [ ] `npm run check`, `npm run build`; screenshots at 360x740 (pick in 3 themes, Paladin and Ranger dungeon); commit `feat(ui): new heroes on the pick screen, dungeon and How to play`.

### Task 4: Balance check

- [ ] In a git-ignored spike, solve 300 random decks (`codeFromString('balance:' + i)`) per hero at budget 2M; record won / not proven per hero in the ledger.
- [ ] If a new hero other than Ranger is more than 15 points outside the current four's range: stop and ask the owner. Otherwise continue.

### Task 5: Insert the new-hero dailies

**Files:** Modify `scripts/dailies.ts`, `src/rules/daily.ts` (export `HEROES_INSERTED_FROM` only if the app needs it; otherwise keep it in the script), `src/rules/dailies.json`, `tests/fixtures/daily-solutions.json`, `tests/rules/dailies.test.ts`, `tests/rules/dailies-generate.test.ts`.

**Interfaces:**
- Produces: `insertHeroes(table, solutions, opts: { from: string; heroes: HeroId[]; solve: (date: string, hero: HeroId, used: Set<string>) => Solved }): { table; solutions }`; `appendHero(date: string): HeroId` = `HERO_ORDER[hash32('hero:' + date) % 8]`; `solveDate(date, hero, used)`; `--insert-heroes` CLI mode; `HEROES_INSERTED_FROM` constant.

- [ ] Write tests with a fake solver: entries before `from` unchanged; existing entries from `from` keep order and data and land on `from`, `from+2`, `from+4` ...; new days on `from+1`, `from+3` ... cycle the four heroes; the fake receives every used code; `--redo-from` keeps each date's hero; appended dates use `appendHero`.
- [ ] Run; expect failures.
- [ ] Implement.
- [ ] Run `npm run dailies -- --insert-heroes` (about 20 minutes; background); set `HEROES_INSERTED_FROM` to the `from` it used.
- [ ] Update real-table tests: original rotation for dates before `HEROES_INSERTED_FROM`; alternation after it; all codes unique; replay test unchanged (it now covers the new days).
- [ ] `npm run check`, `npm run build`; commit `feat(dailies): insert Paladin, Rogue, Ranger and Warlock dailies`.

### Task 6: Docs, review, PR

- [ ] Update `AGENTS.md`, `docs/HANDOVER.md`, the main design's Heroes section, and the winnable-dailies design (insert + 8-hero append rotation).
- [ ] Final whole-branch review (fresh reviewer, most capable model); fix Critical/Important test-first.
- [ ] Push; open PR with screenshots and the balance numbers; watch CI.
