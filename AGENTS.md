# Agent instructions - Torchdeck

A solo card dungeon crawler for the browser and phones. TypeScript + Vite, plain DOM and CSS, static site, no server.

## Before doing anything

Read `docs/HANDOVER.md`. It has the status, the owner's working rules, machine quirks and open items, and lists the rest in order:

1. `docs/superpowers/specs/2026-12-21-torchdeck-design.md` - the approved design; it wins any disagreement.
2. `docs/superpowers/plans/2026-12-21-torchdeck.md` - the build plan (11 test-first tasks).
3. `docs/brand/README.md` - logo, colours, icons.

If the build is under way, `.superpowers/sdd/2026-12-21-torchdeck/progress.md` records which plan tasks are complete; trust it and `git log` over memory.

## Rules

- Work directly on `main`: one person, linear history, no feature branches. After **every** plan task, run the per-task routine below; the owner approved its commit and push for every task, so don't ask each time.
- Ask before anything else hard to undo or outward-facing: publishing, deleting files, history rewrites, force pushes.
- Follow the build plan task by task, test first; the design doc is the authority when the plan is unclear.
- Keep the game original: never use the name *Scoundrel* except the one credit line, shown in How to play and About (and the README); don't call it *Card Crawl*.
- Never redraw the logo or icons: copy them from `docs/brand/`.
- Seeds are permanent: don't change the code format, hash, PRNG, date-to-hero or shuffle. Each daily's code and hero come from `src/rules/dailies.json` (proven winnable); never edit an entry less than 3 days ahead. Extend it with `npm run dailies` (about 15 minutes for a year); CI fails when fewer than 60 days remain. A date missing from the table falls back to the original derivation. Heroes: append to `HERO_ORDER` only; every hero rule lives in both `src/rules/game.ts` and `src/rules/solver.ts` (the solver agreement test checks them).
- `docs/source/` and `docs/brand/tests/` are local-only and git-ignored; keep them out of commits.
- On Windows here, use `python3`, not `python`.
- When opening a PR, always put screenshots of the change in its description. Upload them with `gh pr create --attach ./shot.png` (or `gh pr edit --attach`); a `![alt](./shot.png)` in the body is rewritten to the uploaded image. Don't commit them.

## Per-task routine (owner's standing instruction, 2026-12-21)

After each plan task, before starting the next one:

1. **Verify:** `npm run check` passes (lint, type check, tests), `npm run build` exits 0, and the dev server page loads, and the changed screen looks right at 360x740 (Playwright screenshot). If the owner's dev server is already running (usually :5173; Vite refuses a second one), use it and leave it running; otherwise start `npx vite --port 5179` and stop it afterwards.
2. **Commit** the task on `main` (plan's commit message) and add its line to the progress ledger.
3. **Push:** `git push origin main`. If it is rejected, stop and ask; never force-push.
4. **Report** to the owner what now works, then start the next task.

## Commands

`npm run dev`, `npm test`, `npm run lint` (oxlint), `npm run typecheck` (strict, includes tests), `npm run check` (all three), `npm run build`.

GitHub Actions: `CI` runs lint, type check, tests and build on every push and pull request; `Deploy to GitHub Pages` publishes `main` to https://nkalaitzian.github.io/torchdeck/ only after CI passes.
