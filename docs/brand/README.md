# Torchdeck brand kit

**The mark:** the *Flame card*. A playing card with a flame cut out of it: the deck is the torch. Two small diamonds in opposite corners are the card's index and the mark's ownable detail.

![Brand board](board.png)

## Files

| File | Use |
|------|-----|
| `logo/symbol-char.svg` | Symbol on light backgrounds (Parchment theme, print) |
| `logo/symbol-ember.svg` | Symbol on dark backgrounds (primary) |
| `logo/symbol-cream.svg`, `logo/symbol-white.svg` | Symbol on dark or coloured backgrounds (Bold flat uses white) |
| `logo/symbol-small-*.svg` | **Small-size cut** for anything under 48 px: bigger flame, no core, no corner diamonds |
| `logo/wordmark-char.svg`, `logo/wordmark-cream.svg`, `logo/wordmark-white.svg` | Wordmark alone, drawn as outlines (no font needed) |
| `logo/lockup-horizontal-*.svg` | Symbol + wordmark side by side. `-char` for light, `-ember` transparent for dark, `-dark` with its own Char background, `-white` one-colour reversed (Bold flat) |
| `logo/lockup-stacked-*.svg` | Symbol above wordmark; same three variants. In-game title uses `lockup-stacked-ember.svg` |
| `logo/app-icon.svg`, `logo/app-icon-maskable.svg` | Full-bleed app icons; the maskable one keeps the mark inside the centre 80 % safe zone |
| `logo/favicon.svg` | Browser favicon (small-size cut on a rounded Char tile) |
| `export/favicon.ico` | 16, 32 and 48 px in one file |
| `export/favicon-16.png`, `-32`, `-48` | Individual favicon PNGs |
| `export/apple-touch-icon.png` | 180 × 180, iOS home screen |
| `export/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | Web app manifest icons |
| `export/symbol-ember-1024.png`, `lockup-horizontal-dark-1200.png` | Social previews, store pages, posts |
| `gen-logo.js` | Regenerates every SVG in `logo/` from one geometry: `node docs/brand/gen-logo.js docs/brand/logo` |
| `concepts/` | The three explored directions, kept for the record |

## Colour

| Name | HEX | RGB | CMYK (approx.) | Role |
|------|-----|-----|----------------|------|
| Ember | `#F5B041` | 245 176 65 | 0 28 73 4 | The mark on dark |
| Char | `#120C08` | 18 12 8 | 0 33 56 93 | Backgrounds, the mark on light |
| Cream | `#F3DCB0` | 243 220 176 | 0 10 28 5 | Wordmark on dark (files named `-cream`). Not the Parchment theme background, which is `#EFE2C4` |

Contrast: Ember on Char 10.3:1, Cream on Char 14.5:1, Char on the Parchment theme 15.1:1, white on Bold flat 15.5:1. **Ember on the Parchment theme (`#EFE2C4`) is 1.5:1: never use it.** CMYK values are converted, not proofed, and no Pantone match was made: proof before any print run.

## Clear space and minimum sizes

- **Clear space:** keep empty space on every side equal to **twice the height of a corner diamond** (about a third of the card's width). The wordmark needs the same space around the whole lockup.
- **Minimum sizes:** symbol 16 px (use the small-size cut below 48 px); horizontal lockup 120 px wide; stacked lockup 64 px wide; wordmark alone 80 px wide.

## In the game

- Home screen title: `lockup-stacked-ember.svg` in Torchlit; `lockup-stacked-char.svg` in Parchment; `lockup-stacked-white.svg` in Bold flat. Vite does not serve `docs/`: copy the files the game uses into `public/brand/`.
- `<head>`:

```html
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="theme-color" content="#120C08">
```

- Manifest `icons`: `icon-192.png` (192x192), `icon-512.png` (512x512), `icon-maskable-512.png` (512x512, `"purpose": "maskable"`).

## Don't

- Recolour the card in anything outside the palette, or add gradients, glows or shadows to the mark itself (the Torchlit theme's glow belongs to the page, not the logo).
- Put Ember on the Parchment theme or other light backgrounds.
- Use the full mark (with core and diamonds) under 48 px: switch to the small-size cut.
- Stretch, rotate, outline or redraw the flame; fill the flame hole with another colour.
- Rebuild the wordmark in a font: it is custom-drawn outlines.

## Test results (2026-12-21)

- **SVG audit** (logo skill `svg_audit.py`): every symbol, lockup and icon scores 100/100; the wordmark 99/100 (only the "extra-wide, provide stacked and symbol versions" note, already covered). The R leg was snapped from 46.5° to 45° to pass.
- **Pixel test:** the full symbol muddies at 16 px (core and diamonds blur), which is why the small-size cut exists; the small cut reads at 16 px.
- **Squint and one-colour:** the card silhouette and flame survive blur, greyscale, black-only and white-only.
- **Shelf test** against flame and gaming marks (Firebase, Inferno, Prometheus, SparkPost, Lit, Steam): no look-alike; it is the only upright card shape among round flame marks. Sheets are kept locally in `tests/` (git-ignored: they embed third-party logos).
- **Rotated 180°:** the upside-down flame reads a little like a map pin. Harmless for a mark that is never shown rotated.
- **Light on dark** (2026-12-22): light shapes on dark look heavier, so `gen-logo.js` thins every `-ember`, `-cream`, `-white` and `-dark` file and both app icons by about 4 % of stroke weight. The `-char` files are the untouched originals. The small-size cut and favicons are not thinned: under 48 px the difference is a few hundredths of a pixel. So don't recolour a `-char` file for a dark background: use the file made for it.

## Open items

- Trademark search for the name and the mark has not been done (trademark databases plus a reverse image search).
- Print colours are unproofed (see Colour).
