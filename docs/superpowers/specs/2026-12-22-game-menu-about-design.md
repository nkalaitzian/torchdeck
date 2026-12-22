# In-game menu, About page and Ko-fi line - design

Small change to the approved Torchdeck design (`2026-12-21-torchdeck-design.md`, Screens). Approved by the owner on 2026-12-22. Mockups: `docs/mockups/game-menu.html`, `docs/mockups/links.html`.

## Intent

"Leave run" throws a run away with one confirm. The owner wants a proper pause menu that can resume or exit to Home without losing the run, plus links to the GitHub repo and the owner's Ko-fi that don't nag: an About page, and a Ko-fi line after a win.

## Goals

- A ☰ menu in the dungeon with Resume and Exit to menu; exiting keeps the run.
- Home offers "Continue run" while a run is saved; starting another run asks before replacing it. (Endless has its own save: [endless](2026-12-22-endless-design.md).)
- An About page with the Ko-fi and GitHub links, reachable from Home and the menu.
- After a win, the end screen shows "Enjoying Torchdeck? ☕ Buy me a coffee".

## Non-goals

- An always-on footer (rejected by the owner as too on the nose).
- Theme in the menu (it stays on Home). (Updated 2026-12-22: the menu has a Settings link, for sound only.)

## Anti-goals

- Losing a run by tapping Exit.
- Moving the rules credit out of How to play. (Updated 2026-12-22: the same line also shows on About, next to the Ko-fi link.)

## Approaches

- Menu: **bottom panel (chosen)**, like the Weapon / Bare hands panel, near the thumb; rejected a centred "Paused" dialog.
- Exit: **keep the run (chosen)**, resumable from Home; rejected throwing it away after a confirm.
- Links: **About page + Ko-fi line after a win (chosen, "A + C")**; rejected an always-on footer and bare icons on Home.

## Design

- **Dungeon:** "Leave run" is removed. A 44 px ☰ button (`aria-label="Menu"`) at the right of the header opens a bottom panel over a dimmed game: **Resume** (primary, focused), **Exit to menu**, **How to play**, **About**, and the line "Your run is saved. Continue it from Home." Escape or tapping the dimmed area also resumes.
- **Restart run** (added 2026-12-22, between Resume and Exit): after a confirm, deals the same run again (same mode, deck, hero and daily date), like Play again on the end screen. The dropped attempt never counts toward bests.
- **Exit to menu:** goes Home; the run stays saved as it is.
- **Home:** while a playing run is saved, a highlighted first card **▶ Continue run** shows `Daily #N · Mage · 14 HP · 31 cards left` (or `Free · …`) and opens the dungeon. The footer row reads "How to play · About" plus the theme dots.
- **Replacing a run:** "Enter the dungeon" on the hero pick asks "Replace your saved run? It won't count toward your bests." when a playing run is saved. Cancel stays on the pick screen.
- **About** (new screen): title, the line "Torchdeck is a small solo card game, made for fun. No ads, no accounts, no tracking. It runs in your browser and keeps your scores on your device.", then two link cards opening in a new tab:
  - ☕ **Support on Ko-fi**: "If you enjoy it, a coffee keeps new dungeons coming." → https://ko-fi.com/pastouris
  - GitHub mark **Source on GitHub**: "Read the code, report a bug or suggest an idea." → https://github.com/nkalaitzian/torchdeck
  - The rules credit, the same line as in How to play.
  - Back.
- **How to play and About, opened from the menu:** Back returns to the dungeon; opened from Home, Back returns Home.
- **End screen, wins only:** a dashed line above Copy share: "Enjoying Torchdeck?" and the link "☕ Buy me a coffee" (Ko-fi, new tab).

## Left to the builder

- The confirm before replacing a run uses the browser's `confirm()` (as "Leave run" did).
- GitHub mark drawn from GitHub's published mark (a link icon, allowed by GitHub's logo guidelines); Ko-fi uses the ☕ glyph.
- The C option's "GitHub at the bottom of How to play" is dropped: About already carries it.
