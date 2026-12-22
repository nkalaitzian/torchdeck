# Torchdeck - future designs

Features we want but haven't built. Each section describes how the feature should behave. Nothing here is under way.

**To build one:** pick it, settle its open decisions, then follow "Add a feature" in [AGENTS.md](../AGENTS.md) (own spec, plan, branch). Tick it here when it ships and link its spec. Text marked *(proposal)* was filled in by the writer and is not yet an owner's decision.

## Checklist

In suggested build order. Each feature keeps its number, so references stay valid:

- [x] [7. Hero bests](#7-hero-bests) (shipped 2026-12-22)
- [x] [1. Daily streak and win record](#1-daily-streak-and-win-record) (shipped 2026-12-22)
- [x] [2. Export and import progress](#2-export-and-import-progress) (shipped 2026-12-22; phone check open)
- [x] [3. Challenge link](#3-challenge-link) (shipped 2026-12-22, v1.12)
- [x] [8. Deck view](#8-deck-view) (shipped 2026-12-22, v1.13)
- [x] [4. Guided first room](#4-guided-first-room) (shipped 2026-12-22, v1.14; replaced by the tutorial of v1.15, hints removed in v1.17)
- [x] [12. Bold flat colours](#12-bold-flat-colours) (shipped 2026-12-22)
- [x] [13. Card gallery](#13-card-gallery) (shipped 2026-12-22, v1.16)
- [x] [11. Keyboard and controller play](#11-keyboard-and-controller-play) (shipped 2026-12-22, v1.18; real controller check open)
- [x] [9. Feats](#9-feats) (shipped 2026-12-22, v1.19)
- [x] [5. Could I have won?](#5-could-i-have-won) (shipped 2026-12-22, v1.20)
- [x] [14. Endless](#14-endless) (shipped 2026-12-22, v1.22; upgrade sizes to be tuned by playtest)
- [ ] [6. Weekly twisted daily](#6-weekly-twisted-daily)

Parked: [10. Gauntlet](#10-gauntlet), replaced by Endless.

True for all of them: no server or accounts, works offline unless stated, the seed contract is untouched, and saved runs and bests from older versions still load.

---

## 1. Daily streak and win record

**Shipped 2026-12-22.** This section is its spec.

**Why:** a reason to come back tomorrow.

**What the player sees:** one line on Home's Daily card, e.g. `🔥 5-day streak · won 12 of 18`. It is hidden until the first daily is finished.

**Behaviour** *(proposal)*

- **Streak:** the number of days in a row with that day's daily finished, win or lose. An abandoned run doesn't count.
- Only a run **started on its own day** counts. One that ends after midnight still counts for the day it started. Playing a past daily never extends or repairs a streak.
- Before today's daily is finished, the streak shown runs up to yesterday; it only drops to 0 once a whole day has been missed. At 0 the line reads just `Won 12 of 18`.
- **Win record:** `won X of Y`, where Y is the dailies finished and X those whose best is a win. Late plays count, as they already do for bests. Several tries at one day count as one day.
- Free Runs never affect either number.
- The end screen shows the streak after a daily played on its day. The share image doesn't.

**Data and constraints**

- The win record needs nothing new: count the saved `best:daily:<date>` results.
- The streak needs a new saved list of dates finished on their day, and the run must remember that it was started on its day. "Play again" checks the date afresh.
- Bests saved before this ships don't say when they were set. Credit them all as on time, once, at the first launch; this can be generous to late plays but never takes a day away.

**Decisions**

- A loss keeps the streak alive (owner, 2026-12-22): the aim is to bring people back.

**Done when**

- [x] Tests cover: missed day, month and year change, finishing after midnight, late play, replay on the same day, old saves.
- [x] The line fits at 360 px in all three themes.

---

## 2. Export and import progress

**Shipped 2026-12-22.** This section is its spec.

**Why:** progress lives in one browser. Clearing its data or changing phone loses everything.

**What the player sees:** in Settings, a "Your progress" group with **Export** and **Import**. Shown only when Settings is opened from Home, so an import can't happen in the middle of a run *(proposal)*.

**What the file holds**

| Included | From |
|----------|------|
| Daily wins and losses: each day's best (won or lost, health left, cards cleared) | `best:daily:<date>` |
| Free Run bests: per hero, and per seed and hero, with twisted runs kept apart (owner's decision, 2026-12-22) | `best:hero:…`, `best:free:…` |
| Settings: theme, music choice, music and effects volume | `theme`, `sound` |
| Days finished on time, for the streak | `ontime` |

The game saves one best per day, not every attempt, so a day lost twice and then won is exported as a win. The run in progress is not included.

**Behaviour** *(proposal)*

- **Export** downloads a small readable JSON file, `torchdeck-progress-2026-12-24.json`, holding a format version. It contains nothing personal and is not uploaded anywhere.
- **Import** opens the file picker, checks the file, then asks before changing anything: "Add 18 daily and 7 Free Run results and replace your settings? Better results you already have are kept."
- **Results are merged, never lost:** where both sides have a result for the same day, hero or seed, the better one stays, by the game's normal ranking. Importing the same file twice changes nothing more.
- **Settings are replaced** by the file's and apply at once, without a reload.
- Afterwards it says what happened: "Imported: 22 new results, 3 better than yours." Hero bests aren't counted, since they repeat the Free Run results.
- A file that isn't a Torchdeck export, is damaged, or comes from a newer format changes **nothing** and says why. In a good file, single bad entries are left out, and the question says how many.

**Data and constraints**

- Treat the file as untrusted: accept only known fields, real dates from launch day to today, valid seeds, known heroes and twists, and values in range. Never copy keys from the file straight into storage, and show nothing from it as HTML.
- `storage.ts` stays the only file touching `localStorage`. If an import can't be saved in full, everything is put back and the player is told.

**Done when**

- [x] Export, clear the browser's data, import: Home, Past Dailies, Free Run bests and Settings are the same as before.
- [x] Tests cover: merge both ways, repeat import, wrong file, damaged file, newer version, bad dates, seeds, heroes and values, twisted bests, storage full.
- [ ] Export and import work in the installed app on iPhone and Android, which may handle downloads differently.

---

## 3. Challenge link

**Shipped 2026-12-22 (v1.12).** This section is its spec.

**Why:** a friend can play your deck with one tap instead of typing the seed from your share image.

**What the player sees:** a **Copy link** button on the end screen, with the same "Copied" message as Copy seed.

**Behaviour** *(proposal)*

- **From a Free Run:** the link opens the Free Run hero pick with seed, hero and twists filled in. The friend can still change them.
- **From a daily:** the link carries the date and opens that daily, today's or a past one, with its locked hero. The result counts toward that day's best as usual.
- A link never starts a run by itself: the player still taps "Enter the dungeon". A saved run stays until they confirm replacing it there, as today.
- A broken link, or a daily that hasn't opened yet where the friend lives, goes to Home with a short message.
- The link doesn't include the sender's score. The share image already shows it.

**Data and constraints**

- Put the details after `#` so they never reach a server and the offline page still opens: `…/torchdeck/#seed=7K3Q92XM&hero=mage&twists=darkness,current` or `…/torchdeck/#daily=2026-12-24`.
- Once links are out in chats the format is permanent, like seeds. Pinned in `tests/rules/link.test.ts`.
- Check the hero, twists and date against known values. A seed goes through the same parser as typed ones.
- Today the game reopens a saved run at launch; a link must take priority without deleting that run. Clear the `#` part once read, so a reload doesn't repeat it, and handle a link opened while the game is already open.
- On iPhone, links open in Safari, not the installed app, and the two keep separate progress.

**Decisions**

- Copy seed stays: it is still the way to use a seed with another hero. Copy link shares a row with Share, so the end screen is no taller.

**Done when**

- [x] The same deck, hero and twists open in a second browser, including offline once the game is installed.
- [x] The end screen still fits well at 360x740.

---

## 4. Guided first room

**Shipped 2026-12-22 (v1.14), removed in v1.17:** the owner chose the [tutorial](superpowers/specs/2026-12-22-tutorial-design.md) instead. Kept here as a record; nothing below is in the game any more.

**Why:** the rules are one long page, and the weapon rule is hard to learn by reading.

**What the player sees:** short hints, one at a time, in a small panel during their first run. They play a real run; since v1.15 there is a separate tutorial too.

**Behaviour** *(proposal)*

Each hint appears once, the first time it is useful:

| When | Hint (wording approved by the owner) |
|------|----------------------|
| First room | "Play 3 of these 4 cards. The last one stays for the next room." |
| First room, before a card is played, if the hero can flee | "Don't like this room? Flee, but not twice in a row." |
| First weapon equipped | "Your weapon takes its value off a monster's hit." |
| First weapon kill | "Now it only hits monsters below 9. Weaker with each kill!" |
| First potion | "Only the first potion in a room heals." |
| Second room | "Tap "cards left" to see the whole deck, and what you have already played." Show me opens the deck view. |
| Third room | "Your run is saved: walk away and resume whenever you like. The menu has Settings too." Show me opens the menu. |

- Hints never block a tap: playing on dismisses them, and so does **Got it**. **Skip hints** turns them all off. The part of the screen a hint is about gets a glowing ring and an arrow (since v1.15; see the [tutorial](superpowers/specs/2026-12-22-tutorial-design.md)).
- Wording follows the hero's own rule: the Knight's weapon also hits an equal monster, the Cleric's second potion heals half, the Rogue may flee twice.
- Anyone with a saved run or any best is not a new player and sees none. Importing results counts too.
- How to play gets a "Show hints again" button.

**Data and constraints**

- One new saved value: which hints have been seen.
- Hints are read out by screen readers through the existing `announce`, never cover the cards or the Flee button at 360x740, and respect reduced motion.
- Interface only: no rule changes in `src/rules/`.

**Decisions**

- The deck view and menu hints were added by the owner (2026-12-22).
- No hero is suggested for the first run: people can play the daily straight away.

**Done when**

- [ ] Someone who has never seen the game can explain the weapon rule after one run.
- [x] An existing player sees no hints after updating.

---

## 5. Could I have won?

**Shipped 2026-12-22, v1.20:** [spec](superpowers/specs/2026-12-22-winning-run-design.md).

**Why:** a loss feels fairer when you can see that the deck was beatable, and it teaches better play.

**What the player sees:** after a loss on a past daily, a **Show a winning run** button on the end screen, and on that day's page in Past Dailies.

**Behaviour** *(proposal)*

- Offered only **once the day is over**, so nobody can look up today's answer and then post a score.
- A warning comes first: "This shows how to beat this deck. Continue?"
- It then plays the deck from the first room, one step per tap, with Next, Back and Close. Each step names the move: "Fight the Goblin with the Mace: −2 health."
- It shows **one** winning run, not the best one, and says so. It starts from the beginning, not from where the player died.
- Watching never changes bests, streak or a saved run.
- Free Runs don't have it: their decks aren't checked and may be unwinnable.

**Data and constraints**

- **Reverses an earlier decision:** the [winnable dailies design](superpowers/specs/2026-12-22-winnable-dailies-design.md) lists "Showing the winning line to players" as a non-goal. Update it when this is built.
- Every daily in the table has a winning line, but only in `tests/fixtures/daily-solutions.json` (about 118 KB), which isn't part of the game. Ship the lines as a separate file fetched on request, so the game doesn't load slower. Offline without that file, say it needs a connection.
- That file would make future answers readable by anyone who looks. Acceptable: the solver and lines are already public on GitHub.
- A later rules change can break an old day's line. Replay the line through the real engine first, and hide the button if it no longer wins.

**Open decisions**

- [x] Confirm reversing the non-goal. Confirmed 2026-12-22.
- [x] Offer it after a win too? No.

**Done when**

- [x] Every step matches what the real engine does, for all eight heroes.
- [x] Today's daily never offers it.

---

## 6. Weekly twisted daily

**Why:** variety, and one day a week worth talking about.

**What the player sees:** every Saturday the Daily card names a twist, e.g. `Daily Dungeon #12 · Darkness`. The hero pick explains it before the run starts.

**Behaviour** *(proposal)*

- One twist per week, alternating Darkness and The current. When the day's hero is the Barbarian, who can't flee, it is always Darkness.
- The twist is locked, like the hero, and the same for everyone. Every twisted daily is still proven winnable.
- It counts toward the day's best and the streak like any other daily. Past Dailies marks these days and replays them with their twist.
- The share image and share line already name twists, so they need little or no change.

**Data and constraints**

- The largest and riskiest feature here. The solver refuses twisted runs today: it must learn both rules, and the test that checks it against the real engine must cover them.
- The solver knows the whole deck, so in Darkness "winnable" means a winning run exists, not that a player could have seen it coming. Expect those days to feel harder.
- Each twisted day needs a `twists` entry in `src/rules/dailies.json`. A date missing from the table falls back to no twist.
- **Never touch a day less than 3 days ahead, and leave every ordinary day as it is.** The table already runs to 2028-12-19, and `--redo-from` redoes every later day, so the generator needs a way to redo only the twisted ones.
- Solving The current may be much slower, because it allows fleeing again and again. Try the solver on a few dozen decks before committing to this feature.
- Update the "dailies never have a twist" notes in `twists.ts`, the [twists design](superpowers/specs/2026-12-22-twists-design.md), AGENTS.md and the handover.

**Open decisions**

- [ ] Which day? Suggested: Saturday.
- [ ] Ever both twists at once? Suggested: not at first.

**Done when**

- [ ] The solver and the engine agree on both twists, for every hero.
- [ ] CI replays a winning line for every twisted day, and a comparison shows no ordinary day changed.

---

## 7. Hero bests

**Shipped 2026-12-22.** This section is its spec.

**Why:** the game already saves your best for each hero but never shows it. Seeing the gaps is a reason to try all eight.

**What the player sees:** on the Free Run hero pick, each tile has a line like `Best: 14 HP` or `Best: 31/44`. A hero never finished shows `Best: —`.

**Behaviour** *(proposal)*

- The best is over every Free Run with that hero, whatever the seed. Dailies don't count, as today.
- The Barbarian can't play The current, so that tile ignores the switch.
- Twisted runs keep their own bests, so turning a twist switch on or off updates the tiles to match.
- The daily hero pick is unchanged: it is about the day's deck, not the hero.

**Data and constraints**

- Nothing new to save, and bests from before the update show at once.
- Wins use the same green as other results, and the tile's spoken name includes the best.

**Done when**

- [x] All eight tiles, the twists, the seed field and "Enter the dungeon" still work well at 360x740 in all three themes.
- [x] Tests cover: no best, a win, a loss, each twist choice.

---

## 8. Deck view

**Shipped 2026-12-22 (v1.13).** This section is its spec.

**Why:** planning around what is still to come is a big part of the game, and today you must memorise what has gone.

**What the player sees** *(owner's design, 2026-12-22)*: tapping "cards left" in the dungeon shows the **entire 44-card deck, with the cards already played greyed out**.

Sketch, with `·` standing for a greyed card:

```
31 cards left

♣  2  3  ·  5  6  7  ·  9 10  J  Q  ·  A
♠  2  ·  4  5  6  ·  8  9  ·  J  Q  K  A
♥  2  3  ·  5  6  ·  8  9  ·
♦  ·  3  4  5  ·  7  8  ·  ·
                                 [ Close ]
```

**Behaviour** *(proposal, except the design above)*

- Cards are sorted by suit and value, never in deck order, so the view gives nothing away about what comes next.
- **Greyed = played:** beaten monsters, used or wasted potions, and every weapon picked up, including the one in hand.
- **Not greyed = still to play:** cards in the deck, cards in the current room, and cards from rooms you fled. The number of bright cards always equals "cards left".
- Cards in the current room get no special mark. In Darkness the face-down card therefore looks like any other unplayed card, and the view can't reveal it.
- It opens as a sheet over the room, like the pause menu, and closes with Close, Escape or a tap outside. Looking costs nothing and changes nothing. Undo brings the card back to bright.
- Available with every hero and in every mode.

**Data and constraints**

- Nothing new to save: played cards are the full deck minus `deck` and `room`.
- "Cards left" must look tappable and be at least 44 px high. The small cards in the view are not buttons.
- Grey can't be the only sign: also dim and strike through the played cards, and give screen readers a summary per suit, e.g. "Clubs, 10 left: 2, 3, 5…".
- Nine cards to a row, 30 px wide on a 360 px screen: potions and weapons fill one row each, monsters take two.

**Done when**

- [x] Tests cover: start of a run, after a flee, after Undo, a replaced weapon, Darkness, the last room.
- [x] Greyed and bright cards are easy to tell apart in all three themes.

---

## 9. Feats

**Shipped 2026-12-22 (v1.19).** This section is its spec.

**Why:** goals beyond the score, and a reason to play differently.

**What the player sees:** a Feats screen, reached from Home, listing each feat as earned or not. A new one is announced on the end screen: "New feat: Never look back".

**Behaviour** *(proposal)*

First set, all visible from the start:

| Feat (draft name) | Goal |
|-------------------|------|
| First light | Win a run |
| Full party | Win with all eight heroes; shows progress, e.g. 3/8 |
| Never look back | Win without fleeing (not the Barbarian, who never can) |
| Giant slayer | Beat an Ace with a weapon, in a run you finish, won or lost |
| Untouched | Win with full health |
| Not a drop wasted | Win without wasting a potion |
| Into the dark | Win in Darkness |
| Against the current | Win in The current, having fled at least once |

- Earned when a run ends, in dailies and Free Runs alike. An abandoned run earns nothing.
- Once earned, a feat is never lost. Feats give no advantage in the game.

**Data and constraints**

- One new saved list of earned feats. Include it in the progress export (feature 2); an import adds feats and never removes any.
- Saved bests count for what they prove, also from before feats existed: First light, Full party (dailies count for that day's hero) and Into the dark. Against the current can't be proven, as a best doesn't say whether the player fled. The rest start from zero.
- Most goals can be read from the finished run. Giant slayer needs a new counter in the run's stats, and older saved runs must still load without it.

**Decisions**

- On Home it sits beside Past Dailies, so Home gets no taller.
- An id in `src/rules/feats.ts` is what is saved: names can change, ids can't.

**Done when**

- [x] Each feat has a test that earns it and one that just misses it.

---

## 10. Gauntlet

**Parked 2026-12-22 (owner):** [Endless](#14-endless) answers the same wish, with more choices. Kept as the fallback if Endless can't be balanced.

**Why:** a longer game for players who beat single decks.

**What the player sees:** a new mode. Clear a deck, carry on into the next one with what you have left, and see how many decks you survive.

**Behaviour** *(proposal)*

- Pick any hero and, if you like, a seed. One seed decides every deck of the gauntlet, so friends can compare.
- **Carried over:** health, and the weapon with its last kill.
- **Between decks:** heal 5, up to the hero's maximum, and refill the Mage's Fireballs. A short screen shows decks cleared and offers Continue or Save & Exit.
- It ends at death. **Score:** decks cleared, then cards cleared in the last deck, e.g. `2 decks + 17/44`.
- It has its own bests per hero. It never affects dailies, the streak or Free Run bests.
- No twists at first.

**Data and constraints**

- Deck 1 is the seed's normal deck. Later decks need a new fixed way to derive their code from the seed. It adds to the seed contract without changing it, and is itself permanent once shipped: pin it with tests.
- Decks aren't checked, so one may be unwinnable, as in Free Run.
- A saved run must remember the deck number and totals. The end screen, share image, share line, Continue run and progress export need to know the mode.

**Open decisions**

- [ ] How much healing between decks? 5 is a guess. Simulate or playtest first: if nearly everyone dies in deck 2, the mode isn't fun.
- [ ] Keep the weapon, or start each deck bare-handed? Suggested: keep it.

**Done when**

- [ ] A run survives closing the game, both in the middle of a deck and between two decks.
- [ ] Playtests regularly reach deck 2, and sometimes deck 3.

---

## 11. Keyboard and controller play

**Shipped 2026-12-22 (v1.18).** This section is its spec. Controller support was added by the owner on the same day.

**Why:** faster play on a computer, and play from the sofa.

**Keyboard**

| Key | Does |
|-----|------|
| `1` `2` `3` `4` | Play the card in that place: top left, top right, bottom left, bottom right |
| `W` / `B` / `M` | When asked how to fight: weapon, bare hands, Fireball (magic) or the Barbarian's Rage |
| `F` / `U` / `D` | Flee, Undo, deck view |
| `Esc` | Cancel the choice, close a sheet, go back, or open the menu |

- Keys are ignored while a sheet is open (except `Esc`), while typing, and when Ctrl, Alt or Cmd is held.
- Holding a key down plays one card, not several.
- On a layout without Latin letters, such as Greek, the place of the key counts.
- Settings has an on/off switch for the letters and numbers, saved and exported with the other settings.

**Controller** (standard layout, Xbox names)

| Button | Does |
|--------|------|
| D-pad, left stick | Move to the nearest item in that direction; changes a focused slider |
| Right stick | Scroll |
| A / B | Select / cancel, close or go back |
| X / Y / RB | Undo / deck view / flee |
| Menu | Open or close the menu |

- It works on every screen. The first press only shows where you are.
- Ignored while the window is in the background, and when the browser doesn't know the controller's layout.

**Both**

- They press the buttons on the screen, so sounds, spoken messages, blocked moves, the tutorial and the double-tap lock work as for a tap.
- The questions before restarting, abandoning or replacing a run are the game's own sheets, because a controller can't answer a browser dialog. Importing progress still uses one: it needs the browser's file picker anyway.
- The help and the switch are hidden on touch screens until a controller is used.
- A seed can't be typed with a controller.

**Done when**

- [x] A whole run can be played with these keys alone.
- [x] Tests cover: blocked moves, empty places, open sheets, held keys, the off switch.
- [ ] Tried with a real controller.

---

## 12. Bold flat colours

**Shipped 2026-12-22.** This section is its spec.

**Why:** Bold flat had red monsters, while red marks good cards in the other two themes (potions in both, weapons too in Parchment).

**Behaviour:** monsters are slate (`#56607f`), potions red (`#d63d50`), weapons stay gold. White text on both new colours has a contrast of at least 4.5:1. Nothing else in the theme changes.

---

## 13. Card gallery

**Shipped 2026-12-22 (v1.16).** This section is its spec.

**Why:** players can look at every card, and what it does, without starting a run.

**What the player sees** *(chosen by the owner from mockups)*: a Cards button beside Settings on Home opens a page with all 44 cards. Selecting one shows its name, type, value, what it does and one line of flavour text in a panel at the bottom.

**Behaviour**

- Cards are sorted by suit and value as in the [deck view](#8-deck-view), none greyed: no run is involved. The first card is selected when the page opens.
- The rules text states the basic rules, not the heroes' exceptions.
- Flavour text belongs to a name, so clubs and spades share theirs: 31 lines, in `src/ui/gallery.ts`.
- The deck view inside a run stays as it is.

**Data and constraints**

- Nothing to save, and no rule changes.
- Seven cards to a row, so each is at least 44 px on a 360 px screen. On a shorter screen the page scrolls under the panel.
- The selected card has a ring and is marked as pressed; its description is spoken through `announce`.

---

## 14. Endless

**Shipped 2026-12-22, v1.22:** see the [Endless design](superpowers/specs/2026-12-22-endless-design.md), which wins where the two differ.

**Why:** one run that lasts as long as you do, and grows stronger along the way.

**What the player sees:** a new mode, chosen over the [Gauntlet](#10-gauntlet). The deck never runs out: cards you clear go back into it. The point is to get through as many rooms as possible. Every few rooms you pick an upgrade.

**Behaviour** *(proposal, except the idea above, the three upgrades and the growing monsters, which are the owner's, 2026-12-22)*

- Pick any hero and, if you like, a seed. Rooms work as usual, but there is no last room and no winning: the run ends at death.
- **Cards come back:** a cleared card goes to a pile beside the deck. After every 5 cleared rooms the pile is shuffled into the deck. The weapon in hand stays out until it is replaced.
- **Monsters grow:** at each shuffle every monster gets 1 stronger, for the rest of the run, including the one left in the room. Potions and weapons stay as they are.
- **Fled rooms** go to the bottom of the deck as usual, so the next shuffle can bring them back early. They don't count as cleared.
- **Upgrades:** at each shuffle, a short screen offers Continue or Save & Exit and lets you pick one upgrade. Each has a maximum, and a full one is no longer offered:

| Upgrade | Each pick | Maximum |
|---------|-----------|---------|
| Health | +2 maximum health, and heal 2 | +10 |
| Flee | One more room in a row may be fled | 2 in a row |
| Armor | 1 less damage from the first monster fought in each room | 3 less |

- The hero's own rule counts toward the maximum: the Paladin starts at 1 armor, and the Rogue already has 2 flees. The Rogue and the Barbarian are therefore never offered Flee.
- The Mage's Fireballs refill at each shuffle. They still destroy only monsters of 7 or less, counted at their grown strength.
- **The Barbarian's Rage:** 4 charges, refilled at each shuffle. Each beats any monster, whatever its strength, without damage. In other modes they get 1 per run ([design](superpowers/specs/2026-12-22-barbarian-rage-design.md)). Upgrades never add charges.
- **Score:** rooms cleared, e.g. `37 rooms`. It has its own bests per hero, and never affects dailies, the streak or Free Run bests.
- **Milestone:** each time another 44 cards are cleared, about every 15 rooms, the game says so: "2 decks' worth cleared". It changes nothing in the run or the score.
- **Feat:** it gets one of its own (owner, 2026-12-22), e.g. clearing 2 decks' worth in one run. Of today's [feats](#9-feats) only Giant slayer can be earned here: the others need a win.
- No twists at first.

**Data and constraints**

- Flee and Armor already exist as hero numbers (`maxFleeStreak`, `firstFightReduction`), but the engine reads them from the hero. In this mode it must read them from the run, which also has to save the pile, rooms cleared and upgrades.
- The first deck is the seed's normal deck. Each later shuffle needs a fixed order derived from the seed and the shuffle's number. This adds to the seed contract without changing it, and is permanent once shipped: pin it with tests.
- Rage reaches monsters up to 14 (`fireballMax` in `heroes.ts`): lift that limit here, since monsters grow past it.
- A monster's strength is no longer fixed by its card: the card face, the fight and the deck view must all show the grown number, which goes past 14.
- Two players with the same seed start alike, but their decks differ after the first shuffle, because they cleared different cards.
- The engine treats an empty deck as the last room, so the shuffle must come before the deck runs dry. After 5 rooms 15 cards are out, so there is room to spare.
- The [deck view](#8-deck-view) greys the cards waiting for the next shuffle, and the dungeon shows how many rooms are left until then.
- The end screen, share image, share line, Continue run and progress export need to know the mode.

**Decisions**

- Upgrades last for one run (owner, 2026-12-22), so every score starts equal.
- Monsters get 1 stronger at each shuffle, and Flee stops at 2 in a row (owner, 2026-12-22, after the simulation below).
- Shuffle, growth and upgrade share one rhythm: every 5 rooms.
- The Barbarian gets 4 Rage charges per shuffle (owner, 2026-12-22), because they can't flee.

**Open decisions**

- [ ] Fine-tune by playtest: the size of each upgrade, and whether Flee is still the obvious first pick at a maximum of 2.

**Simulation, 2026-12-22**

Bots on the real rules engine, all eight heroes, 480 runs a row, stopped at 400 rooms, upgrades picked at random. "Careful" plays each room well; "sloppy" often misjudges.

| Version | Sloppy, median rooms | Careful, median rooms | Longest |
|---------|----------------------|-----------------------|---------|
| No growth, flee maximum 3 (first draft) | 400+ | 400+ | 400+ |
| No growth, no upgrades | 30 | 154 | 400+ |
| No growth, fleeing costs 2 health | 16 | 400+ | 400+ |
| Monsters +1 every 5 rooms, flee maximum 3 | 33 | 46 | 71 |
| **Monsters +1 every 5 rooms, flee maximum 2 (chosen)** | 27 | 41 | 66 |

- Without growth a player can dodge bad rooms forever, because fleeing is free and the deck never ends. A lower armor maximum didn't change that.
- Flee was much the strongest upgrade at a maximum of 3: sloppy runs taking it first reached 45 rooms, against 17 for Health first and 20 for Armor first.
- The Barbarian without Rage reached a median of 6 rooms (sloppy) and 8 (careful). Doubling the Health upgrade changed nothing, and a full heal at every shuffle gave only 8 and 11. With Rage 4 it was 23 to 28 and 32 to 43, depending on how the bot saves its charges, against 24 to 35 and 38 to 43 for the other heroes. Letting upgrades raise it to 6 gave 34 and 59, too strong.
- The bots ignore the Rogue's flee after one card and the Ranger's next card. They are no proof of what a clever player can reach.

**Done when**

- [ ] A run survives closing the game, both in the middle of a room and at an upgrade.
- [ ] Tests cover: no card is ever lost or doubled, the weapon in hand at a shuffle, a flee just before a shuffle, every maximum, the Barbarian, Rogue and Paladin.
- [ ] Tests cover monster growth: the card left in the room, the weapon rule, Fireball's limit, a strength past 14.
- [ ] In simulated runs of the finished rules nobody survives forever, and most runs reach the first upgrade.
