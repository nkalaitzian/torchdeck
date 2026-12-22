# New heroes: Paladin, Rogue, Ranger, Warlock - design

Change to the approved Torchdeck design (`2026-12-21-torchdeck-design.md`, Heroes) and to the winnable dailies (`2026-12-22-winnable-dailies-design.md`). Approved by the owner on 2026-12-22.

## Intent

More variety: four new heroes, each bending one rule that no other hero touches. The owner's bar: a class only goes in if it has a rule of its own; Monk and Druid were dropped for that reason (Monk overlapped Paladin; Druid was untested pacing). The new heroes also join the Daily Dungeon rotation.

## Goals

- Four new heroes, playable in Free Run and in dailies:

| Hero | Rule it bends | Rule | Pick-screen blurb |
|---|---|---|---|
| Paladin | Damage | The first monster fought in each room deals 1 less (not below 0), whatever it's fought with | "First fight each room −1" |
| Rogue | Fleeing | May flee after playing one card of a room (not only an untouched room), and may flee two rooms in a row (not three) | "Flee after a card, twice in a row" |
| Ranger | What you can see | Always sees the next card of the deck | "Sees the next card" |
| Warlock | Healing | Starts with 16 health (max 16); the first monster beaten in each room heals 1, up to max | "16 health; first kill each room heals 1" |

- New-hero dailies inserted into the existing table, alternating with current days, without removing any current entry.
- Every new daily proven winnable, like the current ones.

## Non-goals

- Monk, Druid, or any other class.
- Changing the current four heroes.
- Hero unlocks or progression.

## Anti-goals

- Changing any daily that may already have been played (any date less than 3 days after the day the insert runs).
- Changing any existing deck or hero: current entries move to later dates with their code, hero and winning line unchanged.
- Changing the failsafe (`derivedHero`, `% 4` over the first four heroes) or anything in `seed.ts` except appending to `HERO_ORDER`.

## Constraints

- Every rule lives in two places: the engine (`src/rules/game.ts`) and the solver's compact copy (`src/rules/solver.ts`). The replay tests prove they agree.
- Saved runs from before this change must still load (`loadRun` fills defaults for new state fields; `GameState` stays `v: 1`).
- The pick screen must work at 360x740 with 8 heroes (scrolling is acceptable).
- Each new hero gets its own text colour in all three themes, at least 4.5:1 contrast, distinct from the other heroes, from health green and from the cards-left yellow-to-red.

## Approaches considered

There is one sensible way, so this is the design rather than a choice:

- Rules: one new field per hero in `Hero` (as the current four do), implemented in the engine and the solver. A generic "effects" system was considered and dropped: four fixed rules don't need it.
- Dailies: interleave the new days into the existing table by shifting dates (owner's choice: alternate old and new days). The alternative, re-rolling the whole future table with an 8-hero rotation, would throw away proven entries the owner asked to keep.

## Design

### Heroes

- `HeroId` and `HERO_ORDER` gain `'paladin' | 'rogue' | 'ranger' | 'warlock'`, appended after the current four in that order (so `derivedHero`'s `% 4` and the existing table are untouched).
- `Hero` gains fields, defaulting off in `base`: `firstFightReduction: number` (Paladin 1), `fleeAfterOne: boolean` and `maxFleeStreak: number` (Rogue true, 2; everyone else false, 1), `seesNext: boolean` (Ranger), `firstKillHeal: number` (Warlock 1, with `startHealth: 16`).
- Each hero's `blurb` from the table above (the unused `ability` text was removed on 2026-12-22) (the builder may polish wording; the blurb must fit a tile).

### Engine rules (`game.ts`)

- **Paladin:** state tracks whether a monster has been fought in the current room (reset when a room is dealt). The first monster resolved in a room by any method deals `max(0, damage − 1)`; a Fireball deals 0 anyway.
- **Rogue:** state tracks the flee streak (consecutive flees with no completed room). Rogue may flee when `resolvedInRoom <= 1` and the streak is below 2; the others when `resolvedInRoom === 0` and the streak is 0 (today's rule). Fleeing after one card sends the 3 untouched cards to the bottom of the deck in room order; the played card stays played. Completing a room resets the streak. The final room can never be fled. This also guarantees the run always progresses (two flees at most, then a room must be completed).
- **Ranger:** no rule change; the dungeon shows the deck's top card.
- **Warlock:** after the first monster beaten in a room (health still above 0), heal `firstKillHeal` up to max; later kills in that room heal nothing. Counts in the `healed` stat.
- Flee reasons shown above the Flee button update to match ("You fled twice! Clear this room to flee again", "Room already started" when more than one card is played, etc.).

### Solver (`solver.ts`)

Mirrors each rule exactly, with the new state fields in its memo key. The existing "health dominance" stays sound (more health is never worse for any of the four).

### UI

- **Pick screen:** 8 tiles in the existing 2-column grid; the page scrolls if needed.
- **Dungeon header:** Paladin shows "Shield ready" until the first fight of the room (like Mage's "Fireball ×N"); Ranger shows "Next: <card name> <value>" (or nothing in the final room); the Rogue's Flee button follows the new rule.
- **Colours:** four new `--paladin`, `--rogue`, `--ranger`, `--warlock` variables per theme, used by `hero-*` classes and the share card.
- **How to play:** the Heroes list adds the four rules. "Play it with a real deck" needs no change.

### Dailies: inserting the new heroes

A one-off generator mode, `npm run dailies -- --insert-heroes`:

1. `from` = 3 days after the day it runs. Every entry before `from` stays exactly where it is.
2. The entries from `from` on (code, hero and winning line) are laid out again on alternating dates: the first existing entry on `from`, a new-hero day on `from + 1`, the next existing entry on `from + 2`, and so on, until every existing entry has been placed. The order of existing entries never changes.
3. The new-hero days cycle Paladin, Rogue, Ranger, Warlock. Each is solved like any daily, but from its own candidates, `daily:<date>:<hero>`, then `#1`, `#2` ..., skipping any code already in the table, and takes the first one proven winnable with that hero.

*Builder's call (no repeated decks):* the moved entries came from the `daily:<date>` candidates, so new days use different candidate strings and skip used codes. A test requires every code in the table to be unique.
4. The table ends about two years out instead of one. Nothing is deleted.

After the insert, normal runs of `npm run dailies` append new dates with a hero from all 8 (`HERO_ORDER[hash32('hero:' + date) % 8]`, a new generator-only function; the failsafe `derivedHero` keeps `% 4`).

*Builder's call (`--redo-from` after the insert):* a re-solved date keeps the hero it has in the table and only gets a new code and line, so the alternation and every existing hero survive a rules change. Dates beyond the table get the 8-hero rotation.

The insert's `from` date is recorded as a constant (`HEROES_INSERTED_FROM`) next to the generator. Tests on the real table: dates before it keep the original rotation (the current "first year" test, narrowed); from it on, dates alternate between one of the first four heroes and the Paladin, Rogue, Ranger, Warlock cycle.

Tests: the interleave is a pure function tested with a fake solver (entries before `from` unchanged, existing entries in order with their data, alternation, new heroes cycling). The existing replay test then proves every moved and new daily from 3 days ahead.

### Balance check

Before the dailies are generated, measure with the solver what share of random decks each of the 8 heroes can win (a few hundred decks each), and report the numbers in the PR.

*Builder's call (threshold):* the rules ship as approved unless a new hero's share falls more than 15 percentage points outside the current four's lowest-to-highest range. In that case the build stops before generating dailies and asks the owner, with the numbers. Ranger is a known exception: its power is information, and the solver already sees every card, so the solver rates it like a 20-health hero with no ability. Its number is reported, not tuned.

### Docs

`AGENTS.md`, `docs/HANDOVER.md` and the main design's Heroes section list the eight heroes; the winnable-dailies design notes the insert and the 8-hero rotation for appended dates.

## Left to the builder

- Names of the new state fields and how `loadRun` defaults them.
- Exact colours (within the constraints above).
- Wording of abilities, blurbs and flee reasons.
- The balance measurement's sample size, and whether a number needs tuning (reported in the PR).

## Balance outcome (owner's decision, 2026-12-22)

Measured on 150 random decks each (share the solver proved winnable, budget 1M): Knight 45%, Barbarian 39%, Mage 29%, Cleric 17%. As first designed, Paladin (−2) and Warlock (heal every kill) were both 65%, past the stop line. The owner chose Paladin −1 (37%) and a Warlock that heals only for the first monster beaten in each room (43%). Rogue and Ranger 19%. These are lower bounds: a deck the solver can't prove in time counts as a loss.

## Difficulty labels (owner's request, 2026-12-22)

Each pick-screen tile shows Easy, Medium or Hard, from the balance shares above: Easy 40% and up (Knight, Warlock), Medium 25–40% (Barbarian, Paladin, Mage), Hard below 25% (Rogue, Ranger, Cleric). Rogue and Ranger are measured as a plain hero by the solver (it sees every card and rarely needs the extra flees), so their label may overstate them for people.

The Barbarian is Easy since [Rage](2026-12-22-barbarian-rage-design.md): 63% of decks winnable, measured with a smaller solver budget (250,000 steps) than the shares above.
