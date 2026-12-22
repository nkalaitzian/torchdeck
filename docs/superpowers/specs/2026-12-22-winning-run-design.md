# Could I have won? - design

Approved by the owner on 2026-12-22. Builds item 5 of the [future designs](../../FUTURE.md#5-could-i-have-won).

## Intent

A loss feels fairer when you can see that the deck was beatable, and watching a win teaches better play. After losing a past daily, the player can step through one winning run.

This reverses a non-goal of the [winnable dailies design](2026-12-22-winnable-dailies-design.md) ("Showing the winning line to players"), confirmed by the owner.

## Goals

- Every step shown is what the real rules do, for all eight heroes.
- The game itself loads no slower.

## Non-goals

- The best run, or a run from where the player died: it is one winning run, from the first room, and says so.
- Free Runs (their decks aren't checked), and offering it after a win.
- Stopping a player from copying the run for a better best or a feat. Accepted: this is a solo game with no leaderboard.

## Anti-goals

- Showing the answer to today's daily.
- Touching the saved run, bests, streak or feats by watching.
- Showing a run that doesn't win.

## Behaviour

- **Show a winning run** appears in two places, only for a day before the player's local date:
  - the end screen, after losing that daily with the deck the table has now (an old saved run may hold a replaced deck);
  - that day's page in Past Dailies, if it was finished but never won.
- It asks first: "This shows how to beat this deck. Continue?"
- The screen shows the hero, the daily's number, the move number, health, cards left, the weapon, and the room with the next card outlined. A sentence names the move and its result: "Fight the Goblin with the Axe: −3 health".
- **Next** plays the move, **Back** takes it back, **Close** returns to the screen it was opened from. The end says how much health was left.
- Keyboard and controller work, and each move is spoken to screen readers. A held Enter plays one move, not many.

## Loading

- The winning lines move from the test fixtures to `src/rules/daily-solutions.json` and ship as a separate file (119 KB, 23 KB compressed), fetched when the screen opens. The service worker already keeps any fetched file, so it then works offline until the next release.
- **Close** also works while it loads, so a stalled connection never traps the player.
- If it can't be loaded: "Couldn't load the winning run. Check your connection and try again.", with **Try again**.
- The line is replayed through the real rules first. If there is none for the day, or a rules change broke it: "No winning run is available for this day."
- Future answers become readable to anyone who opens the file. Accepted: they are already public on GitHub.

## Approaches

1. **Its own small screen (chosen).** Reuses the card faces, health bar and weapon text; the real engine computes every step.
2. **A watch mode in the dungeon screen.** Looks identical, but that file already serves real runs and the tutorial, so a third mode risks breaking play.
3. **A text list of moves.** Least work, but hard to follow without the cards.

## Checked before planning (2026-12-22)

All 729 saved lines win in today's engine, in 44 to 56 moves. A trial build emitted the lines as a separate file.

## Left to the builder

Styling details, within the existing themes and at 360x740.
