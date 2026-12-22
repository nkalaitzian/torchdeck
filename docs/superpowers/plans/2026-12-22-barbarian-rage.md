# Barbarian's Rage - implementation plan

**Status: done.** History only: do not execute it. The code and specs win where they differ.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (the owner's standing choice is native execution, see the handover). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Once per run, in every mode, the Barbarian can beat any monster without damage.

**Architecture:** Rage is the Mage's Fireball with no limit, so `game.ts` and `solver.ts` don't change: the Barbarian gets a charge in `heroes.ts`. One new `Hero` field names the charge, and the screens read it instead of the fixed word "Fireball".

**Tech Stack:** TypeScript, Vite, Vitest with jsdom. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-22-barbarian-rage-design.md`

## Global Constraints

- 26 health, never flees, Rage 1 per run, beats any monster (2 to 14) without damage.
- Never touch `dailies.json`, `daily-solutions.json`, `seed.ts`, `link.ts`, `game.ts` or `solver.ts`.
- The move stays `fireball` in code and `f` in saved lines; the key stays `M` and the button keeps `data-how="fireball"`.
- Every Mage text and sound stays exactly as it is.
- **Merge only from 2026-12-25 to 2026-12-27.** This overrides "merge once CI passes" in AGENTS.md. If missed, use the next gap of at least 3 days between Barbarian days in `dailies.json`.
- Run AGENTS.md's per-task routine after each task. Keep the browser silent, as it describes.

## Review Focus

- A run saved before the update holds `fireballs: 0`: it loads, shows `Rage ×0`, offers no Rage and fights on tap (Task 1 and Task 2 tests).
- Rage with a weapon in hand: the weapon and its last kill stay as they were (Task 1).
- Undo after Rage on the room's first card gives the charge back (Task 1).
- Darkness: Rage can't be used on the face-down card (Task 1).
- The last charge is used: the next monster without a weapon is fought on tap again, with no empty choice (Task 2).

## Files

| File | Change |
|---|---|
| `src/rules/heroes.ts` | the charge, its name, blurb, label |
| `src/ui/dungeon.ts` | header, button, spoken text, sound |
| `src/ui/end.ts`, `src/ui/howto.ts`, `src/ui/controls.ts` | texts |
| `src/changelog.ts`, `README.md`, `docs/` | release and documents |

---

### Task 0: Set up

- [ ] **Step 1:** In the worktree `C:\Users\nikos\orca\workspaces\torchdeck\endless-barbarian`, branch `endless-barbarian`, run `npm ci`: it has no `node_modules` yet.
- [ ] **Step 2:** `npm run check`. Expected: all pass before any change.

---

### Task 1: The rule

**Files:** Modify `src/rules/heroes.ts`. Test: `tests/rules/resolve.test.ts`, `tests/rules/undo.test.ts`, `tests/rules/twists.test.ts`, `tests/storage.test.ts`, `tests/ui/hero-text.test.ts`, `tests/ui/new-heroes-ui.test.ts`.

**Interfaces:**
- Produces: `Hero.charge: 'Fireball' | 'Rage'`, `'Fireball'` in `base`, `'Rage'` for the Barbarian. `HEROES.barbarian` has `fireballs: 1`, `fireballMax: 14`.

- [ ] **Step 1: Write the failing tests**

`resolve.test.ts`:

```ts
test('barbarian rage beats any monster once and leaves the weapon alone', () => {
  const weapon = { card: byId.get('D7')!, lastKill: 8, kills: 1 };
  let s = withRoom(start('barbarian'), ['S14', 'C14', 'C2', 'C3'], { weapon });
  s = play(s, 'S14', 'fireball');
  expect(s).toMatchObject({ health: 26, fireballs: 0, weapon, cleared: 1 });
  expect(s.stats).toMatchObject({ monstersBeaten: 1, damageTaken: 0, weaponKills: 0, fireballsUsed: 1 });
  expect(options(s, at(s, 'C14')).fireball).toBe(false);
  expect(() => play(s, 'C14', 'fireball')).toThrow();
});
```

`undo.test.ts`: `test('undo gives a used Rage back')`. With `g({ room: [C14, C2, C3, C4] }, 'barbarian')`, use `fireball` on card 0, then expect `s.undo!.fireballs` to be 1 and `s.undo!.room` to have 4 cards.

`twists.test.ts`: `test('Rage cannot hit the face-down card')`. Use the file's `run` helper for a Barbarian with `['darkness']` and a room whose last card is a monster. Expect `options(s, 3).fireball` to be false and `resolve(s, 3, 'fireball')` to throw.

`storage.test.ts`: `test('a Barbarian saved before Rage finishes without it')`. Save a Barbarian run with `fireballs: 0` and a monster at `room[0]`, load it, and expect `fireballs` 0 and `options(run, 0).fireball` false.

`hero-text.test.ts`, replacing the Barbarian's line in the tile test:

```ts
expect(barbarian.blurb).toBe(`${barbarian.startHealth} health, never flees; Rage ×${barbarian.fireballs} beats any monster`);
expect(barbarian.fireballMax).toBe(14);
```

`new-heroes-ui.test.ts`: `['Barbarian', 'Easy']`.

- [ ] **Step 2:** `npx vitest run tests/rules/resolve.test.ts tests/rules/undo.test.ts tests/rules/twists.test.ts tests/storage.test.ts tests/ui/hero-text.test.ts tests/ui/new-heroes-ui.test.ts`. Expected: the Rage, undo, blurb and label tests fail. The Darkness and saved-run tests already pass; they guard against regressions.
- [ ] **Step 3: Change `heroes.ts`.** Add `charge` to `Hero` (comment: what the hero calls a Fireball charge) and `base`. Give the Barbarian `fireballs: 1`, `fireballMax: 14`, `charge: 'Rage'`, `difficulty: 'Easy'`, and the blurb `26 health, never flees; Rage ×1 beats any monster`.
- [ ] **Step 4:** Run the same command, then `npx vitest run tests/rules`. Expected: PASS, including the solver agreement test for `barbarian` and `every daily from 3 days ahead replays its saved winning line`. The planning simulation replayed all 91 Barbarian lines with these numbers, and all won.
- [ ] **Step 5: Commit** `feat: the Barbarian's Rage beats any monster once per run`

---

### Task 2: What the player sees and hears

**Files:** Modify `src/ui/dungeon.ts` (`describe`, `effectsFor`, `chooser`, the header), `src/ui/end.ts` (`statRows`), `src/ui/howto.ts`, `src/ui/controls.ts` (`controlsHelp`). Test: `tests/ui/dungeon.test.ts`, `effects.test.ts`, `end.test.ts`, `hero-text.test.ts`, `controls.test.ts`.

**Interfaces:**
- Consumes: `Hero.charge` from Task 1.

- [ ] **Step 1: Write the failing tests**

`dungeon.test.ts`:

```ts
test('the Barbarian is offered Rage while the charge lasts, then fights on tap', () => {
  show({ room: cards(['C14', 'C9', 'C3', 'C4']) }, 'barbarian');
  expect(root().textContent).toContain('Barbarian · Rage ×1');
  cardBtn('C14').click();
  expect(button('Fireball')).toBeUndefined();
  button('Rage')!.click();
  expect(document.getElementById('announce')!.textContent).toContain('Rage destroyed the Dragon. 26 of 26 health.');
  expect(root().textContent).toContain('Barbarian · Rage ×0');
  cardBtn('C9').click();
  expect(getState()!.health).toBe(17);
});
test('a Barbarian saved before Rage fights on tap', () => {
  show({ room: cards(['C9', 'C2', 'C3', 'C4']), fireballs: 0 }, 'barbarian');
  cardBtn('C9').click();
  expect(getState()!.health).toBe(17);
});
```

`effects.test.ts`, in "each kind of move has its effect": `expect(heard(state(monster(14), 'barbarian'), 'fireball')).toEqual(['slash']);`

`end.test.ts`, at the end of "stat rows read like the mockup":

```ts
expect(statRows({ ...mage, hero: 'barbarian' })[0]).toEqual(['Monsters beaten', '1 · 7 strength · biggest Skeleton 7 · Rage used']);
```

`hero-text.test.ts`, replacing the Barbarian's line in the How to play test:

```ts
`Barbarian: starts with ${barbarian.startHealth} health and can never flee. Once per run, Rage beats any monster without damage.`,
```

`controls.test.ts`: `test('M uses the Barbarian\'s Rage')`, set up like "W, B and M choose how to fight": with `C14` in the first place, press `1` then `m`, and expect `fireballs` 0 and `health` 26. Also expect How to play to contain `W, B, M: fight with the weapon, bare hands, or Fireball or Rage, when asked.`

- [ ] **Step 2:** `npx vitest run tests/ui`. Expected: the new assertions fail, except the saved run and the `M` key, which already work.
- [ ] **Step 3: Implement.** Replace the fixed word with `HEROES[s.hero].charge` in the header, the button and `describe`. In `effectsFor`, a `fireball` move by a hero whose charge is `'Rage'` gives `'slash'`. In `statRows`, that hero gets `Rage used` instead of the count. Use the exact How to play and keyboard texts from the tests.
- [ ] **Step 4:** `npm run check`, then `npm run build`. Expected: all pass, with every existing Mage assertion unedited.
- [ ] **Step 5: Look at it** at 360x740 in all three themes: the Barbarian's pick tile, the dungeon header, the fight choice with and without a weapon, How to play. If the tile's text makes its row clearly taller than the others, shorten it to `26 health, never flees; 1 Rage kills any`, and update the blurb test and the spec. Keep the pictures for the pull request.
- [ ] **Step 6: Commit** `feat: name Rage on every screen`

---

### Task 3: Documents, release and pull request

**Files:** Modify `src/changelog.ts`, `README.md`, `docs/HANDOVER.md`, `docs/FUTURE.md`, the main design, the new-heroes design, the Rage design and this plan.

- [ ] **Step 1:** Merge `origin/main` into the branch. Then run `git grep -n "Fireball" -- src`: if "Could I have won?" (branch `winning-run`) has landed, its steps must also say Rage for the Barbarian. Give that text a test.
- [ ] **Step 2: Release.** Add the next free version (1.20 unless `main` has taken it), dated the merge day, titled `The Barbarian's Rage`:
  - `Once per run, the Barbarian can use Rage to beat any monster without taking damage.`
  - `A Barbarian run you already started finishes without it.`
- [ ] **Step 3: Documents**
  - README heroes table: `| Barbarian | Easy | Starts with 26 health instead of 20 and can never flee, but Rage beats any one monster per run |`
  - Main design, heroes table: `| Barbarian | 26 | **Unbowed:** can never flee. **Rage, 1 per run:** beat any monster, no damage. Does not touch the weapon |`
  - New-heroes design, Difficulty labels: the Barbarian is Easy since Rage; 63% of decks winnable, measured with a smaller solver budget than the others.
  - `FUTURE.md`, Endless, Data and constraints: Rage's limit is 14 in `heroes.ts`, so it must be lifted once monsters grow past 14.
  - Handover: add Rage to what has shipped. Rage design and this plan: `Status: done`.
  - `docs/screenshots/` needs nothing: all three pictures show the Mage.
- [ ] **Step 4:** `npm run check` and `npm run build`. Commit `docs: release the Barbarian's Rage` and push.
- [ ] **Step 5:** Get the whole branch reviewed once by a fresh reviewer, and fix what it finds.
- [ ] **Step 6:** Open the pull request with the screenshots from Task 2 attached. Say in it that it must not merge before 2026-12-25.
- [ ] **Step 7:** From 2026-12-25 to 2026-12-27, with CI green, squash-merge. Then tag the merged commit and push the tag: `git tag -a v<version> -m "The Barbarian's Rage"`.
