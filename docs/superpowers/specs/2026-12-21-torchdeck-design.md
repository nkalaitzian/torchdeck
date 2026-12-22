# Torchdeck - design

A solo card dungeon crawler for the browser and phones. Name: *Torchdeck*.

## Intent

A fun weekend build. Someone opens a link (or a home-screen icon) on a phone or desktop, picks a run, and plays a 5-10 minute solo dungeon made of a 44-card deck. The daily mode gives friends the same deck and hero each day so they can compare scores.

The core loop is borrowed from a published tabletop solitaire (rooms of four cards, flee, one potion per room, a weapon that weakens). Mechanics are fair to reuse; the name, theme, classes, daily mode and themes are this game's own. Do not use the original game's name or text anywhere in the product. A one-line credit in "How to play" and "About" ("Room rules inspired by the solitaire card game Scoundrel by Zach Gage and Kurt Bieg") is the only mention. *(Builder's call: credit wording.)*

## Goals

- Playable start to finish on a phone in portrait and on a desktop browser.
- Two modes: **Daily Dungeon** (seeded deck, seeded hero) and **Free Run** (random deck, pick a hero).
- Four heroes, each bending exactly one rule.
- Three selectable visual themes.
- Installable to the home screen and playable offline.

## Non-goals (this version)

- ~~Past Dailies calendar~~: shipped 2026-12-22, see Modes and Screens.
- Paywalls or paid features: every feature is free (owner's decision, 2026-12-22). Ko-fi tips are optional.
- Accounts, servers, online leaderboards, multiplayer.
- Card illustrations. Cards are CSS + suit glyphs + a name.

## Anti-goals

- A clone: anything that reads as the original game renamed.
- A daily deck that differs between two devices on the same date.
- A run lost because the phone killed the tab.

## Constraints

- TypeScript + Vite, plain DOM and CSS. No UI framework, no game engine.
- Static site only: everything runs in the browser, state in `localStorage`.
- **The shuffle is a contract.** The code format, the hash, the seeded PRNG, the date-to-code and date-to-hero derivations and the shuffle order must never change once Daily #1 ships, or every past daily, every shared seed and the future calendar change. Pin it with tests that assert the exact deck for two fixed dates and two fixed codes.

## Approaches considered

| Option | Trade-off | Outcome |
|--------|-----------|---------|
| TypeScript + Vite, DOM/CSS cards | Fast load on phones, touch and accessibility for free, card layout is what HTML is good at. Effects are hand-written CSS. | **Picked** |
| Phaser 3 (canvas) | Built-in sprites and tweens; text, buttons and responsive scaling done by hand. | Rejected: more code for a 4-card table |
| Godot 4 web export | Full engine and editor; 30+ MB web build, slow phone load, iOS Safari issues. | Rejected: wrong size for a weekend browser game |

## Rules

### Deck (44 cards)

Standard 52 minus red J, Q, K and red A.

| Cards | Role | Value |
|-------|------|-------|
| ♣ and ♠ 2-A (26) | Monster | 2-10, J=11, Q=12, K=13, A=14 |
| ♥ 2-10 (9) | Potion | face value |
| ♦ 2-10 (9) | Weapon | face value |

Each card shows its value, suit glyph and a themed name (e.g. ♣9 "Goblin", ♦7 "Mace"). *(Builder's call: the name table.)*

### Turn structure

1. **Room:** top up to 4 face-up cards (the leftover from the last room plus new draws).
2. **Flee:** allowed only before touching any card in the room, and never in two rooms in a row. All 4 cards go to the bottom of the deck in their current order; deal a fresh room.
3. **Resolve 3 of 4:** the player taps cards one at a time. After the third, the fourth stays as the leftover and the next room is dealt.
   - **Undo:** after the first card of a room (and only then) the player may take it back, which restores the run exactly as it was, so Flee is open again if it was before. A flee, or a card that ends the run, cannot be undone. *(Added 2026-12-22.)*
4. **Last room:** when the deck can no longer fill 4, the remaining cards form the final room and all of them must be resolved. *(Builder's call - not covered by the source.)*
5. **End:** health 0 or below = death. All cards resolved = victory.

### Card effects

- **Potion:** heal by value, capped at the hero's starting health. Only the first potion resolved in a room heals; later ones are discarded with no effect. *(Cap is a builder's call.)*
- **Weapon:** equip it. The old weapon and its kill history are discarded.
- **Monster, bare hands:** lose health equal to its value.
- **Monster, with weapon:** lose `max(0, monster - weapon)`. Allowed if the weapon has no kills yet, or the monster's value is **lower than** the last monster this weapon killed. The monster becomes the weapon's last kill.
- When both are legal, tapping a monster asks "Weapon" or "Bare hands". When only bare hands is legal, say why on the button ("Mace only hits below 8").

### Heroes

| Hero | Start health | Ability |
|------|--------------|---------|
| Knight | 20 | **Steadfast:** a weapon may also hit a monster *equal* to its last kill |
| Cleric | 20 | **Blessing:** the second potion in a room heals half its value, rounded down. A third does nothing |
| Mage | 20 | **Fireball, 2 per run:** destroy one monster of value 7 or lower, no damage. Counts as resolving that card; does not touch the weapon |
| Barbarian | 26 | **Unbowed:** can never flee. **Rage, 1 per run:** beat any monster, no damage. Does not touch the weapon |
| Paladin | 20 | **Aegis:** the first monster fought in each room deals 1 less damage |
| Rogue | 20 | **Slippery:** may flee after playing one card of a room, and two rooms in a row (not three) |
| Ranger | 20 | **Scout:** always sees the next card of the deck |
| Warlock | 16 | **Drain:** the first monster beaten in each room heals 1, up to 16 |

The last four were added on 2026-12-22; see `2026-12-22-new-heroes-design.md`.

Numbers are first guesses, tuned after play. Keep them in one constants file.

### Endless

A third mode, added 2026-12-22: rooms until you die, a new shuffle and an upgrade every 5. Details in `2026-12-22-endless-design.md`.

### Twists (Free Run only)

Optional rule changes, usable alone or together (added 2026-12-22; details in `2026-12-22-twists-design.md`):

- **Darkness:** the last card dealt in each room is face down and unplayable until another card of the room is played. No Undo.
- **The current:** flee any number of rooms in a row, for 2 health each; blocked at 2 health or less.

### Score

- Victory: health left. Death: 0, plus "cards cleared: N/44" shown alongside.
- Share copies an image of the run to the clipboard: a 5:7 card in the current theme with the logo, mode, hero, result, killing card, stats and always the seed, so a friend can play the same deck. If the browser can't copy images, the image is shown to copy by hand. The share line is its alt text, and the text to copy if the image can't be drawn: `Torchdeck Daily #42 · Mage · 14 HP · 7K3Q-92XM`, `Torchdeck Free · Knight · fell at 31/44 · 4F0D-ZZ8A`.

## Modes

### Seeds

Every run, daily or free, has a **seed**: a code that fully decides the deck order. Same seed, same deck, on every device.

- **Format:** 8 characters from Crockford base32 (`0-9 A-Z` without `I L O U`), shown as `XXXX-XXXX`, e.g. `7K3Q-92XM`. Input is case-insensitive and ignores dashes and spaces; `I`/`L` read as `1`, `O` as `0`.
- **Typed text:** anything that is not a valid code (e.g. `pizza`) is accepted too: it is hashed into a code, and the run shows that code. *(Builder's call.)*
- **Deck:** `shuffle(prng(hash(code)))`. One path for every mode, so a daily's code typed into Free Run gives exactly that daily's deck.
- **Daily code:** derived from the date key (`code = encode(hash("daily:" + YYYY-MM-DD))`). The hero for the day is derived from the date key too, not from the code.
- **Visible everywhere it matters:** the dungeon screen header (tap it to copy), the end screen (with a Copy seed button) and the share image.

### Modes

- **Daily Dungeon #N.** Date key = the player's local calendar date `YYYY-MM-DD`. N = days since launch date + 1. The date key gives the day's code (the deck) and the day's hero, so the hero rotates. Since 2026-12-22 the code comes from a pre-solved table so every daily is winnable; see `2026-12-22-winnable-dailies-design.md`. Unlimited replays; keep only the best score per date. Show "Your best today".
- **Free Run.** A seed field, blank by default. Blank = a fresh random code; a typed seed = that deck. Any hero. This is also how a player replays any past daily with a hero of their choice: type the daily's code. Results here never count toward a daily's best. Keep the best score per seed and hero, and the best per hero overall; runs with a twist keep their own.
- **Past Dailies** (added 2026-12-22). A calendar to replay any earlier daily, from launch day to yesterday. It is a daily run with that date key, so the deck **and the hero stay locked** to what that day had; no free hero pick. (To play an old daily with another hero, use Free Run with its code.) A result played late counts toward that date's best the same as one played on the day *(builder's call)*.

## Screens

1. **Home:** title, Learn to play (until the tutorial is finished or dismissed, see [its design](2026-12-22-tutorial-design.md)), Daily card (number, today's hero, your best, daily streak and win record), Free Run card, Past Dailies (greyed "Opens tomorrow" on launch day) and Feats side by side, then Cards and Settings, How to play, About, What's new (highlighted with a number while there is something unread, see [its design](2026-12-22-whats-new-design.md)), theme switcher (3 dots).
2. **Hero pick:** 8 hero tiles, each with its ability and an Easy, Medium or Hard label. Daily: only the day's hero is active, others greyed. Free: any, with your best for each hero (following the twist switches), plus two twist switches and a seed field ("Seed (optional)", blank for random); an invalid-looking entry is accepted and hashed, never rejected.
3. **Dungeon:** seed code in the header (tap to copy), health bar with number, cards left (tap for the whole deck, played cards greyed), hero and ability charges, 2×2 room grid, equipped weapon with its limit, Undo button (shown only after the first card of a room), Flee button (greyed when not allowed; the reason floats above it for a moment after a flee and on every blocked tap). Cards keep their place in the grid: a played card leaves a gap, and new cards fill the gaps around the leftover. New cards drop in when a room is cleared and rush in from the side after a flee.
4. **End:** victory or death, score, best, seed with Copy seed, Share, Copy link, Play again (same seed), New run, Home.
5. **How to play:** rules above in plain words, a button that starts the tutorial, plus the credit line. Back stays at the bottom of the screen.
6. **Past Dailies:** one month at a time, weeks starting on Monday, with previous and next buttons that stop at the launch month and yesterday's month. A played day shows its best: health left after a win, cards cleared (`31/44`) after a fall. Days that can't be replayed are greyed. Tapping a day opens the hero pick with that day's number, date, code, best and locked hero (an 8-character code doesn't fit a 45 px calendar cell). Back, and New run on the end screen, return to that day's month.
7. **Settings:** a sheet over Home (under Past Dailies, beside Cards) or the pause menu: music choice, two volumes and, on a computer, a switch for the keyboard shortcuts. From Home it also exports and imports progress ([spec](../../FUTURE.md#2-export-and-import-progress)). See the [sound and music design](2026-12-22-sound-and-music-design.md).
8. **Cards** (added 2026-12-22): all 44 cards by suit and value, with the selected one described in a panel above Back: what it does and a line of flavour ([spec](../../FUTURE.md#13-card-gallery)).
9. **Feats** (added 2026-12-22): eight goals, each earned or not; the end screen names new ones ([spec](../../FUTURE.md#9-feats)).

Approved mockups (source HTML next to each image in `docs/mockups/`):

![Home, daily hero pick and free hero pick, Torchlit theme](../../mockups/start-screen.png)

## Brand

Logo: the *Flame card* (a playing card with a flame cut out of it). All logo files, icons, colours and usage rules are in `docs/brand/README.md`; use those files, never redraw them.

## Themes

Parchment (light, serif, playing-card look), Torchlit (dark, warm glow, **default**), Bold flat (colour by card type: slate monster, red potion, gold weapon). Red marks good cards in all three. Implemented as CSS custom properties under a `data-theme` attribute; the choice persists.

![The dungeon screen in all three themes](../../mockups/themes.png)

Approved colours, taken from `docs/mockups/themes.html` (that file is the source of truth for borders, shadows and fonts):

| Token | Parchment | Torchlit | Bold flat |
|-------|-----------|----------|-----------|
| Background | `#efe2c4` | radial `#3a2614` to `#120c08` | `#1f2433` |
| Text | `#3b2a17` | `#f3dcb0` | `#ffffff` |
| Font | Georgia, serif | system-ui | system-ui |
| Card face | `#fbf5e6`, 2px `#7a5a32` border, hard offset shadow | `#2b2119` to `#1a130e`, 1px `#8a6a3c` border, warm glow | fill by type, no border |
| Monster | `#2b2b2b` glyph | `#d8d0c4` glyph | `#56607f` card |
| Potion | `#a2342b` glyph | `#ff6b6b` glyph | `#d63d50` card |
| Weapon | `#a2342b` glyph | `#f5b041` glyph | `#f2b33d` card, dark text |
| Health bar | `#a2342b` on `#cdb88f` | `#c0392b` to `#f39c12` on `#2a1c12` | `#34d399` on `#39405a` |
| Buttons | `#7a5a32` fill, light text | `#8a6a3c` fill, dark text (primary: `#f5b041`) | white pill, dark text |

## Platform

- Portrait phone first, 360 px wide minimum; scales up to desktop with the table centred.
- Tap targets at least 44 px. Cards are real buttons with accessible names ("Monster, Goblin, 9").
- Respect `prefers-reduced-motion`.
- Web app manifest and a service worker so it installs to the home screen and works offline.
- The in-progress run is saved after every action and resumed on reopen.

## Structure (suggested)

- `src/rules/` - pure, DOM-free engine: deck, seeded RNG, shuffle, state, actions, hero rules. Unit-tested with Vitest.
- `src/ui/` - screens rendering from engine state.
- `src/storage.ts` - localStorage: theme, bests, saved run, (later) replay counts.
- `src/themes.css` - the three themes.

## Name

*Torchdeck*: a deck played by torchlight; short, says "cards" and "dungeon", fits the Torchlit default and reads well in the share line. Other candidates were Four Doors, Deal & Delve, Undertable and Lastlight. Avoid *Card Crawl*: an existing solo card dungeon game with similar mechanics. **Open:** app-store and trademark search for "Torchdeck" not done yet.

## Ideas for later updates

See [future designs](../../FUTURE.md). Darkness and The current shipped on 2026-12-22 as Free Run twists; see `2026-12-22-twists-design.md`.

## Source

The base room rules come from a short video explaining the solitaire. Its transcript is kept locally in `docs/source/rules-reel-transcript.txt` (git-ignored, not published); the Rules section above is the authority, and marks where it goes beyond the source.

## Calls made during review

- **Launch date:** a single constant set on first deploy; Daily #1 is that date.
- **Midnight rollover:** a daily run in progress finishes as the date it started on.
- **Ranking two results:** any victory beats any death; victories rank by health left, deaths by cards cleared.
- **Time zones:** friends in different zones see the next daily at their own midnight. Accepted.

## Left to the builder

Card names and flavour text, animation details, PRNG choice (any small seedable one, e.g. mulberry32), hosting (any static host), the exact share text format within the shape above.
