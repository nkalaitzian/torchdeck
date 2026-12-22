# Torchdeck - future designs

Features we want but haven't built. Each section describes how the feature should behave. Nothing here is under way.

**To build one:** pick it, settle its open decisions, then follow "Add a feature" in [AGENTS.md](../AGENTS.md) (own spec, plan, branch). Tick it here when it ships and link its spec. Text marked *(proposal)* was filled in by the writer and is not yet an owner's decision.

## Checklist

In suggested build order:

- [ ] [1. Daily streak and win record](#1-daily-streak-and-win-record)
- [ ] [2. Export and import progress](#2-export-and-import-progress)
- [ ] [3. Challenge link](#3-challenge-link)
- [ ] [4. Guided first room](#4-guided-first-room)
- [ ] [5. Could I have won?](#5-could-i-have-won)
- [ ] [6. Weekly twisted daily](#6-weekly-twisted-daily)

True for all of them: no server or accounts, works offline unless stated, the seed contract is untouched, and saved runs and bests from older versions still load.

---

## 1. Daily streak and win record

**Why:** a reason to come back tomorrow.

**What the player sees:** one line on Home's Daily card, e.g. `🔥 5-day streak · won 12 of 18`. It is hidden until the first daily is finished.

**Behaviour** *(proposal)*

- **Streak:** the number of days in a row with that day's daily finished, win or lose. An abandoned run doesn't count.
- Only a run **started on its own day** counts. One that ends after midnight still counts for the day it started. Playing a past daily never extends or repairs a streak.
- Before today's daily is finished, the streak shown runs up to yesterday; it only drops to 0 once a whole day has been missed.
- **Win record:** `won X of Y`, where Y is the dailies finished and X those whose best is a win. Late plays count, as they already do for bests. Several tries at one day count as one day.
- Free Runs never affect either number.

**Data and constraints**

- The win record needs nothing new: count the saved `best:daily:<date>` results.
- The streak needs a new saved list of dates finished on their day, and the run must remember that it was started on its day. "Play again" checks the date afresh.
- Bests saved before this ships don't say when they were set. Credit them all as on time, once, at the first launch; this can be generous to late plays but never takes a day away.

**Open decisions**

- [ ] Does a loss keep the streak alive? Suggested: yes, since dailies are hard and the aim is to bring people back.
- [ ] Show the streak on the end screen and share image too? Suggested: end screen only, at first.

**Done when**

- [ ] Tests cover: missed day, month and year change, finishing after midnight, late play, replay on the same day, old saves.
- [ ] The line fits at 360 px in all three themes.

---

## 2. Export and import progress

**Why:** progress lives in one browser. Clearing its data or changing phone loses everything.

**What the player sees:** in Settings, a "Your progress" group with **Export** and **Import**. Shown only when Settings is opened from Home, so an import can't happen in the middle of a run *(proposal)*.

**What the file holds**

| Included | From |
|----------|------|
| Daily wins and losses: each day's best (won or lost, health left, cards cleared) | `best:daily:<date>` |
| Free Run bests: per hero, and per seed and hero, with twisted runs kept apart (owner's decision, 2026-12-22) | `best:hero:…`, `best:free:…` |
| Settings: theme, music choice, music and effects volume | `theme`, `sound` |
| Days finished on time, once feature 1 ships | the new list |

The game saves one best per day, not every attempt, so a day lost twice and then won is exported as a win. The run in progress is not included.

**Behaviour** *(proposal)*

- **Export** downloads a small readable JSON file, `torchdeck-progress-2026-12-24.json`, holding a format version. It contains nothing personal and is not uploaded anywhere.
- **Import** opens the file picker, checks the file, then asks before changing anything: "Add 18 daily and 7 Free Run results and replace your settings?"
- **Results are merged, never lost:** where both sides have a result for the same day, hero or seed, the better one stays, by the game's normal ranking. Importing the same file twice changes nothing more.
- **Settings are replaced** by the file's and apply at once, without a reload.
- Afterwards it says what happened: "Imported 25 results, 3 better than yours."
- A file that isn't a Torchdeck export, is damaged, or comes from a newer format changes **nothing** and says why.

**Data and constraints**

- Treat the file as untrusted: accept only known fields, real dates from launch day to today, valid seeds, known heroes and twists, and values in range. Never copy keys from the file straight into storage, and show nothing from it as HTML.
- `storage.ts` stays the only file touching `localStorage`. Its writes fail silently today; an import must notice a failed write and say so.
- Check downloading and picking a file in the installed app on iPhone and Android; some installed-app modes handle downloads differently.

**Done when**

- [ ] Export, clear the browser's data, import: Home, Past Dailies, Free Run bests and Settings are the same as before.
- [ ] Tests cover: merge both ways, repeat import, wrong file, damaged file, newer version, bad dates, seeds, heroes and values, twisted bests, storage full.

---

## 3. Challenge link

**Why:** a friend can play your deck with one tap instead of typing the seed from your share image.

**What the player sees:** a **Copy link** button on the end screen, with the same "Copied" message as Copy seed.

**Behaviour** *(proposal)*

- **From a Free Run:** the link opens the Free Run hero pick with seed, hero and twists filled in. The friend can still change them.
- **From a daily:** the link carries the date and opens that daily, today's or a past one, with its locked hero. The result counts toward that day's best as usual.
- A link never starts a run by itself: the player still taps "Enter the dungeon". A saved run stays until they confirm replacing it there, as today.
- A broken link, or a daily that hasn't opened yet where the friend lives, goes to Home with a short message.
- The link doesn't include the sender's score. The share image already shows it.

**Data and constraints**

- Put the details after `#` so they never reach a server and the offline page still opens: `…/torchdeck/#seed=7K3Q92XM&hero=mage&twists=darkness` or `…/torchdeck/#daily=2026-12-24`.
- Once links are out in chats the format is permanent, like seeds. Pin it with tests.
- Check the hero, twists and date against known values. A seed goes through the same parser as typed ones.
- Today the game reopens a saved run at launch; a link must take priority without deleting that run. Clear the `#` part once read, so a reload doesn't repeat it, and handle a link opened while the game is already open.
- On iPhone, links open in Safari, not the installed app, and the two keep separate progress.

**Open decisions**

- [ ] Keep Copy seed next to Copy link? Suggested: yes, it is still the way to use a seed with another hero.

**Done when**

- [ ] The same deck, hero and twists open on a second device, including offline once the game is installed.
- [ ] The end screen still fits well at 360x740.

---

## 4. Guided first room

**Why:** the rules are one long page, and the weapon rule is hard to learn by reading.

**What the player sees:** short hints, one at a time, in a small panel during their first run. They play a real run, not a separate tutorial.

**Behaviour** *(proposal)*

Each hint appears once, the first time it is useful:

| When | Hint (draft wording) |
|------|----------------------|
| First room | "Play 3 of these 4 cards. The last one stays for the next room." |
| First room, before a card is played, if the hero can flee | "Don't like this room? Flee, but not twice in a row." |
| First weapon equipped | "Your weapon takes its value off a monster's hit." |
| First weapon kill | "Now it only hits monsters below 9. Weaker with each kill!" |
| First potion | "Only the first potion in a room heals." |

- Hints never block a tap: playing on dismisses them. **Skip hints** turns them all off.
- Wording follows the hero's own rule: the Knight's weapon also hits an equal monster, the Cleric's second potion heals half, the Rogue may flee twice.
- Anyone with a saved run or any best is not a new player and sees none.
- How to play gets a "Show hints again" button.

**Data and constraints**

- One new saved value: which hints have been seen.
- Hints are read out by screen readers through the existing `announce`, never cover the cards or the Flee button at 360x740, and respect reduced motion.
- Interface only: no rule changes in `src/rules/`.

**Open decisions**

- [ ] Approve the wording.
- [ ] Suggest a hero for the first run? Suggested: no, let people play the daily straight away.

**Done when**

- [ ] Someone who has never seen the game can explain the weapon rule after one run.
- [ ] An existing player sees no hints after updating.

---

## 5. Could I have won?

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

- [ ] Confirm reversing the non-goal.
- [ ] Offer it after a win too? Suggested: no.

**Done when**

- [ ] Every step matches what the real engine does, for all eight heroes.
- [ ] Today's daily never offers it.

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
