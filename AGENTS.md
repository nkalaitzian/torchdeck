# Agent instructions - Torchdeck

A solo card dungeon crawler for the browser and phones. TypeScript + Vite, plain DOM and CSS, static site, no server.

## Before doing anything

Read `docs/HANDOVER.md`. It has the status, the owner's working rules, machine quirks and open items, and lists the rest in order:

1. `docs/superpowers/specs/2026-12-21-torchdeck-design.md` - the approved design; it wins any disagreement.
2. `docs/superpowers/plans/2026-12-21-torchdeck.md` - the build plan (11 test-first tasks).
3. `docs/brand/README.md` - logo, colours, icons.

If the build is under way, `.superpowers/sdd/2026-12-21-torchdeck/progress.md` records which plan tasks are complete; trust it and `git log` over memory.

## Rules

- Work on `feat/v1`, never directly on `main`. Commit and push only when the owner asks.
- Ask before anything hard to undo or outward-facing: pushes, publishing, deleting files, history rewrites.
- Follow the build plan task by task, test first; the design doc is the authority when the plan is unclear.
- Keep the game original: never use the name *Scoundrel* except the one credit line in How to play; don't call it *Card Crawl*.
- Never redraw the logo or icons: copy them from `docs/brand/`.
- Seeds are permanent once Daily #1 ships: don't change the code format, hash, PRNG, date derivations or shuffle.
- `docs/source/` and `docs/brand/tests/` are local-only and git-ignored; keep them out of commits.
- On Windows here, use `python3`, not `python`.

## Commands

None yet: the Vite project is created in plan Task 1. After that: `npm run dev`, `npm test`, `npm run build`.
