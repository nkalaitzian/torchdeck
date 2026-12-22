# What's new page and release tags - design

Status: done. Mockup, layout and titles approved by the owner on 2026-12-22.

## Intent

Players can see what changed since they last looked, and every release has a git tag with the same title they read.

## Approaches

- **A. Links on their own row above the theme dots (chosen).** Owner's addition: one row when the screen is wide enough.
- B. One row with the shorter label "News": rejected, it needs theme dots smaller than 44 px.

## Behaviour

- **Home:** "What's new" next to About. With unread releases it is a highlighted pill with their number; otherwise a plain link.
- **Page:** releases newest first. Unread ones come first, outlined and marked "New", then "Earlier updates". Opening the page marks everything as read; the marks stay until it is left. Back stays at the bottom of the screen, and releases blur as they scroll behind it (owner, 2026-12-22).
- **First time:** a player from before this page starts with everything up to 1.10 read, so only the page itself is unread (owner's decision). A brand-new player starts with nothing unread.
- A saved version the build doesn't know (from a newer build) counts as read and is kept.

## Data

- `src/changelog.ts` is the one list of releases: version, date, title, items.
- `seen` in local storage holds the newest version read. It is not part of the progress export.

## Releases and tags

- Every feature adds a release to `src/changelog.ts`, in words a player understands, in the same pull request. Fixes and docs don't need one.
- After it merges, tag that commit: annotated, `v<version>`, with the release's title as the message. Never move or rename a published tag.
