# Torchdeck - handover

Agents load this via `AGENTS.md` / `CLAUDE.md` at the repo root. Read this first, then the files in "Read in this order". Everything the game must do is in those files; this page holds what they don't: status, how the owner wants work done, machine quirks and open items. Last updated 2026-12-22.

## What it is

A solo card dungeon crawler for the browser and phones, built as a fun weekend project. Rooms of four cards, flee, one potion per room, a weapon that weakens; four heroes (Knight, Cleric, Mage, Barbarian) each bending one rule; a Daily Dungeon (same deck and hero for everyone each day) and a seeded Free Run; three visual themes. TypeScript + Vite, plain DOM and CSS, static site, no server.

- Local: `D:\Development\torchdeck`
- GitHub (private): https://github.com/nkalaitzian/torchdeck - all work goes directly on `main`.

## Read in this order

1. `docs/superpowers/specs/2026-12-21-torchdeck-design.md` - the approved design. Binding authority for every rule and screen.
2. `docs/superpowers/plans/2026-12-21-torchdeck.md` - the build plan: 11 test-first tasks with exact interfaces. The plan argues from the design; where they disagree, the design wins.
3. `docs/brand/README.md` - logo files, colours, icon set, usage rules. Never redraw the logo or icons; copy them from `docs/brand/`.
4. `docs/mockups/themes.png`, `docs/mockups/start-screen.png` - approved screen looks (HTML sources beside them).

## Status

| Done | Not started |
|------|-------------|
| All 11 build-plan tasks, the end-screen stats follow-up (`docs/superpowers/specs/2026-12-21-end-screen-stats-design.md`), the final whole-build review and its fixes (2026-12-22). Playable, installable, works offline. | The deferred minors listed in the progress ledger |

The owner chose **native execution**: one AI implements every task in its own session with the `superpowers:executing-plans` skill (test-first per task), then one fresh reviewer checks the whole branch at the end.

## How the owner wants work done

- After every plan task: verify, commit on `main`, push, then start the next task. No feature branches: one person, linear history. The steps are in `AGENTS.md` under "Per-task routine"; the owner approved them for every task.
- Ask before anything else hard to undo or outward-facing (publishing, deleting, history rewrites, force pushes).
- Explain choices plainly with a recommendation; keep answers short and action-first.
- The game must stay original: never use the name *Scoundrel* (the published solitaire the room rules come from) except the one credit line in How to play. Don't name it *Card Crawl* either (an existing game).

## Machine and tools

- Windows 11. Shells: Git Bash and Windows PowerShell 5.1. Node 26, npm 11. GitHub CLI `gh` is logged in as `nkalaitzian`.
- **Python:** use `python3` (scoop install, 3.15). Plain `python` opens the Microsoft Store stub and fails.
- **Rendering SVG or HTML to PNG** (for checking visuals):
  `"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --disable-gpu --hide-scrollbars --window-size=W,H --screenshot="D:/.../out.png" "file:///D:/.../page.html"` (add `--default-background-color=00000000` for transparency).
- **Logo:** `node docs/brand/gen-logo.js docs/brand/logo` regenerates every logo SVG from one geometry. The logo-design skill's scripts (`svg_audit.py`, `preview_sheet.py`) run with `python3 -I`.
- **Plan progress ledger:** `.superpowers/sdd/2026-12-21-torchdeck/progress.md` (git-ignored). Kept locally at the owner's request, with every ruling made during the build; the end-screen follow-up has its own in `.superpowers/sdd/2026-12-21-end-screen-stats/`.

## Kept local only (git-ignored, at the owner's request)

- `docs/source/rules-reel-transcript.txt` - transcript of the short video the room rules came from. The design doc's Rules section supersedes it.
- `docs/brand/tests/` - logo test sheets; they embed third-party logos and a local path.

Rewriting git history deletes ignored-but-previously-tracked files from disk; back them up first if history is ever rewritten again.

## Rulings already made (not all spelled out in the plan)

- **Seeds are permanent.** The code format, hash, PRNG, date-to-hero and shuffle must never change (snapshot tests pin them); changing them breaks every past daily and shared seed.
- **Dailies are proven winnable** (`docs/superpowers/specs/2026-12-22-winnable-dailies-design.md`). Each day's code and hero come from `src/rules/dailies.json`, made by `npm run dailies` (a solver in `src/rules/solver.ts`; winning lines in `tests/fixtures/daily-solutions.json`, replayed by `npm test`). Never edit an entry less than 3 days ahead; after a rules change, `npm run dailies -- --redo-from <date>`. CI fails when fewer than 60 days remain; a date missing from the table falls back to the original derivation.
- **Free Run with a daily's code never counts toward that daily's best.**
- **`LAUNCH_DATE`** in `src/rules/daily.ts` is `2026-12-22` (owner's choice): Daily #1 is 22 December 2026. Changing it renumbers every daily.
- **Paywall later** can only gate the daily *mode* (bests, locked hero, calendar), because Free Run already replays any daily deck by seed. Real enforcement needs a backend.

## Later features (not in this version)

- **Past Dailies calendar:** replay any earlier daily with that day's hero locked; each day shows its code. Bests are already stored by date for it.
- **Paywall on daily replays** (see Rulings).
- Unused twist ideas: *Darkness* (one card per room face down) and *The current* (fleeing costs 2 health).

## Open items

- Trademark and app-store search for "Torchdeck" and the logo: not done.
- Print colours (CMYK) are unproofed; no Pantone match.
- Logo: optical thinning of the light-on-dark versions not done (minor).
- `docs/mockups/start-screen.png`: the Home phone still says "Random deck · pick any hero" under Free Run; the design's Screens section is correct.
- Hosting: GitHub Pages at https://nkalaitzian.github.io/torchdeck/ (public repo). `Deploy to GitHub Pages` publishes `main` after `CI` passes. Commits use the noreply address `8267313+nkalaitzian@users.noreply.github.com` (history rewritten 2026-12-22).

## Starting a new chat

Paste:

> Read `D:\Development\torchdeck\docs\HANDOVER.md` and the files it lists. Then continue the build plan from the first task not marked complete in the progress ledger, with the superpowers:executing-plans skill, on `main`, executing natively, following the per-task routine in `AGENTS.md`.
