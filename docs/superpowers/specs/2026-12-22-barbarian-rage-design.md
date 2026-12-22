# Barbarian's Rage - design

Change to the Barbarian in the main design (`2026-12-21-torchdeck-design.md`, Heroes). Approved by the owner on 2026-12-22. Status: done.

## Intent

The Barbarian is the only hero with no way out of a bad room: they can't flee, and extra health only delays the end. Rage gives them an answer that fits the hero. It started as a fix for [Endless](../../FUTURE.md#14-endless), and the owner wants it in every mode.

## The rule

| | Today | New |
|---|---|---|
| Health | 26 | 26 |
| Fleeing | Never | Never |
| Rage | none | **1 per run:** beat any monster, whatever its strength, without damage |

- It counts as playing that card, and as beating the monster in the stats. It doesn't touch the weapon or its last kill.
- It works in dailies, Free Runs and with Darkness. A face-down card can't be fought, with Rage or otherwise.
- Undo gives the charge back, like a Fireball.
- Endless, when it is built, gives 4 charges per shuffle instead.

## Goals

- One rule in every mode; only the number of charges differs.
- Every published daily stays exactly as it is, and winnable.

## Non-goals

- Endless itself, and any other hero.
- A new kind of move in the engine: Rage is a Fireball without the limit of 7.

## Anti-goals

- Cutting health to balance it. Every saved winning run drops to 1 or 2 health at some point, so 22 health already breaks all 91 Barbarian dailies.
- Changing `dailies.json`, seeds or challenge links.

## Approaches

Measured on random decks. "Winnable" is the solver's share of 375 to 380 decks (110 for Rage 4) with a budget of 250,000 steps; the careful bot can't see the deck and played 2,000.

| Version | Winnable | Careful bot wins | Dailies |
|---|---|---|---|
| Today | 40% | 8% | |
| **26 health, Rage 1, any monster (chosen)** | 63% | 26% | unchanged |
| 26 health, Rage 1, monsters up to 10 | 56% | 12% | unchanged |
| 20 health, Rage 1 | 50% | 13% | all 91 saved solutions break |
| 26 health, Rage 4 | 92% | 88% | unchanged |

The owner chose "any monster" (2026-12-22). It makes the Barbarian the easiest hero. That is close to the 65% at which the first Paladin and Warlock were turned down, and accepted here because the rule is simple and no daily changes.

## Design

### Rules

- In `heroes.ts` the Barbarian gets `fireballs: 1`, `fireballMax: 14` and `difficulty: 'Easy'`.
- `Hero` gains one field, the charge's name: `'Fireball'` in `base`, `'Rage'` for the Barbarian. The screens read it instead of the fixed word.
- `game.ts` and `solver.ts` need no change: both already read charges and their limit from the hero. The move stays `fireball` in code, because saved winning lines store it.

### Screens

| Where | Text |
|---|---|
| Hero pick | `26 health, can't flee; Rage: 1 free kill`, labelled Easy |
| Dungeon header | `Barbarian · Rage ×1` |
| Fight choice | A **Rage** button, where the Mage has Fireball |
| Spoken after a move | `Rage destroyed the Dragon.` |
| End screen, Monsters beaten | `Rage used` instead of `1 fireball` |
| How to play | `Barbarian: starts with 26 health and can never flee. Once per run, Rage beats any monster without damage.` |
| Keyboard help | `W, B, M: fight with the weapon, bare hands, or Fireball or Rage, when asked.` |

- While the charge is left, tapping a monster without a weapon now asks how to fight. Today the Barbarian fights at once.
- `M` and the controller work unchanged, since they press the same button.
- Sound: Rage plays the existing weapon sound, not the fire one.

### Existing players

- A Barbarian run saved before the update has no charge and finishes under the old rule.
- Old bests stay. New ones will be easier to beat.
- **When to release:** a daily shouldn't change rules on its own day. The Barbarian has 2026-12-23 and 2026-12-29, so merge from 2026-12-25 to 2026-12-27. If that is missed, use the next gap in `dailies.json`.

### Documents

Update the heroes table in the main design and README, the difficulty note in the new-heroes design, and `docs/screenshots/` if a picture shows the Barbarian. Add a release to `src/changelog.ts`.

## My calls, open to correction

The spoken and end-screen wording, the sound, the pick-screen text, keeping `M` as the key, and the release window.

## Done when

- [ ] Tests cover: Rage on an Ace, the charge running out, the weapon untouched, Undo, a face-down card, a run saved before the update, and every text above.
- [ ] The solver agrees with the engine for the Barbarian, and all 91 saved Barbarian solutions still win.
- [ ] The Mage's texts and sound are unchanged.
- [ ] The hero pick and the fight choice look right at 360x740 in all three themes.
