# End screen stats Implementation Plan

**Status: done (2026-12-22).** History only: do not execute it. The code and specs win where they differ.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The end screen shows the killing card and run stats (damage taken, monsters beaten, weapon, healing), with no repeated wording.

**Architecture:** The engine counts stats as you play: `resolve` and `flee` in `src/rules/game.ts` update a `stats` block and `killedBy` on `GameState`. `loadRun` fills defaults for runs saved before the change. The end screen formats the stats with a pure `statRows(s)` and draws the killer with the dungeon's card face.

**Tech Stack:** TypeScript, Vite, Vitest + jsdom. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-21-end-screen-stats-design.md`. Mockup: `docs/mockups/end-screen.html`.

## Global Constraints

- Seed contract untouched: no change to `seed.ts`, `daily.ts` or the shuffle.
- `GameState.v` stays `1`; runs saved before this change must load and finish.
- Share line unchanged.
- Plain DOM and CSS; colours only through theme variables.

## Review Focus

1. **Old saved run** (no `stats`, no `killedBy`, weapon without `kills`): loads, plays, ends without throwing; end screen shows no killer card. Test in Task 1 (`loadRun`) and Task 2 (render).
2. **Killing blow absorbed partly by a weapon**: caption damage equals the health actually lost, not the monster's value. Test in Task 1.
3. **Death on the first card of a room**: `roomsPlayed` counts that room, so the average never divides by 0. Test in Task 1.
4. **Win with zero damage or no weapon ever**: rows with nothing to say are hidden, no "NaN" or "0 kills". Test in Task 2.
5. **Potion at full health**: counts as wasted, heals 0. Test in Task 1.

---

### Task 1: Count stats in the engine

**Files:**
- Modify: `src/rules/game.ts`, `src/storage.ts`, `tests/rules/resolve.test.ts` (two `weapon` expectations gain `kills: 0`)
- Create: `tests/rules/stats.test.ts`; add an old-save case to `tests/storage.test.ts`

**Interfaces:**
- Produces (`game.ts`):
  - `interface RunStats { damageTaken: number; biggestHit: { card: Card; damage: number } | null; roomsPlayed: number; monstersBeaten: number; strengthBeaten: number; biggestBeaten: Card | null; weaponKills: number; damageBlocked: number; bestWeapon: { card: Card; kills: number } | null; healed: number; potionsWasted: number; fled: number; fireballsUsed: number }`
  - `emptyStats(): RunStats`
  - `GameState` gains `stats: RunStats` and `killedBy: { card: Card; damage: number } | null`; `weapon` becomes `{ card: Card; lastKill: number | null; kills: number } | null`.
- Rules: `roomsPlayed += 1` on the first resolve in a room. Damage = health actually lost from that hit (`value` bare, `max(0, value - weapon)` with weapon). A hit taking health to 0 or below sets `killedBy` and is counted in `damageTaken`/`biggestHit` but not as beaten. `damageBlocked += min(value, weapon.value)` per weapon kill. `bestWeapon` replaced only when the current weapon's `kills` is strictly greater. `healed` adds the health actually restored after the cap; a potion restoring 0 adds 1 to `potionsWasted`. Fireball: `fireballsUsed += 1`, beaten, not a weapon kill. `flee`: `fled += 1`.
- `loadRun` fills `stats` as `{ ...emptyStats(), ...saved.stats }`, `killedBy ?? null`, and `weapon.kills ?? 0`.

- [ ] **Step 1: Write the failing tests** in `tests/rules/stats.test.ts` (reuse the `withRoom`/`play` helpers from `resolve.test.ts`):
  - bare C9 then weapon D7 on C8: `damageTaken 10`, `biggestHit {C9, 9}`, `monstersBeaten 2`, `strengthBeaten 17`, `biggestBeaten C9`, `weaponKills 1`, `damageBlocked 7`, `bestWeapon {D7, 1}`, `roomsPlayed 1`.
  - Cleric at 18: H6 then H5 then H4 → `healed 2 + 2`, `potionsWasted 1` (H4); at 20, H6 → `healed 0`, `potionsWasted 1`.
  - weapon D7 kills C9 (lastKill 9) at health 1 → dead, `killedBy {C9, damage 2}`, `monstersBeaten 0`, `damageTaken 2`.
  - death on the first card of a fresh room → `roomsPlayed 1`.
  - Mage fireball S7 → `fireballsUsed 1`, `monstersBeaten 1`, `weaponKills 0`; `flee` → `fled 1`.
  - second weapon with fewer kills keeps `bestWeapon` on the first.
  - storage: an old saved run without `stats`/`killedBy`/`weapon.kills` loads with `emptyStats()`, `killedBy null`, `weapon.kills 0`, and `resolve` works on it.
- [ ] **Step 2: Run `npm test`** - Expected: new tests FAIL.
- [ ] **Step 3: Implement** the interfaces above in `game.ts` and the `loadRun` defaults in `storage.ts`; update the two `weapon` `toEqual`s in `resolve.test.ts`.
- [ ] **Step 4: Run `npm test`** - Expected: PASS.
- [ ] **Step 5: Commit** `feat: count run stats and the killing blow`

---

### Task 2: End screen with killer card and stats

**Files:**
- Create: `src/ui/cardface.ts`
- Modify: `src/ui/dungeon.ts` (use `cardFace`), `src/ui/end.ts`, `src/ui/home.ts` (`bestText` wording), `src/styles/base.css`, `tests/ui/end.test.ts`

**Interfaces:**
- Consumes: `RunStats`, `killedBy` (Task 1).
- Produces:
  - `cardFace(c: Card): HTMLElement[]` in `cardface.ts` - the `.v`/`.g`/`.n` spans the dungeon card uses today (J/Q/K/A faces, "Ogre · 13").
  - `statRows(s: GameState): [label: string, text: string][]` in `end.ts`.
  - `bestText(r)`: win `"6 HP left"`, death `"16 / 44 cards cleared"`, none `"—"`.
- Copy (from the spec and mockup): score line = `bestText(resultOf(s))`; killer caption `Slain by the <Name>` / `took <damage> with <health before> health left` where health before = `s.health + killedBy.damage`. Rows, each part dropped when zero, row hidden when empty:
  - `Damage taken`: `<total> total · biggest <d> (<Name>) · <avg> per room · fled <n>` (avg one decimal)
  - `Monsters beaten`: `<n> · <strength> strength · biggest <Name> <value> · <k> fireball(s)`
  - `Weapon`: `<kills> kill(s) · <blocked> blocked · <Name> <k> kill(s)` (hidden when `weaponKills === 0`)
  - `Healing`: `<healed> healed · <w> potion(s) wasted`

- [ ] **Step 1: Write the failing tests** in `tests/ui/end.test.ts`: death shows "You fell", "12 / 44 cards cleared", no "fell at"; with `killedBy` a `.card` with "Ogre" and caption "Slain by the Ogre" / "took 13 with 9 health left"; a win shows no `.card`; `statRows` for a mid-run stats fixture equals the four rows exactly (e.g. `['Damage taken', '38 total · biggest 13 (Ogre) · 7.6 per room · fled 1']`); `statRows` of `emptyStats()` is `[]`; an end state with no `stats` (old save shape after `loadRun`) renders without throwing.
- [ ] **Step 2: Run `npm test`** - Expected: new tests FAIL.
- [ ] **Step 3: Implement** `cardface.ts`, switch `dungeon.ts` to it, rewrite the end layout per the mockup (head, killer, `<dl class="stats">`, spacer, seed row, Copy share, Play again, New run/Home), update `bestText`, add CSS (`.killer`, `.card.small`, `.stats`).
- [ ] **Step 4: Run `npm test`** - Expected: PASS. Check by eye at 360x740 in Torchlit and Parchment against `docs/mockups/end-screen.png`.
- [ ] **Step 5: Commit** `feat: end screen shows the killer card and run stats`
