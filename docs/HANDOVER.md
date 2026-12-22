# Torchdeck - handover

Status, machine quirks, past rulings and open items. The rules for working here, and which files to read for a task, are in [AGENTS.md](../AGENTS.md). Last updated 2026-12-22.

## What it is

A solo card dungeon crawler for the browser and phones, built as a fun weekend project. Rooms of four cards, flee, one potion per room, a weapon that weakens; eight heroes (Knight, Cleric, Mage, Barbarian, Paladin, Rogue, Ranger, Warlock) each bending one rule; a Daily Dungeon (same deck and hero for everyone each day) and a seeded Free Run; three visual themes. TypeScript + Vite, plain DOM and CSS, static site, no server.

- Local: `D:\Development\torchdeck`
- GitHub (public): https://github.com/nkalaitzian/torchdeck - features arrive by pull request, small fixes and docs go directly on `main`.

## Status

Playable, installable, works offline, live on GitHub Pages. Everything planned has shipped (2026-12-22): the 11-task build, end-screen stats, the pause menu and About page, winnable dailies, and four more heroes. Shipped without a plan: the share image, Undo, Restart run and tap-to-copy seed. No plan is under way.

The owner chose **native execution** for plans: one AI implements every task in its own session with the `superpowers:executing-plans` skill (test-first per task), then one fresh reviewer checks the whole change at the end.

## Machine and tools

- Windows 11. Shells: Git Bash and Windows PowerShell 5.1. Node 26, npm 11. GitHub CLI `gh` is logged in as `nkalaitzian`.
- **Python:** use `python3` (scoop install, 3.15). Plain `python` opens the Microsoft Store stub and fails.
- **Rendering SVG or HTML to PNG** (for checking visuals):
  `"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --disable-gpu --hide-scrollbars --window-size=W,H --screenshot="D:/.../out.png" "file:///D:/.../page.html"` (add `--default-background-color=00000000` for transparency).
- **Logo:** `node docs/brand/gen-logo.js docs/brand/logo` regenerates every logo SVG from one geometry. The logo-design skill's scripts (`svg_audit.py`, `preview_sheet.py`) run with `python3 -I`.
- **Plan progress ledgers:** `.superpowers/sdd/<plan name>/progress.md` (git-ignored). Kept locally at the owner's request, with every ruling made during that plan.

## Kept local only (git-ignored, at the owner's request)

- `docs/source/rules-reel-transcript.txt` - transcript of the short video the room rules came from. The design doc's Rules section supersedes it.
- `docs/brand/tests/` - logo test sheets; they embed third-party logos and a local path.

## Rulings already made (not all spelled out in the plan)

- **Seeds are permanent and dailies are proven winnable.** The rule is in [AGENTS.md](../AGENTS.md), the reasons in the [winnable-dailies design](superpowers/specs/2026-12-22-winnable-dailies-design.md). Snapshot tests pin the seed contract; the winning lines are in `tests/fixtures/daily-solutions.json`, replayed by `npm test`.
- **Free Run with a daily's code never counts toward that daily's best.**
- **Offline cache:** the build names it after a hash of the shipped files (`scripts/stamp-sw.ts`), so never bump `CACHE` by hand. Opening the page waits 3 seconds for the network, then uses the saved copy. Only the install step saves the page, always with its own JS and CSS.
- **`LAUNCH_DATE`** in `src/rules/daily.ts` is `2026-12-22` (owner's choice): Daily #1 is 22 December 2026.

## Later features (not in this version)

- **Past Dailies calendar:** replay any earlier daily with that day's hero locked; each day shows its code. Bests are already stored by date for it.
- Unused twist ideas: *Darkness* (one card per room face down) and *The current* (fleeing costs 2 health).

## Open items

### Deferred fixes (from the final reviews; checked against the code 2026-12-22)

Players could notice:
- Copying the seed twice in the dungeon may not be announced again to screen readers (`src/ui/announce.ts` sets the same text).

Code upkeep:
- Hero blurbs and abilities repeat numbers from the fields beside them and can drift when tuned (`src/rules/heroes.ts`).
- Old saved runs keep a stale `fledLastRoom` key (`src/storage.ts`).
- `scripts/run-dailies.mjs` breaks on paths with spaces; `fileURLToPath` would fix it.
- The Node types reference in `scripts/dailies.ts` leaks Node globals into `src` type checking.
- Daily table lookups use `?.` instead of `Object.hasOwn` (`src/rules/daily.ts`; keys are always dates today).
- `decodeMoves` accepts odd tokens like `u` or `-1u` (`src/rules/solver.ts`; replay still throws on illegal moves).
- The Rogue's solve may use twice its budget (`src/rules/solver.ts`; generator only).

Tests:
- No Paladin test for a bare hit followed by a weapon hit.
- The solver agreement test starts from fresh rooms only.
- `addDays` is duplicated in `tests/rules/dailies.test.ts`.

### Everything else

- Trademark and app-store search for "Torchdeck" and the logo: not done.
- Print colours (CMYK) are unproofed; no Pantone match.
- Logo: optical thinning of the light-on-dark versions not done (minor).
- `docs/mockups/start-screen.png`: the Home phone still says "Random deck · pick any hero" under Free Run; the design's Screens section is correct.
- Hosting: GitHub Pages at https://nkalaitzian.github.io/torchdeck/ (public repo). `Deploy to GitHub Pages` publishes `main` after `CI` passes. Commits use the noreply address `8267313+nkalaitzian@users.noreply.github.com` (history rewritten 2026-12-22).

## Starting a new chat

Paste:

> Work in `D:\Development\torchdeck`. Read `AGENTS.md`, then only the files its table lists for this task: [your task].
