# In-game menu, About page and Ko-fi line - implementation plan

**Status: done (2026-12-22).** History only: do not execute it. The code and specs win where they differ.

> Executed natively (one task, test first), per the owner's per-task routine in `AGENTS.md`.

**Goal:** Replace "Leave run" with a pause menu that keeps the run, add Continue run on Home, an About page, and a Ko-fi line after a win.

**Spec:** `docs/superpowers/specs/2026-12-22-game-menu-about-design.md` (approved 2026-12-22). Mockups: `docs/mockups/game-menu.html`, `docs/mockups/links.html`.

## Global constraints

- Ko-fi: `https://ko-fi.com/pastouris`; GitHub: `https://github.com/nkalaitzian/torchdeck`; both `target="_blank" rel="noopener"`.
- Replace confirm text: "Replace your saved run? It won't count toward your bests."
- Menu note: "Your run is saved. Continue it from Home."
- The Scoundrel credit stays only in How to play.

## Task 1: menu, Continue run, replace confirm, About, Ko-fi line

**Files:** `src/ui/app.ts` (Screen `howto`/`about` get `from?: 'dungeon'`), `src/ui/dungeon.ts` (drop `leave`, add ☰ + menu sheet), `src/ui/home.ts` (Continue card, footer "How to play · About"), `src/ui/pick.ts` (confirm), `src/ui/about.ts` (new), `src/ui/howto.ts` (Back honours `from`), `src/ui/end.ts` (win-only `.kofi` line), `src/styles/base.css`, tests in `tests/ui/menu.test.ts`; `tests/ui/review-fixes.test.ts` loses the Leave run test.

Tests (write first, watch fail):
- ☰ opens a menu with Resume focused; Resume and Escape close it; the run is unchanged.
- Exit to menu shows Home, `getState()` and `loadRun()` still hold the run; Home shows "Continue run" with `Free · Cleric · 20 HP · N cards left`; clicking it opens the dungeon.
- How to play / About opened from the menu: Back returns to the dungeon; opened from Home: Back returns Home.
- Enter the dungeon with a saved playing run: confirm false keeps the old run on the pick screen; true starts the new one.
- About has both links with the hrefs above and `target=_blank`.
- Ko-fi line shows on a win, not on a death.

Then: `npm run check`, `npm run build`, 360x740 screenshots, commit `feat: in-game menu, Continue run, About page and Ko-fi line`, push.
