# Agent instructions - Torchdeck

A solo card dungeon crawler for the browser and phones. TypeScript + Vite, plain DOM and CSS, static site, no server.

## Before doing anything

Read `docs/HANDOVER.md`. It has the status, the owner's working rules, machine quirks and open items, and lists the rest in order:

1. `docs/superpowers/specs/2026-12-21-torchdeck-design.md` - the approved design; it wins any disagreement.
2. `docs/superpowers/plans/2026-12-21-torchdeck.md` - the build plan (11 test-first tasks).
3. `docs/brand/README.md` - logo, colours, icons.

If the build is under way, `.superpowers/sdd/2026-12-21-torchdeck/progress.md` records which plan tasks are complete; trust it and `git log` over memory.

## Rules

- Build on `feat/v1`. After **every** plan task, run the per-task routine below; the owner approved its commit, merge and push for every task, so don't ask each time.
- Ask before anything else hard to undo or outward-facing: publishing, deleting files, history rewrites, force pushes.
- Follow the build plan task by task, test first; the design doc is the authority when the plan is unclear.
- Keep the game original: never use the name *Scoundrel* except the one credit line in How to play; don't call it *Card Crawl*.
- Never redraw the logo or icons: copy them from `docs/brand/`.
- Seeds are permanent once Daily #1 ships: don't change the code format, hash, PRNG, date derivations or shuffle.
- `docs/source/` and `docs/brand/tests/` are local-only and git-ignored; keep them out of commits.
- On Windows here, use `python3`, not `python`.

## Per-task routine (owner's standing instruction, 2026-12-21)

After each plan task, before starting the next one:

1. **Verify:** `npm test` passes, `npm run build` exits 0, and the dev server page loads (`npx vite --port 5179`, then check it, e.g. headless Edge `--dump-dom`; once there are screens, look at the changed one). Stop the dev server afterwards.
2. **Commit** the task on `feat/v1` (plan's commit message) and add its line to the progress ledger.
3. **Merge to main:** `git checkout main && git merge --ff-only feat/v1 && git checkout feat/v1`. If it can't fast-forward, stop and ask.
4. **Push both:** `git push origin main feat/v1`.
5. **Report** to the owner what now works, then start the next task.

## Commands

`npm run dev`, `npm test`, `npm run build`.
