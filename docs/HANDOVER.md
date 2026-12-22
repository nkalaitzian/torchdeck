# Torchdeck - handover

Status, machine quirks, past rulings and open items. The rules for working here, and which files to read for a task, are in [AGENTS.md](../AGENTS.md). Last updated 2026-12-22.

## What it is

A solo card dungeon crawler for the browser and phones, built as a fun weekend project. Rooms of four cards, flee, one potion per room, a weapon that weakens; eight heroes (Knight, Cleric, Mage, Barbarian, Paladin, Rogue, Ranger, Warlock) each bending one rule; a Daily Dungeon (same deck and hero for everyone each day) and a seeded Free Run; three visual themes, each with its own music. TypeScript + Vite, plain DOM and CSS, static site, no server.

- Local: `D:\Development\torchdeck`
- GitHub (public): https://github.com/nkalaitzian/torchdeck - features arrive by pull request, small fixes and docs go directly on `main`.

## Status

Playable, installable, works offline, live on GitHub Pages. Everything planned has shipped (2026-12-22): the 11-task build, end-screen stats, the pause menu and About page, winnable dailies, four more heroes, and sound and music. Shipped without a plan: the share image, Undo, Restart run, tap-to-copy seed, the Past Dailies calendar, the Free Run twists (Darkness, The current) hero bests on the Free Run pick, the daily streak, exporting and importing progress, the What's new page with release tags, challenge links, the deck view, the tutorial (it replaced the first-run hints in v1.17) the card gallery, keyboard and controller play, and feats. Could I have won? (v1.20) and the Barbarian's Rage (v1.21) had their own plans, and so did Endless (v1.22). No plan is under way.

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

- **Seeds are permanent and dailies are proven winnable.** The rule is in [AGENTS.md](../AGENTS.md), the reasons in the [winnable-dailies design](superpowers/specs/2026-12-22-winnable-dailies-design.md). Snapshot tests pin the seed contract; the winning lines are in `src/rules/daily-solutions.json`, replayed by `npm test` and shown to players after a lost past daily ([design](superpowers/specs/2026-12-22-winning-run-design.md)).
- **Free Run with a daily's code never counts toward that daily's best.**
- **A past daily played late counts the same as one played on the day.** Bests don't record when they were set. The streak has its own saved list, `ontime`: dates finished in a run started that day. Bests from before it existed were all credited, once.
- **Endless has no solver** ([design](superpowers/specs/2026-12-22-endless-design.md)): `solver.ts` refuses it. Its shuffle order (`endlessShuffle`) is permanent, like the seed contract. Its bests are per hero, apart from every other mode.
- **Twists are Free Run only** ([design](superpowers/specs/2026-12-22-twists-design.md)). Their rules live in `src/rules/game.ts` alone; the solver refuses a twisted run. Teach it both rules before giving a daily a twist.
- **Offline cache:** the build names it after a hash of the shipped files (`scripts/stamp-sw.ts`), so never bump `CACHE` by hand. Opening the page waits 3 seconds for the network, then uses the saved copy. Only the install step saves the page, always with its own JS and CSS.
- **Sound is generated, not recorded** (`src/audio.ts`): no audio files, so nothing extra to license or cache. After changing a sound, check that it does not clip with both volumes at 100: render it through `createEngine(new OfflineAudioContext(...))` in the browser.
- **`LAUNCH_DATE`** in `src/rules/daily.ts` is `2026-12-22` (owner's choice): Daily #1 is 22 December 2026.

## Later features (not in this version)

- Features still to build, with their intended behaviour and a checklist: [future designs](FUTURE.md).

## Open items

- Watch someone new play a first run: can they explain the weapon rule afterwards?
- Try exporting and importing progress in the installed app on a real iPhone and Android phone.
- **Name search, first pass done 2026-12-22 (not legal advice).** The owner keeps the name: the game stays a free browser game with optional donations.
  - No exact match found: Apple App Store (US, UK, Greece), Google Play (US), Steam, itch.io, GitHub, US trademark search.
  - Same name, different field: torchdeck.com, a web design business (domain registered 2026-11-02).
  - Similar game names: Torchlight (live US trademarks for video games), Torchlit (card game), Torchwick (browser dungeon crawler).
  - Not checked: UK, EU and Canadian trademarks (TMview refused the automated search), and the logo.
  - Look again before an app-store release, ads, paid extras or registering the name. GitHub Pages' terms allow donation links.
- Print colours (CMYK) are unproofed; no Pantone match.
- Hosting: GitHub Pages at https://nkalaitzian.github.io/torchdeck/ (public repo). `Deploy to GitHub Pages` publishes `main` after `CI` passes. Commits use the noreply address `8267313+nkalaitzian@users.noreply.github.com` (history rewritten 2026-12-22).

## Starting a new chat

Paste:

> Work in `D:\Development\torchdeck`. Read `AGENTS.md`, then only the files its table lists for this task: [your task].
