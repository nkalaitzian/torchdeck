# Torchdeck Implementation Plan

**Status: done (2026-12-22).** History only: do not execute it. The code and specs win where they differ.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A playable, installable browser card dungeon with Daily and Free (seeded) runs, four heroes and three themes.

**Architecture:** A pure, DOM-free rules engine in `src/rules/` (deck, seeds, game state as immutable values, actions return new state), unit-tested with Vitest. A thin DOM layer in `src/ui/` renders one screen at a time from state and calls engine actions. `src/storage.ts` is the only file that touches `localStorage`.

**Tech Stack:** TypeScript, Vite (vanilla-ts template), Vitest + jsdom for tests. No UI framework, no other runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-21-torchdeck-design.md`. Mockups: `docs/mockups/themes.html`, `docs/mockups/start-screen.html`.

## Global Constraints

- Plain DOM and CSS; no UI framework, no game engine, no runtime dependencies.
- Static site; all state in `localStorage`; no server calls.
- The game name is "Torchdeck". The original solitaire's name appears only in the How to play credit line.
- Portrait phone first, 360 px wide minimum; tap targets at least 44 px; cards are `<button>`s with accessible names like "Monster, Goblin, 9".
- Respect `prefers-reduced-motion`.
- Hero numbers live only in `src/rules/heroes.ts`.
- Seed contract: code format, hash, PRNG, date-to-code, date-to-hero and shuffle must never change after Daily #1; pinned by snapshot tests in Task 2.
- Default theme: Torchlit. Theme colours copied from `docs/mockups/themes.html`.
- Logo and icons come only from `docs/brand/` (see `docs/brand/README.md`); never redraw them. Vite does not serve `docs/`: copy what the game uses into `public/brand/`.

## Review Focus

1. **Junk seed input** (lowercase, spaces, dashes, `I/L/O`, emoji, 500 characters, only spaces): always yields a valid 8-char code, never throws; only-spaces counts as blank. Test in Task 2.
2. **Corrupt or old saved data** (unparseable JSON, a saved run missing fields): the app starts at Home and discards it, never a blank screen. Test in Task 6.
3. **Deck runs out:** final room with fewer than 4 cards, flee disabled with reason "Last room", victory exactly when the last card resolves. Test in Task 3/4.
4. **Health hits exactly 0** mid-room: death immediately, no further actions accepted. Test in Task 4.
5. **Clipboard unavailable** (plain http, older iOS): Copy share shows the text in a selectable box instead of failing silently. Test in Task 10.

---

### Task 1: Scaffold and deck

**Files:**
- Create: project via `npm create vite@latest . -- --template vanilla-ts` (keep `.gitignore`, `docs/`), then delete the template's demo `counter.ts`, `typescript.svg`, demo CSS.
- Create: `src/rules/cards.ts`, `tests/rules/cards.test.ts`
- Modify: `package.json` scripts: `"test": "vitest run"`; dev deps `vitest`, `jsdom`.

**Interfaces:**
- Produces:
  - `type Suit = 'C' | 'S' | 'H' | 'D'`
  - `type Kind = 'monster' | 'potion' | 'weapon'`
  - `interface Card { id: string; suit: Suit; rank: number; kind: Kind; value: number }` (`id` = suit + rank, e.g. `"C14"`; `value` = rank for all kinds)
  - `buildDeck(): Card[]` in canonical order: suits C, S, H, D; ranks ascending.

- [ ] **Step 1: Write the failing test** `tests/rules/cards.test.ts`

```ts
import { buildDeck } from '../../src/rules/cards';
test('deck has 44 cards in the right roles', () => {
  const d = buildDeck();
  expect(d).toHaveLength(44);
  expect(d.filter(c => c.kind === 'monster')).toHaveLength(26);
  expect(d.filter(c => c.kind === 'potion').map(c => c.value)).toEqual([2,3,4,5,6,7,8,9,10]);
  expect(d.filter(c => c.kind === 'weapon').map(c => c.value)).toEqual([2,3,4,5,6,7,8,9,10]);
  expect(d.find(c => c.id === 'S14')!.value).toBe(14);
  expect(new Set(d.map(c => c.id)).size).toBe(44);
  expect(d[0].id).toBe('C2');
});
```

- [ ] **Step 2: Run `npm test`** - Expected: FAIL, module not found.
- [ ] **Step 3: Implement `buildDeck()`** in `src/rules/cards.ts`: C and S ranks 2-14 are monsters, H 2-10 potions, D 2-10 weapons.
- [ ] **Step 4: Run `npm test`** - Expected: PASS. Run `npm run build` - Expected: exits 0.
- [ ] **Step 5: Commit** `git add -A && git commit -m "feat: scaffold Vite app and build the 44-card deck"`

---

### Task 2: Seeds, shuffle and daily derivation (the contract)

**Files:**
- Create: `src/rules/seed.ts`, `src/rules/daily.ts`, `tests/rules/seed.test.ts`, `tests/rules/daily.test.ts`

**Interfaces:**
- Consumes: `buildDeck`, `Card` (Task 1); `HeroId` type is declared here as `type HeroId = 'knight' | 'cleric' | 'mage' | 'barbarian'` and `HERO_ORDER: HeroId[] = ['knight','cleric','mage','barbarian']`, exported from `src/rules/seed.ts` and re-exported by `heroes.ts` in Task 3.
- Produces (`seed.ts`):
  - `hash32(s: string): number` - FNV-1a 32-bit over UTF-16 code units, unsigned.
  - `mulberry32(seed: number): () => number` - returns floats in [0,1).
  - `codeFromString(s: string): string` - 8 Crockford chars from 40 bits: all 32 bits of `hash32('a:' + s)` followed by the low 8 bits of `hash32('b:' + s)`, most significant 5 bits first.
  - `parseSeedInput(input: string): string | null` - `null` when blank after trim; else uppercase, strip spaces and `-`, map `I`,`L` to `1` and `O` to `0`; if that matches `/^[0-9A-HJKMNP-TV-Z]{8}$/` return it, else `codeFromString(input.trim())`.
  - `randomCode(): string` - 8 chars from `crypto.getRandomValues`.
  - `formatCode(code: string): string` - `"7K3Q92XM"` to `"7K3Q-92XM"`.
  - `shuffleDeck(code: string): Card[]` - Fisher-Yates over `buildDeck()`: for `i` from 43 down to 1, `j = Math.floor(rand() * (i + 1))`, swap; `rand = mulberry32(hash32(code))`.
- Produces (`daily.ts`):
  - `LAUNCH_DATE = '2026-12-21'` - set to the real first-deploy date before shipping.
  - `localDateKey(now: Date): string` - local `YYYY-MM-DD`.
  - `dailyNumber(dateKey: string): number` - whole days from `LAUNCH_DATE` + 1 (compute via `Date.UTC` of both keys so DST cannot shift it).
  - `dailyCode(dateKey: string): string` = `codeFromString('daily:' + dateKey)`.
  - `dailyHero(dateKey: string): HeroId` = `HERO_ORDER[hash32('hero:' + dateKey) % 4]`.

- [ ] **Step 1: Write the failing tests**

```ts
// tests/rules/seed.test.ts
test('parseSeedInput normalises codes', () => {
  expect(parseSeedInput('  ')).toBeNull();
  expect(parseSeedInput('7k3q-92xm')).toBe('7K3Q92XM');
  expect(parseSeedInput('7K3Q 92XM')).toBe('7K3Q92XM');
  expect(parseSeedInput('ilo0-1111')).toBe('1100' + '1111');
});
test('any text becomes a valid code and never throws', () => {
  for (const s of ['pizza', '🔥🔥', 'x'.repeat(500), 'UUUU-UUUU']) {
    expect(parseSeedInput(s)).toMatch(/^[0-9A-HJKMNP-TV-Z]{8}$/);
  }
  expect(parseSeedInput('pizza')).toBe(parseSeedInput(' pizza '));
});
test('same code same deck, different code different deck', () => {
  expect(shuffleDeck('7K3Q92XM')).toEqual(shuffleDeck('7K3Q92XM'));
  expect(shuffleDeck('7K3Q92XM')).not.toEqual(shuffleDeck('7K3Q92XN'));
  expect(shuffleDeck('7K3Q92XM')).toHaveLength(44);
});
test('CONTRACT: pinned outputs never change', () => {
  expect(codeFromString('pizza')).toMatchInlineSnapshot();
  expect(shuffleDeck('7K3Q92XM').slice(0, 8).map(c => c.id)).toMatchInlineSnapshot();
  expect(shuffleDeck('0000ZZZZ').slice(0, 8).map(c => c.id)).toMatchInlineSnapshot();
});
// tests/rules/daily.test.ts
test('daily numbering and derivation', () => {
  expect(dailyNumber(LAUNCH_DATE)).toBe(1);
  expect(dailyNumber('2027-03-28')).toBe(dailyNumber('2027-03-27') + 1); // DST weekend
  expect(dailyCode('2026-12-25')).toBe(dailyCode('2026-12-25'));
  expect(localDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
});
test('CONTRACT: daily code and hero pinned', () => {
  expect([dailyCode('2026-12-25'), dailyHero('2026-12-25')]).toMatchInlineSnapshot();
  expect([dailyCode('2027-01-01'), dailyHero('2027-01-01')]).toMatchInlineSnapshot();
});
```

- [ ] **Step 2: Run `npm test`** - Expected: FAIL, modules not found.
- [ ] **Step 3: Implement `seed.ts` and `daily.ts`** to the signatures above.
- [ ] **Step 4: Run `npx vitest run -u` once** to write the inline snapshots, then `npm test` - Expected: PASS. Read the written snapshots: they must be 8-char codes and card ids, not `undefined`.
- [ ] **Step 5: Commit** `git commit -am "feat: seed codes, seeded shuffle and daily derivation (pinned contract)"` (add new files first).

---

### Task 3: Heroes, new game, rooms and flee

**Files:**
- Create: `src/rules/heroes.ts`, `src/rules/game.ts`, `tests/rules/rooms.test.ts`

**Interfaces:**
- Consumes: `Card`, `shuffleDeck`, `HeroId`, `HERO_ORDER`.
- Produces (`heroes.ts`):
  - `interface Hero { id: HeroId; name: string; ability: string; startHealth: number; canFlee: boolean; fireballs: number; fireballMax: number; weaponHitsEqual: boolean; secondPotionHalf: boolean }`
  - `HEROES: Record<HeroId, Hero>` with: knight 20/flee/0/-/equal=true; cleric 20/flee/secondPotionHalf=true; mage 20/flee/fireballs 2, fireballMax 7; barbarian 26/canFlee=false. Ability text as in the spec's Heroes table.
- Produces (`game.ts`):
  - `type Mode = 'daily' | 'free'`
  - `interface GameState { v: 1; mode: Mode; dateKey: string | null; code: string; hero: HeroId; health: number; maxHealth: number; deck: Card[]; room: Card[]; resolvedInRoom: number; potionUsedInRoom: number; fledLastRoom: boolean; finalRoom: boolean; weapon: { card: Card; lastKill: number | null } | null; fireballs: number; cleared: number; status: 'playing' | 'won' | 'dead' }`
  - `newGame(opts: { mode: Mode; code: string; hero: HeroId; dateKey?: string }): GameState` - shuffles, deals first room.
  - `canFlee(s: GameState): { ok: boolean; reason?: string }` - reasons, checked in this order: `"Barbarians never flee"`, `"Last room"`, `"Already fled last room"`, `"Room already started"` (when `resolvedInRoom > 0`).
  - `flee(s: GameState): GameState` - room cards appended to deck bottom in order, `fledLastRoom = true`, deal a new room. Throws if `!canFlee(s).ok`.
  - internal `dealRoom(s)`: draw from the top until the room has 4 or the deck is empty; `finalRoom = deck.length === 0`; reset `resolvedInRoom`, `potionUsedInRoom`.

- [ ] **Step 1: Write the failing tests** `tests/rules/rooms.test.ts`

```ts
const g = () => newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' });
test('new game deals 4 and leaves 40', () => {
  const s = g();
  expect(s.room).toHaveLength(4); expect(s.deck).toHaveLength(40);
  expect(s.health).toBe(20); expect(s.status).toBe('playing');
  expect(newGame({ mode: 'free', code: '7K3Q92XM', hero: 'barbarian' }).health).toBe(26);
});
test('flee moves the room to the bottom and blocks a second flee', () => {
  const s = g(); const fled = flee(s);
  expect(fled.deck.slice(-4)).toEqual(s.room);
  expect(fled.room).toEqual(s.deck.slice(0, 4));
  expect(canFlee(fled)).toEqual({ ok: false, reason: 'Already fled last room' });
});
test('barbarian can never flee', () => {
  expect(canFlee(newGame({ mode: 'free', code: '7K3Q92XM', hero: 'barbarian' })).reason).toBe('Barbarians never flee');
});
test('final room has the rest and cannot be fled', () => {
  const s = { ...g(), deck: [], room: g().room.slice(0, 3), finalRoom: true };
  expect(canFlee(s)).toEqual({ ok: false, reason: 'Last room' });
});
```

- [ ] **Step 2: Run `npm test`** - Expected: FAIL.
- [ ] **Step 3: Implement `heroes.ts` and the functions above in `game.ts`.**
- [ ] **Step 4: Run `npm test`** - Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: heroes, new game, room dealing and flee"`

---

### Task 4: Resolving cards, end states and scoring

**Files:**
- Modify: `src/rules/game.ts`
- Create: `tests/rules/resolve.test.ts`, `src/rules/score.ts`, `tests/rules/score.test.ts`

**Interfaces:**
- Produces (`game.ts`):
  - `type How = 'use' | 'bare' | 'weapon' | 'fireball'` (`use` = potion or weapon card)
  - `options(s: GameState, i: number): { bare: boolean; weapon: boolean; weaponReason?: string; fireball: boolean }` for a monster at `room[i]`; `weaponReason` like `"Mace only hits below 8"` (Knight: `"... hits 8 or below"`), or `"No weapon"`.
  - `resolve(s: GameState, i: number, how: How): GameState` - throws on illegal moves or when `status !== 'playing'`. Removes `room[i]`, `cleared += 1`, `resolvedInRoom += 1`, then:
    - potion: first in room heals `value`; second heals `floor(value/2)` if Cleric, else 0; later 0. Capped at `maxHealth`.
    - weapon: equip, `lastKill = null`.
    - monster bare: `health -= value`. weapon: `health -= max(0, value - weapon.value)`, `lastKill = value`; legal if `lastKill === null` or `value < lastKill` (`<=` with `weaponHitsEqual`). fireball: legal if `fireballs > 0 && value <= fireballMax`; no damage, weapon untouched, `fireballs -= 1`.
    - `health <= 0` sets `status = 'dead'` immediately.
    - room done when `resolvedInRoom === 3` (normal room) or `room.length === 0` (final room): `fledLastRoom = false`, then if `finalRoom` set `status = 'won'`, else `dealRoom`.
- Produces (`score.ts`):
  - `interface RunResult { won: boolean; health: number; cleared: number }`
  - `resultOf(s: GameState): RunResult` (`health` = 0 when dead)
  - `better(a: RunResult, b: RunResult): boolean` - true if `a` beats `b`: a win beats a death; wins by `health`; deaths by `cleared`.

- [ ] **Step 1: Write the failing tests** (build rooms by hand with a helper `withRoom(state, ids: string[])` in the test file that sets `room` from `buildDeck()` ids)

```ts
test('one potion per room heals, capped', () => { /* health 15, room H6 H5 C2 C3: use H6 -> 20, use H5 -> 20 */ });
test('cleric second potion heals half', () => { /* health 10, H6 then H5 -> 16 then 18 */ });
test('weapon reduces damage and degrades', () => {
  // equip D7, hit C9 -> -2, then C9 again illegal with reason "Mace only hits below 9" (use the card's name), C8 legal
});
test('knight may hit an equal monster', () => { /* D7, C9 then S9 legal */ });
test('mage fireball', () => { /* S7 legal, no damage, fireballs 1; C8 not legal */ });
test('third card ends the room and deals the next with the leftover', () => {
  // after 3 resolves: room has 4, includes the untouched card, fledLastRoom false
});
test('health exactly 0 is death and blocks further moves', () => {
  // health 9, hit C9 bare -> status 'dead'; resolve again throws
});
test('final room must be fully resolved, then won', () => { /* deck [], room of 2, finalRoom true */ });
// score.test.ts
test('ranking', () => {
  expect(better({won:true,health:1,cleared:44},{won:false,health:0,cleared:43})).toBe(true);
  expect(better({won:true,health:5,cleared:44},{won:true,health:9,cleared:44})).toBe(false);
  expect(better({won:false,health:0,cleared:30},{won:false,health:0,cleared:20})).toBe(true);
});
```

Fill each `/* */` with concrete setup and `expect`s using the numbers shown.

- [ ] **Step 2: Run `npm test`** - Expected: new tests FAIL.
- [ ] **Step 3: Implement `options`, `resolve`, `resultOf`, `better`.** Weapon names come from Task 5's `cardName`; until then use `"Weapon"` and update the test expectation in Task 5.
- [ ] **Step 4: Run `npm test`** - Expected: PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: resolve cards, deaths, victory and score ranking"`

---

### Task 5: Card names and share line

**Files:**
- Create: `src/rules/names.ts`, `src/rules/share.ts`, `tests/rules/share.test.ts`
- Modify: `src/rules/game.ts` (weapon reason uses `cardName`), `tests/rules/resolve.test.ts`

**Interfaces:**
- Produces: `cardName(c: Card): string` - one name per monster rank 2-14 (spades and clubs share names), per potion value, per weapon value (D7 = `"Mace"`, D5 = `"Sword"` as in the mockups); names are the implementer's call, fantasy-generic, original.
- Produces: `accessibleName(c: Card): string` -> `"Monster, Goblin, 9"`, `"Potion, ..., 6"`, `"Weapon, Mace, 7"`.
- Produces: `shareLine(s: GameState): string`:
  - daily: `Torchdeck Daily #<dailyNumber> · <Hero name> · <N HP | fell at C/44> · <formatCode(code)>`
  - free: `Torchdeck Free · <Hero name> · <...> · <formatCode(code)>`

- [ ] **Step 1: Write the failing tests**

```ts
expect(shareLine(wonDaily)).toBe(`Torchdeck Daily #${dailyNumber('2026-12-25')} · Mage · 14 HP · ${formatCode(dailyCode('2026-12-25'))}`);
expect(shareLine(deadFree)).toBe('Torchdeck Free · Knight · fell at 31/44 · 4F0D-ZZ8A');
expect(accessibleName(buildDeck().find(c => c.id === 'D7')!)).toBe('Weapon, Mace, 7');
```

- [ ] **Step 2-4:** run (FAIL), implement, run (PASS; update the Task 4 reason expectation to the real name).
- [ ] **Step 5: Commit** `git commit -m "feat: card names and share line"`

---

### Task 6: Storage

**Files:**
- Create: `src/storage.ts`, `tests/storage.test.ts` (Vitest `// @vitest-environment jsdom`)

**Interfaces:**
- Consumes: `GameState`, `RunResult`, `better`, `HeroId`.
- Produces (all keys prefixed `torchdeck:`):
  - `type ThemeId = 'parchment' | 'torchlit' | 'flat'`; `loadTheme(): ThemeId` (default `'torchlit'`), `saveTheme(t: ThemeId): void`
  - `saveRun(s: GameState): void`, `loadRun(): GameState | null` (returns null and deletes the key on parse error, `v !== 1`, or missing fields `code`, `hero`, `room`, `deck`, `status`), `clearRun(): void`
  - `recordResult(s: GameState): void` - updates the best under `daily:<dateKey>` (daily) or `free:<code>:<hero>` and `hero:<hero>` (free), each only if `better`.
  - `bestDaily(dateKey: string): RunResult | null`, `bestFree(code: string, hero: HeroId): RunResult | null`, `bestHero(hero: HeroId): RunResult | null`
  - Every function catches storage exceptions (private mode, quota) and degrades to "nothing saved".

- [ ] **Step 1: Write the failing tests**: theme default and round trip; run round trip; `localStorage.setItem('torchdeck:run', '{bad')` -> `loadRun()` is `null` and the key is gone; a free result never changes `bestDaily`; a worse daily result does not replace a better one.
- [ ] **Step 2-4:** run (FAIL), implement, run (PASS).
- [ ] **Step 5: Commit** `git commit -m "feat: local storage for theme, saved run and best scores"`

---

### Task 7: App shell, themes, Home and How to play

**Files:**
- Create: `src/main.ts` (replace template), `src/ui/app.ts`, `src/ui/home.ts`, `src/ui/howto.ts`, `src/styles/base.css`, `src/styles/themes.css`, `tests/ui/home.test.ts`
- Modify: `index.html` (title "Torchdeck", `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, `<html data-theme="torchlit">`)

**Interfaces:**
- Produces (`app.ts`): `type Screen = { name: 'home' } | { name: 'howto' } | { name: 'pick'; mode: Mode } | { name: 'dungeon' } | { name: 'end' }`; `go(screen: Screen): void` renders into `#app`; `getState(): GameState | null`; `setState(s: GameState | null): void` (also calls `saveRun`/`clearRun`, and `recordResult` + `go({name:'end'})` when status leaves `playing`).
- Each screen module exports `render(root: HTMLElement): void`.
- On start: `applyTheme(loadTheme())`; if `loadRun()` returns a playing run, go to dungeon; else Home.
- Title art: copy `docs/brand/logo/lockup-stacked-ember.svg`, `lockup-stacked-char.svg` and `lockup-stacked-white.svg` into `public/brand/`; show the one for the active theme (Torchlit, Parchment, Bold flat), `alt="Torchdeck"`.
- Home matches `docs/mockups/start-screen.png` left phone: title, Daily card (`Daily Dungeon #N`, "Today's hero: X", "Your best today: …" or "—"), Free Run card, disabled "Past Dailies - coming later", How to play link, 3 theme dots (`aria-label="Parchment theme"` etc., `aria-pressed`).
- Themes: CSS custom properties per `[data-theme]` with the values in the spec's colour table; `base.css` uses only the variables.
- How to play: the spec's rules in plain words plus the credit line "Room rules inspired by the solitaire card game Scoundrel by Zach Gage and Kurt Bieg."

- [ ] **Step 1: Write the failing test** (jsdom): rendering Home shows `Daily Dungeon #` and the hero name from `dailyHero(localDateKey(new Date()))`; clicking the Parchment dot sets `document.documentElement.dataset.theme === 'parchment'` and `loadTheme() === 'parchment'`.
- [ ] **Step 2-4:** run (FAIL), implement, run (PASS).
- [ ] **Step 5: Check by eye**: `npm run dev`, open at 360x740; switch all three themes; compare with `docs/mockups/start-screen.png`.
- [ ] **Step 6: Commit** `git commit -m "feat: app shell, three themes, home and how to play"`

---

### Task 8: Hero pick and seed field

**Files:**
- Create: `src/ui/pick.ts`, `tests/ui/pick.test.ts`

**Interfaces:**
- Consumes: `HEROES`, `HERO_ORDER`, `parseSeedInput`, `randomCode`, `dailyCode`, `dailyHero`, `localDateKey`, `newGame`, `setState`, `go`.
- Daily: four tiles, only today's hero enabled (others `disabled`, greyed); "Enter the dungeon" starts `newGame({ mode: 'daily', code: dailyCode(key), hero: dailyHero(key), dateKey: key })`.
- Free: four enabled tiles (one selected, default Knight), input labelled "Seed (optional)" with placeholder "blank = random · e.g. 7K3Q-92XM", `autocapitalize="characters"`, `autocomplete="off"`; start with `parseSeedInput(value) ?? randomCode()`.

- [ ] **Step 1: Write the failing tests**: daily pick has exactly one enabled hero tile and it is today's hero; free pick with seed `"pizza"` starts a state whose `code === parseSeedInput('pizza')`; blank seed starts a valid 8-char code; free pick with today's daily code and hero Cleric gives the same `deck` as today's daily.
- [ ] **Step 2-4:** run (FAIL), implement, run (PASS).
- [ ] **Step 5: Commit** `git commit -m "feat: hero pick with locked daily hero and free-run seed field"`

---

### Task 9: Dungeon screen

**Files:**
- Create: `src/ui/dungeon.ts`, `tests/ui/dungeon.test.ts`

**Interfaces:**
- Consumes: `options`, `resolve`, `canFlee`, `flee`, `cardName`, `accessibleName`, `formatCode`, `HEROES`.
- Layout as `docs/mockups/themes.png`: header (hero name and ability charges e.g. "Fireball ×2", `Daily #N` or `Free`, seed code), health bar `health / maxHealth`, "N cards left", 2×2 room of card buttons, weapon slot ("⚔ Mace 7 · hits < 9" or "No weapon"), Flee button.
- Tapping a potion or weapon resolves with `'use'`. Tapping a monster: if exactly one of bare/weapon/fireball is legal, resolve with it; otherwise open an inline chooser with one button per legal option ("Weapon (take 2)", "Bare hands (take 9)", "Fireball") plus Cancel. Disabled options are hidden.
- Flee disabled shows its `reason` as visible text under the button.
- Damage/heal feedback: a short CSS animation on the health bar; none under `prefers-reduced-motion: reduce`.

- [ ] **Step 1: Write the failing tests**: card buttons have accessible names from `accessibleName`; a monster with weapon and bare both legal opens a chooser with both damage numbers; flee after fleeing shows "Already fled last room" and the button is disabled; resolving the third card renders a new room of 4.
- [ ] **Step 2-4:** run (FAIL), implement, run (PASS).
- [ ] **Step 5: Check by eye** at 360x740 in all themes; play one full run to the end.
- [ ] **Step 6: Commit** `git commit -m "feat: dungeon screen with move chooser and flee"`

---

### Task 10: End screen and sharing

**Files:**
- Create: `src/ui/end.ts`, `tests/ui/end.test.ts`

**Interfaces:**
- Consumes: `resultOf`, `shareLine`, `bestDaily`, `bestFree`, `formatCode`, `newGame`.
- Shows "Victory" or "You fell", score (`N HP` or `fell at C/44`), best for this daily or this seed+hero, seed with Copy seed, Copy share, Play again (same mode, code and hero), New run (daily: back to Home; free: back to Free pick), Home.
- Copy uses `navigator.clipboard.writeText`; if it is missing or rejects, reveal a `<textarea readonly>` with the text selected and the message "Copy this text".

- [ ] **Step 1: Write the failing tests**: Play again starts a state with the same `code` and `hero`; with `navigator.clipboard` undefined, Copy share reveals a textarea whose value equals `shareLine(state)`.
- [ ] **Step 2-4:** run (FAIL), implement, run (PASS).
- [ ] **Step 5: Commit** `git commit -m "feat: end screen, best score and share"`

---

### Task 11: Installable and offline

**Files:**
- Create: `public/manifest.webmanifest`, `public/sw.js`
- Copy into `public/` from the brand kit (`docs/brand/README.md`): `export/favicon.ico`, `logo/favicon.svg`, `export/apple-touch-icon.png`, `export/icon-192.png`, `export/icon-512.png`, `export/icon-maskable-512.png`
- Modify: `index.html` (the `<head>` snippet from `docs/brand/README.md` plus the manifest link), `src/main.ts` (register `sw.js` only when `import.meta.env.PROD`)

**Interfaces:**
- Manifest: `name` "Torchdeck", `short_name` "Torchdeck", `display` "standalone", `orientation` "portrait", `background_color` and `theme_color` `#120c08`, `start_url` ".".
- `sw.js`: on install cache `./` and `./index.html`; on fetch: network-first for navigations falling back to cached `index.html`, cache-first for same-origin GET assets (add to cache on first fetch). Bump a `CACHE` version constant to invalidate.
- Icons come from the brand kit; never redraw them.

- [ ] **Step 1: Build and serve** `npm run build && npx vite preview` - Expected: exits 0, serves on a localhost port.
- [ ] **Step 2: Verify offline**: in a browser at that URL, load once, switch DevTools to offline, reload - Expected: the game still loads and a run can be started. Application panel shows the manifest with no errors.
- [ ] **Step 3: Run `npm test`** - Expected: all PASS.
- [ ] **Step 4: Commit** `git commit -m "feat: installable PWA with offline play"`

---

## Done when

All tests pass; `npm run build` succeeds; one daily and one seeded free run are played to the end on a 360 px viewport in each theme; reloading mid-run resumes it; the game loads offline after one visit.
