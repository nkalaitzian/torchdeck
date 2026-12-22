# Sound and music - design

Status: approved by the owner, 2026-12-22

## Intent

Background music and sound effects that make the dungeon feel alive. Each theme has its own music; the player can change it in a new Settings modal. The owner listened to the tracks and effects on a throwaway page before anything was built.

## Goals

- Three music tracks, one matched to each theme.
- An effect for every move in the dungeon.
- A Settings modal for sound, reachable mid-run.

## Non-goals

- Theme choice in Settings: the three dots stay on Home (owner's decision).
- Audio files, a sound library, separate music per hero or per screen.

## Anti-goals

- Sound that can't be silenced quickly, or that keeps playing in a pocket or a hidden tab.
- Information given only by sound. Every effect accompanies something already shown and announced.

## Approaches

| Option | Trade-off | Outcome |
|---|---|---|
| Sound generated in the browser (Web Audio) | Nothing to download or license, works offline; less rich than recordings | **Used:** it is what the owner heard |
| Recorded audio files | Richer; adds downloads, licences and offline caching work | Not used |
| Settings for sound only | Theme stays one tap away on Home | **Picked by the owner** |
| Settings for theme and sound | One place for everything; theme takes more taps | Not picked |

## Music

| Theme | Track |
|---|---|
| Torchlit | Torchlight |
| Parchment | Old lute |
| Bold flat | The deep |

- The default choice, **Match theme**, follows the theme dots at once. A track the player picks stays when the theme changes.
- Music plays on every screen and does not restart when the screen changes. Changing track fades the old one out.
- It dips briefly under the win and death sounds. *(Builder's call.)*

## Effects

The 14 effects from the listening page. Only Take damage changed: it is a little softer, because it distorted at full volume.

| Moment | Effect |
|---|---|
| A monster's fight choices open | Tap |
| Weapon equipped | Equip |
| Potion raises health / does nothing | Heal / Wasted |
| Fireball | Fireball |
| The Barbarian's Rage | Weapon kill |
| Monster beaten with no damage (weapon or shield) | Clean kill |
| Monster beaten with the weapon, some damage | Weapon kill |
| Monster beaten bare-handed, some damage | Take damage |
| The Warlock heals from a kill | Heal, just after the kill's own effect |
| Room completed, or a run started or restarted | Deal, just after the move's own effect |
| Flee / blocked flee / undo | Flee / Blocked / Undo |
| Run won / lost | Win / Death; death replaces the move's own effect |

Damage and healing are read from the run's `damageTaken` and `healed`, not from the change in health: the Warlock's heal can hide a hit. The spoken message and the health bar's flash use the same numbers.

## Settings modal

```
Settings
Music
(•) Match theme: Torchlight
( ) Torchlight
( ) Old lute
( ) The deep
( ) Off
Music volume    ----o-----
Effects volume  -------o--
          [ Done ]
```

- Opened by a **Settings** row under Past Dailies on Home (a gear at the top right looked out of place to the owner) and a **Settings** link in the pause menu. It looks like the pause menu's sheet.
- Done, Escape or a tap outside closes it, back to Home or the pause menu, with focus on the control that opened it.
- Unselected radio buttons are dark in the dark themes, not white.
- Changes are heard and saved at once. Releasing the effects slider plays a sample effect. Effects volume 0 means no effects.

## Behaviour

- **First visit:** sound on, music volume 40, effects volume 70 (out of 100). Browsers block sound before the first tap or key press, so music starts then, including when a saved run opens straight into the dungeon.
- **Hidden tab or locked phone:** all sound pauses, and resumes on return. If the phone refuses, the next tap resumes it.
- **No Web Audio, or it fails:** the game plays on silently.
- **Saved:** music choice and both volumes, in `src/storage.ts`. A missing or invalid value falls back to its default.

## Code

- `src/audio.ts`: the sound engine and the only file that touches Web Audio. It lives outside the screens, so redraws never interrupt it.
- `src/ui/settings.ts`: the modal.
- `src/ui/dungeon.ts` picks the effect for each move; `src/ui/app.ts` starts audio and tells it when the theme changes.
- Rules, seeds and dailies are untouched.

## Checks

- Tests: the effect for each kind of move (including the Warlock and Paladin cases), saved settings and their fallbacks, match-theme against a fixed track, the modal's opening, closing and focus, and silence without Web Audio.
- Screenshots at 360x740 of Settings, Home and the pause menu in all three themes.
- **The owner plays a run with sound on the dev server before the pull request is merged,** since merging publishes the game.

## Docs to update when it ships

- The original design's non-goals (sound and music), the menu design's "Settings in the menu" non-goal, the `AGENTS.md` task table and the handover.
