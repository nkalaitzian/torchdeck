# Twists: Darkness and The current - design

Addition to the approved Torchdeck design (`2026-12-21-torchdeck-design.md`). Approach and rules approved by the owner on 2026-12-22.

## Intent

Two optional rule changes that make a Free Run harder or stranger, with any hero and any seed.

## Approaches

- **A. Switches on the Free Run hero pick (chosen by the owner).** Usable alone or together; dailies are untouched.
- B. Twisted dailies: more of an event, but the solver must learn both rules and future days must be regenerated. Still possible later.
- C. A hero per twist: least interface, but a twist could not be combined with a favourite hero.

## Rules

- **Darkness:** one card per room is face down and can't be played. It flips once another card of the room is played.
  - It is always the last card dealt, so it is never the leftover the player already knows, and a seed gives everyone the same dark cards. A room of one card has none.
  - Fleeing is allowed without seeing it.
  - There is no Undo: taking back the first card would be a free look at the dark one.
- **The current:** rooms can be fled any number of times in a row, for 2 health each.
  - Still only before playing a card, and never the last room. At 2 health or less, Flee is blocked, so fleeing never kills.
  - The Barbarian never flees, so the switch is off for that hero. The Rogue may still flee after one card.
  - The health paid counts as damage taken on the end screen. *(Builder's call.)*

## Where it shows

- **Hero pick (Free Run only):** two switches under the heroes, both off by default.
- **Dungeon:** a "?" card for the dark one; tapping it says why it can't be played. The Flee button reads "Flee −2".
- **End screen, share image, share line, Continue run:** name the run's twists.
- **How to play:** a Twists section.

## Data

- `GameState.twists` lists the run's twists in a fixed order; saved runs without it have none. Restart and Play again keep them.
- Twisted runs have their own bests, per seed and hero and per hero: the usual key plus `:darkness`, `:current` or `:darkness+current`. Existing bests keep their keys.
- The solver doesn't know the twists and refuses a twisted run. Dailies never have one, so "always winnable" is unaffected; a twisted Free Run may be unwinnable, as any Free Run may. The heroes' difficulty labels are for runs without twists.
