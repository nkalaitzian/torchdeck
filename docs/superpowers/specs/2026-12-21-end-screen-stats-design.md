# End screen: killer card and run stats - design

Small change to the approved Torchdeck design (`2026-12-21-torchdeck-design.md`, Screens 4). Approved by the owner on 2026-12-21; mockup: `docs/mockups/end-screen.html`.

## Intent

The current end screen repeats itself ("You fell" over "fell at 16/44") and leaves the middle empty. The owner wants the middle to show what happened: the card that killed you, and stats on both sides of the fight (damage taken and monsters beaten), plus healing and weapon use.

## Goals

- No repeated wording between the title and the score.
- On death, show the killing card as a real card face in the middle.
- Show run stats: damage taken, monsters beaten, weapon use, healing.
- Stats are counted as you play and saved with the run, so a reload mid-run keeps them.

## Non-goals

- Lifetime or per-hero stat history (only this run's stats).
- Stats in the share line (it stays as specified).
- A move log or replay.

## Anti-goals

- Anything that changes the seed contract (code format, hash, PRNG, shuffle, daily derivations).
- Breaking a run saved before this change: it must still load and finish.

## Approaches

- **A. Count stats as you play (chosen by the owner).** A `stats` block in the saved run, updated by `resolve` and `flee`. Small, testable per rule, survives reloads. A stat added later can't be back-filled for old runs.
- **B. Record every move, compute stats at the end.** Rejected: more code and a bigger save for future flexibility nobody asked for.
- **C. Count in the UI only.** Rejected: lost on reload, untestable.

## Design

### Engine (`src/rules/game.ts`)

`GameState` gains (still `v: 1`):

- `killedBy: { card: Card; damage: number } | null` - the monster whose hit took health to 0 or below, and the health that hit took (after any weapon).
- `stats: RunStats`:

| Field | Counts |
|-------|--------|
| `damageTaken` | total health lost to monsters |
| `biggestHit` | `{ card, damage } \| null`, largest single loss |
| `roomsPlayed` | rooms in which at least one card was resolved (for the per-room average) |
| `monstersBeaten` | monsters resolved without dying, any method |
| `strengthBeaten` | sum of their values |
| `biggestBeaten` | `Card \| null`, highest-value monster beaten |
| `weaponKills` | monsters beaten with a weapon |
| `damageBlocked` | total damage weapons absorbed (`min(monster, weapon)`) |
| `bestWeapon` | `{ card, kills } \| null`, the weapon with the most kills |
| `healed` | health actually restored (after the cap) |
| `potionsWasted` | potions that restored nothing (second/third in a room, or at full health) |
| `fled` | rooms fled |
| `fireballsUsed` | Mage fireballs cast, or the Barbarian's Rage |

A monster that kills you is not "beaten". Fireball kills count as beaten, not as weapon kills.

Old saved runs without `stats` or `killedBy` load with zeroed stats and `killedBy: null` (filled in `loadRun`).

### End screen (`src/ui/end.ts`)

- Title: "Victory" or "You fell". Score line under it: "6 HP left" on a win, "16 / 44 cards cleared" on a death. The best line uses the same wording.
- Middle, on death: the killing card drawn with the dungeon's card face (not a button), captioned "Slain by the Ogre · took 13". On a win, or for an old run without `killedBy`: no card; the stats take the space.
- Stats block, four rows, each hidden when it has nothing to say (e.g. no weapon ever equipped):
  - **Damage taken:** `38 total · biggest 13 (Ogre) · 7.6 per room`
  - **Monsters beaten:** `9 · 61 strength · biggest Troll 12`
  - **Weapon:** `5 kills · 23 blocked · Mace 3 kills`
  - **Healing:** `18 healed · 1 potion wasted`
  - Mage only: fireballs used (the Barbarian: "Rage used") is appended to Monsters beaten; flees go on Damage taken (`· fled 2`).
- Seed row and Copy share stay; Play again, New run, Home stay at the bottom.

```
        Free Run · Cleric
            You fell
       16 / 44 cards cleared
  Best with this seed and hero: 16 / 44 cards cleared

            ┌──────┐
            │ K    │
            │  ♠   │   Slain by the Ogre · took 13
            │ OGRE │
            └──────┘

  Damage taken     38 total · biggest 13 (Ogre) · 7.6 per room
  Monsters beaten  9 · 61 strength · biggest Troll 12
  Weapon           5 kills · 23 blocked · Mace 3 kills
  Healing          18 healed · 1 potion wasted

  Seed ZG7Q-TC12                      [Copy seed]
  [Copy share]
  [Play again]
  [New run]  [Home]
```

## Left to the builder

- Exact copy for each stat row and the "per room" rounding (one decimal).
- Card face size in the middle (smaller than the dungeon's), sharing the dungeon's card markup.
- Whether the page scrolls on very short phones (acceptable; 360x740 should fit).
