# Agent instructions - Torchdeck

A solo card dungeon crawler for the browser and phones. TypeScript + Vite, plain DOM and CSS, static site, no server.

## Where to go

The original build and every plan so far are done. Open only the row you need; paths are from the repo root.

| Task | Read |
|------|------|
| Change a rule or hero | [design](docs/superpowers/specs/2026-12-21-torchdeck-design.md) (Rules section; for a new hero also [new heroes](docs/superpowers/specs/2026-12-22-new-heroes-design.md)), [heroes.ts](src/rules/heroes.ts), [game.ts](src/rules/game.ts), [solver.ts](src/rules/solver.ts); for a Free Run twist [twists](docs/superpowers/specs/2026-12-22-twists-design.md) and [twists.ts](src/rules/twists.ts) (twist rules live in game.ts only, the solver refuses them) |
| Endless mode | [endless](docs/superpowers/specs/2026-12-22-endless-design.md), [endless.ts](src/rules/endless.ts), [upgrade.ts](src/ui/upgrade.ts) (the solver refuses it) |
| Seeds or daily decks | [winnable dailies](docs/superpowers/specs/2026-12-22-winnable-dailies-design.md), [showing a winning run](docs/superpowers/specs/2026-12-22-winning-run-design.md) and [watch.ts](src/ui/watch.ts), [seed.ts](src/rules/seed.ts), [daily.ts](src/rules/daily.ts), [the generator](scripts/dailies.ts) |
| Change a screen | [design](docs/superpowers/specs/2026-12-21-torchdeck-design.md) (Screens), its file in [src/ui](src/ui/); also [end screen](docs/superpowers/specs/2026-12-21-end-screen-stats-design.md) or [menu and About](docs/superpowers/specs/2026-12-22-game-menu-about-design.md) |
| The tutorial | [tutorial](docs/superpowers/specs/2026-12-22-tutorial-design.md), [tutorial.ts](src/ui/tutorial.ts) (its texts state exact numbers for its fixed deck) |
| Keyboard, controller | [spec](docs/FUTURE.md#11-keyboard-and-controller-play), [controls.ts](src/ui/controls.ts): it presses the buttons on the screen by their selectors, so a renamed class must change there too |
| Themes, logo, icons | [brand kit](docs/brand/README.md), [themes.css](src/styles/themes.css), [mockups](docs/mockups/) |
| Music, effects, sound settings | [sound and music](docs/superpowers/specs/2026-12-22-sound-and-music-design.md), [audio.ts](src/audio.ts), [settings.ts](src/ui/settings.ts) |
| Feats | [spec](docs/FUTURE.md#9-feats), [feats.ts](src/rules/feats.ts) (ids are saved: never change or reuse one), [storage.ts](src/storage.ts) (`earnedFeats`) |
| Saved runs and bests | [storage.ts](src/storage.ts) |
| Offline and install | [sw.js](public/sw.js), [its cache version](scripts/stamp-sw.ts), [its test](tests/sw.test.ts) |
| What's new page, releases, tags | [what's new](docs/superpowers/specs/2026-12-22-whats-new-design.md), [changelog.ts](src/changelog.ts) |
| Pick what to build next | [future designs](docs/FUTURE.md): checklist and intended behaviour; tick it off there when it ships |
| Add a feature | [design](docs/superpowers/specs/2026-12-21-torchdeck-design.md), then a new spec in [specs](docs/superpowers/specs/) and a plan in [plans](docs/superpowers/plans/) |
| Status, open items, past rulings, machine quirks | [handover](docs/HANDOVER.md) |

The design wins any disagreement with a plan. While a plan is under way, `.superpowers/sdd/<plan name>/progress.md` (git-ignored) records which tasks are complete; trust it and `git log` over memory.

## Rules

- Features go on their own branch and reach `main` through a pull request; merge it once CI passes, without asking (this publishes the live game). If CI fails, fix it first; never merge on red. Small fixes and docs go directly on `main`. Keep history linear. After **every** plan task, run the per-task routine below; the owner approved its commit and push for every task, so don't ask each time.
- Every feature adds a release to `src/changelog.ts` in its pull request, written for players. Once merged, tag that commit and push the tag: `git tag -a v<version> -m "<the release's title>"`. Never move a published tag.
- Every feature that changes how a run is played or won (a mode, hero, twist or rule) also gets its feats checked, in the same pull request: do the ones in `src/rules/feats.ts` still make sense there, and does it deserve one of its own? A new mode always does. The owner approves new names and goals.
- Ask before anything else hard to undo or outward-facing: publishing, deleting files, history rewrites, force pushes. A history rewrite deletes ignored-but-previously-tracked files from disk: back them up first.
- Explain choices plainly with a recommendation; keep answers short and action-first.
- Follow the current plan task by task, test first; the design doc is the authority when the plan is unclear. Mark the plan `Status: done` under its title when it ships.
- Keep the game original: never use the name *Scoundrel* except the one credit line, shown in How to play and About (and the README); don't call it *Card Crawl*.
- A theme change updates everything that shows it, in the same commit: `src/styles/themes.css`, the colour table and text in the [design](docs/superpowers/specs/2026-12-21-torchdeck-design.md), `docs/mockups/themes.html` and its `themes.png` (render it at 960x720 with the Edge command in the [handover](docs/HANDOVER.md)), and any README picture in `docs/screenshots/` that shows the changed part. `tests/themes.test.ts` compares the card colours; look at the pictures yourself.
- Never redraw the logo or icons: copy them from `docs/brand/`.
- Challenge links are permanent too: never change what an existing link opens (`src/rules/link.ts`).
- Seeds are permanent: don't change the code format, hash, PRNG, date-to-hero or shuffle. Each daily's code and hero come from `src/rules/dailies.json` (proven winnable); never edit an entry less than 3 days ahead. Extend it with `npm run dailies` (about 15 minutes for a year); after a rules change, `npm run dailies -- --redo-from <date>`; CI fails when fewer than 60 days remain. A date missing from the table falls back to the original derivation. Changing `LAUNCH_DATE` renumbers every daily. Heroes: append to `HERO_ORDER` only; every hero rule lives in both `src/rules/game.ts` and `src/rules/solver.ts` (the solver agreement test checks them).
- `docs/source/` and `docs/brand/tests/` are local-only and git-ignored; keep them out of commits.
- On Windows here, use `python3`, not `python`.
- Keep the Playwright browser silent: it runs on the owner's computer while they do other things. Before the first `goto` of every session, and again after closing the browser, run `await page.context().addInitScript(() => { delete window.AudioContext; delete window.webkitAudioContext; })`. Skip it only to check the sound itself, and warn the owner first.
- When opening a PR, always put screenshots of the change in its description. Upload them with `gh pr create --attach ./shot.png` (or `gh pr edit --attach`); a `![alt](./shot.png)` in the body is rewritten to the uploaded image. Don't commit them.

## Per-task routine (owner's standing instruction, 2026-12-21)

After each plan task, before starting the next one:

1. **Verify:** `npm run check` passes (lint, type check, tests), `npm run build` exits 0, and the dev server page loads, and the changed screen looks right at 360x740 (Playwright screenshot). If the owner's dev server is already running (usually :5173; Vite refuses a second one), use it and leave it running; otherwise start `npx vite --port 5179` and stop it afterwards.
2. **Commit** the task on the feature branch (plan's commit message) and add its line to the progress ledger.
3. **Push** the feature branch; after the last task, open the pull request and merge it once CI passes. If a push is rejected, stop and ask; never force-push.
4. **Report** to the owner what now works, then start the next task.

## Commands

`npm run dev`, `npm test`, `npm run lint` (oxlint), `npm run typecheck` (strict, includes tests), `npm run check` (all three), `npm run build`.

GitHub Actions: `CI` runs lint, type check, tests and build on every push and pull request; `Deploy to GitHub Pages` publishes `main` to https://nkalaitzian.github.io/torchdeck/ only after CI passes.
