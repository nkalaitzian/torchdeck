# Endless - design

A third mode beside the Daily Dungeon and Free Run. Status: approved by the owner on 2026-12-22, the feat included.

## Intent

One run that lasts as long as you do, and grows stronger along the way. The point is to get through as many rooms as possible. The reasoning and the simulations behind the numbers are in [FUTURE.md, section 14](../../FUTURE.md#14-endless); where the two differ, this document wins.

## Goals

- A run that always ends, for every hero, and feels different from a normal run because you choose upgrades.
- A score anyone understands: rooms cleared.

## Non-goals

- Twists, a daily Endless, upgrades that carry over between runs, and other upgrades than the three below.

## Anti-goals

- Changing dailies, the streak, Free Run bests, existing seeds, links or saved runs.
- A second copy of the hero rules.

## Approaches

| Question | Options | Chosen |
|---|---|---|
| Where it lives | Its own button on Home, or a switch beside the twists on the Free Run screen (easy to miss, on a screen that is already full) | Own button (owner) |
| Saving | Its own save, or sharing the one save (simpler, but starting a Daily replaces the run) | Shared (owner) |
| Rules | A third mode in `game.ts`, or a separate engine (every hero rule would then live in three places) | Third mode (writer) |

## The rules

- Pick any hero and, if you like, a seed. The first deck is the seed's normal deck.
- There is no last room and no winning. The run ends at death.
- **After every 5 cleared rooms**, in this order:
  1. The player picks an upgrade.
  2. Every monster becomes 1 stronger than before, including the one left in the room.
  3. The deck is rebuilt from all 44 cards except the leftover card and the weapon in hand, and shuffled.
  4. Fireballs and Rage refill: 2 for the Mage, 4 for the Barbarian.
  5. The next room is dealt around the leftover card.
- The player picks before seeing the new room.
- Fled rooms go to the bottom of the deck, as always, and don't count as cleared.

| Upgrade | Each pick | Maximum |
|---|---|---|
| Health | +2 maximum health, and heal 2 | +10 |
| Flee | One more room in a row may be fled | 2 in a row |
| Armor | 1 less damage from the first monster fought in each room | 3 less |

- A hero's own rule counts toward the maximum. The Paladin starts at 1 armor. The Rogue already has 2 flees and the Barbarian never flees, so neither is offered Flee.
- An upgrade at its maximum is not offered. When all are full, the screen only offers Continue.
- The Barbarian starts with 4 Rage, not 1. Rage beats a monster of any strength.
- Fireball's limit of 7 and the weapon rule use the grown strength. The weapon's last kill keeps the number it had.

## Scoring

- **Score:** rooms cleared. The room you die in doesn't count.
- **Best:** one per hero. Between equal scores nothing changes.
- **Leaving counts too** *(writer's call)*: abandoning, restarting or replacing an Endless run still saves its rooms as a best if they beat the old one. The score can only go up during a run, so there is nothing to cheat. Feats still need the run to end by death.

## Screens

**Home.** Free Run and Endless share a row, so Home gets no taller.

```
┌────────────────┐┌────────────────┐
│ 🎲 Free Run    ││ ♾ Endless      │
│ Any hero, deck ││ Best: 37 rooms │   "How far can you get?" before the first run
└────────────────┘└────────────────┘
```

The best is over all heroes. Continue run reads `Endless · Knight · Room 23 · 18 HP`.

**Saved runs** *(owner's decision, 2026-12-23)*. Endless has its own save; dailies and Free Runs share the other. Starting or ending one never touches the other. Home shows a Continue card for each, and opening the game goes straight to a run only when there is just one.

**Hero pick.** Titled Endless, with `How many rooms can you survive?` below. No twists and no Easy/Medium/Hard labels, since those were measured on normal runs. Each tile shows `Best: 37 rooms`. The Barbarian's text says `26 health, can't flee; Rage: 4 free kills`.

**Dungeon.** `Endless` where Free Run says `Free`, and one extra line under health:

```
18 / 24 health · 31 cards left
Room 23 · shuffle after 3 rooms · Armor 2
```

- Armor is named only once there is some.
- A grown monster shows its strength as a number, never a letter, and keeps its own name with the growth beside it: a Goblin (9) after two shuffles shows `11` and `Goblin +2`. Screen readers hear "Monster, Goblin, 11".
- The deck view shows the grown strengths. Its note reads `Greyed cards come back at the next shuffle.`

**Upgrade.** It takes the whole screen, so the next room stays unknown.

```
        15 rooms cleared
     1 deck's worth cleared!

 The deck is shuffled again, and every
 monster gets 1 stronger: +3 in all.

 [ Health   24 → 26, and heal 2          ]
 [ Flee     1 → 2 rooms in a row         ]
 [ Armor    1 → 2 less from the first    ]
 [          monster in each room         ]

            Save & Exit
```

- The middle line is the milestone: another 44 cards cleared. That falls on every third shuffle: rooms 15, 30, 45 and so on.
- One tap picks and carries on. There is no undo.

**End screen and share image.** `37 rooms` as the score, `Best with this hero`, and one more row of stats: `Upgrades: +6 health · +1 flee · 2 armor`. More than one Rage reads `Rage ×5`. The share line reads `Torchdeck Endless · Knight · 37 rooms · 7K3Q-92XM`.

**Replacing a run.** When an Endless run is saved and another one is started: `Replace your Endless run? You're in room 23. The 22 rooms you cleared still count.` Restart and Abandon say the same about the rooms.

**How to play** gets an Endless section. The Feats page no longer says that only dailies and Free Runs count.

## Feat

**Bottomless** *(approved)*: `Clear 30 rooms in one Endless run`. That is two decks' worth, as the owner suggested. In the simulation somewhat under half of the sloppy runs got that far. Of the others only Giant slayer can be earned here, and it must mean a real Ace, not a weaker monster grown to 14.

## For the builder

Facts about today's code that this design runs into:

- **No pile to save.** The deck is rebuilt from the full 44, so no card can get lost.
- **Rooms must be counted and saved.** `cleared / 3` is wrong: a Rogue can play one card of a room and then flee, so cleared cards aren't 3 per room.
- Count a room only when it is completed, so the room you die in is left out.
- The run needs new things saved: the rooms cleared and the upgrades taken (health, flee, armor). An upgrade is waiting while a room has 3 cards resolved and the next isn't dealt. While one waits, no card can be played and no room fled. A reload returns to the same choice.
- `canFlee` and `resolve` read `maxFleeStreak` and `firstFightReduction` from the hero. In Endless the upgrades are added. The "You fled twice!" message follows the total too.
- `cardName` and `cardFace` look things up by `value`. With growth they must use `rank`, which equals `value` in every other mode. `stats.acesSlain` checks `value === 14` and must check the rank.
- Rage's limit is `fireballMax: 14`: make it unlimited.
- **The shuffle is a new permanent contract**, beside the existing ones in `seed.ts`: take the cards in `buildDeck()` order, and shuffle them with the same Fisher-Yates driven by `mulberry32(hash32(code + ':shuffle:' + n))`, where `n` is the shuffle's number from 1. Pin it with a test. `shuffleDeck` doesn't change.
- **Challenge link:** `#seed=7K3Q92XM&hero=mage&mode=endless`, also permanent. A link without `mode` stays a Free Run. An unknown mode is a broken link.
- **Bests** are saved under `best:endless:<hero>`. Export, import and their counts must include them; today's import rejects results above 44 cards.
- The solver refuses Endless runs, as it refuses twists.
- Runs saved before this ships load as they do today.

Left to the builder: names in code, the upgrade screen's icons, sounds chosen from the existing ones, and spacing.

## Done when

- [ ] A run survives closing the game in the middle of a room and at an upgrade, and the waiting choice is the same.
- [ ] Tests cover: the shuffle's fixed order, all 44 cards present after a shuffle, the weapon in hand, a flee just before a shuffle, each maximum, and all eight heroes' starting values.
- [ ] Tests cover growth: the leftover card, the weapon rule, Fireball's limit, Rage on a monster above 14, names, and Giant slayer.
- [ ] Tests cover scoring: dying on each of a room's three cards, abandoning, restarting and replacing.
- [ ] Links, export and import work both ways, and every older link, save and export still works.
- [ ] A simulation of the finished code matches the earlier one: nobody survives 400 rooms, and typical runs last about 20 to 45 rooms for every hero.
- [ ] Home, the hero pick, the dungeon (also the Ranger, who has an extra line), the upgrade screen and the end screen look right at 360x740 in all three themes.
- [ ] Playing it by keyboard and by controller works, the upgrade screen included.
