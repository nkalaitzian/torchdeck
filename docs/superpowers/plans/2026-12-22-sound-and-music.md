# Sound and music - implementation plan

**Status: done (2026-12-22).** History only: do not execute it. The code and specs win where they differ.

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (native, one session), with the owner's per-task routine in `AGENTS.md`.

**Goal:** Theme-matched music, an effect for every dungeon move, and a Settings modal for sound.

**Architecture:** `src/audio.ts` holds the engine (ported from the listening page the owner approved) and a small player that lives outside the screens. Screens only call `playEffect` and `setSound`; the theme is read from `<html data-theme>`. Settings opens as a layer over the current screen.

**Tech stack:** TypeScript, Web Audio API, plain DOM and CSS. No new dependency, no audio files.

**Spec:** `docs/superpowers/specs/2026-12-22-sound-and-music-design.md`

## Global constraints

- Theme to track: torchlit `torch` "Torchlight", parchment `lute` "Old lute", flat `deep` "The deep".
- Defaults: music `match`, music volume 40, effects volume 70 (0-100).
- Theme dots stay on Home. The sounds match the listening page.
- No Web Audio, or a failure in it: the game plays on silently.
- Rules, seeds and dailies are untouched.
- **Do not merge until the owner has played a run with sound on.** This overrides the usual merge when CI passes.

## Review focus

1. Storage blocked (private mode): Off and the volumes must still work for the visit, so the live settings stay in memory (Task 1 test).
2. Audio suspended for a while: effects must not queue up and all play at once on return (Task 1 test).
3. Tab hidden before the first tap, or a tap while hidden: no sound starts (Task 1 test).
4. The Warlock's heal cancels the damage: still a hit, not a clean kill (Task 2 test).
5. Settings opened over the pause menu: Escape closes Settings only, not the menu too (Task 3 test).

## Task 1: audio engine, saved settings, music by theme

**Files:** create `src/audio.ts`, `tests/audio.test.ts`; modify `src/storage.ts`, `src/ui/app.ts`, `tests/storage.test.ts`.

**Produces:**
- `storage.ts`: `type TrackId = 'torch' | 'lute' | 'deep'`; `type MusicChoice = 'match' | TrackId | 'off'`; `interface Sound { music: MusicChoice; musicVolume: number; effectsVolume: number }`; `loadSound(): Sound`; `saveSound(s: Sound): void` (one JSON key, `sound`).
- `audio.ts`: `type EffectId` (the 14 ids); `TRACK_NAMES: Record<TrackId, string>`; `themeTrack(): TrackId`; `wantedTrack(s: Sound): TrackId | null` (null for Off); `createEngine(ctx: BaseAudioContext)`; `startAudio(): void`; `getSound(): Sound`; `setSound(change: Partial<Sound>): void`; `refreshMusic(): void`; `playEffect(...ids: EffectId[]): void` (later ids start 0.35 s apart).

- [ ] Tests: `loadSound` defaults, round trip, and per-field fallback for bad JSON, an unknown track, and volumes that are not numbers from 0 to 100.
- [ ] Tests: `wantedTrack` follows each theme on `match`, ignores the theme on a fixed track, is null for `off`.
- [ ] Tests with a fake `AudioContext`: none made before a gesture or while hidden; made on `pointerup`; hiding suspends and showing resumes; an effect asked for while suspended plays only if audio resumes within 500 ms; `setSound` works when `localStorage` throws; without `AudioContext` nothing throws.
- [ ] Run them, see them fail; implement; `start()` calls `startAudio()`, `setTheme` calls `refreshMusic()`; run them, see them pass.
- [ ] Per-task routine; commit `feat: theme-matched background music`.

## Task 2: dungeon effects

**Files:** modify `src/ui/dungeon.ts`, `src/ui/app.ts`, `src/ui/pick.ts`; create `tests/ui/effects.test.ts`.

**Consumes:** `playEffect`, `EffectId`. **Produces:** `effectsFor(s: GameState, next: GameState, c: Card, how: How): EffectId[]` exported from `dungeon.ts`.

- [ ] Tests for `effectsFor`: equip; heal; waste; fireball; clean; slash; hurt; Warlock hit of 1 healed back is `slash` or `hurt`, never `clean`; Paladin shield to 0 is `clean`; third card adds `deal`; death is `['death']` alone; the winning move adds `win`.
- [ ] Tests with `playEffect` mocked: opening the chooser plays `tap` (closing it plays nothing), blocked flee `blocked`, flee `flee`, undo `undo`, entering a new run and restarting `deal`.
- [ ] Fail, implement, pass; per-task routine; commit `feat: sound effects for every dungeon move`.

## Task 3: Settings modal and docs

**Files:** create `src/ui/settings.ts`, `tests/ui/settings.test.ts`; modify `src/ui/home.ts`, `src/ui/dungeon.ts`, `src/styles/base.css`, `src/styles/themes.css`; docs listed in the spec.

**Consumes:** `getSound`, `setSound`, `themeTrack`, `TRACK_NAMES`, `playEffect`. **Produces:** `openSettings(opener: HTMLElement): void`: adds the layer after the current screen, makes that screen `inert`, and undoes both on close.

- [ ] Tests: the Home gear (`aria-label="Settings"`) and the pause menu's Settings link open it with the chosen music focused; the match row names the theme's track; choosing music and moving sliders save at once; releasing the effects slider plays `slash`; Done, Escape and the backdrop close it with focus back on the opener; Escape over the pause menu leaves the pause menu open.
- [ ] Fail, implement, pass. The sheet scrolls when the screen is short; unselected radios are dark in dark themes.
- [ ] Docs: original design non-goal, menu design non-goal, `AGENTS.md` table row, handover.
- [ ] Per-task routine with screenshots in all three themes; commit `feat: Settings for music and effects`; push; open the pull request with screenshots; **stop for the owner to listen**.
