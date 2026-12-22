# Could I have won? - implementation plan

**Status: done (2026-12-22).** History only: do not execute it. The code and spec win where they differ.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (the owner chose native execution). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** After losing a past daily, the player can step through one winning run.

**Architecture:** `src/rules/winning.ts` turns a saved line into a list of real game states and names each move. `src/ui/watch.ts` fetches the lines, shows one state at a time and never calls `setState`. The end screen and the day's page get a shared button that opens it.

**Tech Stack:** TypeScript, Vite (`?url` import), Vitest with jsdom. No new dependency.

**Spec:** `docs/superpowers/specs/2026-12-22-winning-run-design.md`

## Global Constraints

- Offered only when `dateKey < localDateKey(new Date())`; never for today, Free Runs or after a win.
- Watching never calls `setState`, `saveRun` or `recordResult`.
- Don't change `seed.ts`, `dailies.json`, any line's content, or any rule.
- Exact copy: `Show a winning run`; `This shows how to beat this deck. Continue?`; `Couldn't load the winning run. Check your connection and try again.`; `Try again`; `No winning run is available for this day.`; `One winning run, not the best one`; `Back`, `Next`, `Close`.
- Losses use the minus sign `−` (U+2212), as elsewhere.
- Works at 360x740 in all three themes. Follow the per-task routine in `AGENTS.md`, including the silent Playwright rule.

## Review Focus

- A connection that stalls instead of failing: Close still works while loading (Task 2).
- A held Enter on Next: plays one move, not the whole run (Task 2).
- Leaving while the file is still loading: the late answer must not draw over the new screen (Task 2).
- Another run is saved while watching: it is still there, unchanged, afterwards (Task 2).
- An old saved run whose code isn't the table's: no button, since the run shown would be for another deck (Task 3).

---

### Task 1: The steps of a winning run

**Files:**
- Move: `tests/fixtures/daily-solutions.json` to `src/rules/daily-solutions.json` (`git mv`)
- Modify: `scripts/dailies.ts` (`SOLUTIONS` and the header comment), `tests/rules/dailies.test.ts` (import), `src/rules/solver.ts` (header comment: the app uses only `decodeMoves`)
- Create: `src/rules/winning.ts`
- Test: `tests/rules/winning.test.ts`

**Interfaces:**
- Consumes: `decodeMoves(text): Move[]` and `Move` from `solver.ts`; `newGame`, `resolve`, `flee`; `dailyCode`, `dailyHero`; `cardName`.
- Produces:
  - `interface WinningRun { states: GameState[]; moves: Move[] }`; `states[i]` is before `moves[i]`, and the last state is the win, so `states.length === moves.length + 1`.
  - `winningRun(dateKey: string, line: string | undefined): WinningRun | null`; null for a missing, malformed or illegal line, or one that doesn't win.
  - `moveText(before: GameState, move: Move, after: GameState): string`

- [ ] **Step 1: Move the file and update its three references.** Run `npm test`. Expected: all pass.

- [ ] **Step 2: Write the failing tests** in `tests/rules/winning.test.ts`

```ts
import { localDateKey } from '../../src/rules/daily';
import { buildDeck } from '../../src/rules/cards';
import solutions from '../../src/rules/daily-solutions.json';
import { flee, newGame, resolve, type GameState, type How } from '../../src/rules/game';
import type { HeroId } from '../../src/rules/heroes';
import { moveText, winningRun } from '../../src/rules/winning';
import { addDays } from '../../scripts/dailies';

const lines = solutions as Record<string, string>;
// Nearer days can't be regenerated after a rules change, so they must not block CI (see dailies.test.ts).
const dates = Object.keys(lines).filter(d => d >= addDays(localDateKey(new Date()), 3));

test('every line becomes a run that ends in a win, for all eight heroes', () => {
  const heroes = new Set<HeroId>();
  for (const d of dates) {
    const run = winningRun(d, lines[d])!;
    expect([d, run?.states.at(-1)!.status]).toEqual([d, 'won']);
    expect(run.states).toHaveLength(run.moves.length + 1);
    heroes.add(run.states[0].hero);
  }
  expect(heroes.size).toBe(8);
});
test.each([['missing', undefined], ['empty', ''], ['malformed', '0u 9z'], ['illegal', '0f'], ['unfinished', lines[dates[0]].slice(0, 5)]])(
  'no run from a line that is %s', (_, line) => { expect(winningRun(dates[0], line)).toBeNull(); });

const card = (id: string) => buildDeck().find(c => c.id === id)!;
function text(ids: string[], i: number, how: How, over: Partial<GameState> = {}, hero: HeroId = 'knight'): string {
  const s = { ...newGame({ mode: 'free', code: '7K3Q92XM', hero }), room: ids.map(card), ...over };
  return moveText(s, { i, how }, resolve(s, i, how));
}
const room = ['C9', 'D6', 'H5', 'S4'];
const axe = { card: card('D6'), lastKill: null, kills: 0 };
test('each move is named with its result', () => {
  expect(text(room, 0, 'bare')).toBe('Fight the Goblin bare-handed: −9 health');
  expect(text(room, 0, 'weapon', { weapon: axe })).toBe('Fight the Goblin with the Axe: −3 health');
  expect(text(room, 3, 'weapon', { weapon: axe })).toBe('Fight the Slime with the Axe: no damage');
  expect(text(room, 3, 'fireball', {}, 'mage')).toBe('Throw a Fireball at the Slime');
  expect(text(room, 1, 'use')).toBe('Take the Axe');
  expect(text(room, 2, 'use', { health: 10 })).toBe('Drink the Draught: +5 health');
  expect(text(room, 2, 'use')).toBe('Drink the Draught: no effect');
});
test('a hit and a heal in one move are both named', () => {
  const s = { ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'warlock' }), room: room.map(card) };
  const after = resolve(s, 3, 'bare');
  expect(after.stats.healed).toBeGreaterThan(0);
  expect(moveText(s, { i: 3, how: 'bare' }, after)).toBe(`Fight the Slime bare-handed: −4 health, then +${after.stats.healed}`);
});
test('fleeing is named', () => {
  const s = newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' });
  expect(moveText(s, { flee: true }, flee(s))).toBe('Flee: these cards go under the deck');
});
```

- [ ] **Step 3: Run** `npx vitest run tests/rules/winning.test.ts`. Expected: FAIL, `winning` can't be resolved.

- [ ] **Step 4: Implement `src/rules/winning.ts`** to the signatures above. Start from `newGame({ mode: 'daily', code: dailyCode(dateKey), hero: dailyHero(dateKey), dateKey })` and keep every state. Catch errors once around decoding and playing, and return null. In `moveText`, damage and healing are the differences in `stats.damageTaken` and `stats.healed`.

- [ ] **Step 5: Run** `npm run check`. Expected: PASS.

- [ ] **Step 6: Per-task routine, then commit** `feat: turn a daily's winning line into steps`

---

### Task 2: The watch screen

**Files:**
- Create: `src/ui/watch.ts`
- Modify: `src/ui/app.ts` (`Screen`, `screens`), `src/ui/dungeon.ts` (export `weaponText`), `src/ui/controls.ts` (held Enter), `src/styles/base.css`
- Test: `tests/ui/watch.test.ts`

**Interfaces:**
- Consumes: `winningRun`, `moveText` (Task 1); `weaponText(s: GameState): string`; `cardFace`, `KIND_CLASS`, `heroName`, `good`, `cardsLeft`, `announce`, `lockInput`, `accessibleName`.
- Produces:
  - Screen variant `{ name: 'watch'; dateKey: string; from: Screen }`
  - `render(root: HTMLElement): void` in `watch.ts`

- [ ] **Step 1: Write the failing tests** in `tests/ui/watch.test.ts`

```ts
// @vitest-environment jsdom
import { dailyNumber, localDateKey } from '../../src/rules/daily';
import solutions from '../../src/rules/daily-solutions.json';
import { newGame } from '../../src/rules/game';
import { winningRun } from '../../src/rules/winning';
import { currentScreen, getState, go, setState, start } from '../../src/ui/app';
import { addDays } from '../../scripts/dailies';

const lines = solutions as Record<string, string>;
// A day a rules change can still regenerate (see dailies.test.ts), with a flee in its run.
const from = addDays(localDateKey(new Date()), 3);
const DAY = Object.keys(lines).find(d => d >= from && lines[d].includes('F'))!;
const TODAY = addDays(DAY, 3);
const MONTH = DAY.slice(0, 7);
const at = (key: string, hour = 12) => {
  const [y, m, d] = key.split('-').map(Number);
  vi.setSystemTime(new Date(y, m - 1, d, hour));
};
const said = () => document.getElementById('announce')!.textContent;
const root = () => document.getElementById('app')!;
const button = (text: string) => [...root().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === text)!;
const settle = () => new Promise(r => setTimeout(r, 0));
const wait = () => vi.setSystemTime(Date.now() + 1000); // past the double-tap lock
const press = (text: string) => { wait(); button(text).click(); };
const ok = (file: object = lines) => vi.fn<typeof fetch>(async () => new Response(JSON.stringify(file)));
const open = async () => { go({ name: 'watch', dateKey: DAY, from: { name: 'past', month: MONTH } }); await settle(); };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  at(TODAY);
  localStorage.clear();
  document.body.innerHTML = '<div id="app"></div>';
  setState(null);
  start();
  vi.stubGlobal('fetch', ok());
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

test('steps through the whole run, and back', async () => {
  await open();
  const run = winningRun(DAY, lines[DAY])!;
  const total = run.moves.length;
  expect(root().textContent).toContain(`Daily #${dailyNumber(DAY)}`);
  expect(root().textContent).toContain('One winning run, not the best one');
  expect(root().textContent).toContain(`Move 1 of ${total}`);
  expect(button('Back').disabled).toBe(true);
  expect(document.activeElement).toBe(button('Next'));
  expect(said()).toBe(root().querySelector('.move')!.textContent);
  const first = run.moves[0] as { i: number };
  expect(root().querySelector('.card.up-next')!.getAttribute('data-id')).toBe(run.states[0].room[first.i].id);
  press('Next');
  expect(root().textContent).toContain(`Move 2 of ${total}`);
  expect(document.activeElement).toBe(button('Next'));
  press('Back');
  expect(root().textContent).toContain(`Move 1 of ${total}`);
  for (let i = 0; i < total; i++) press('Next');
  expect(root().textContent).toContain(`Cleared with ${run.states.at(-1)!.health} health left`);
  expect(button('Next').disabled).toBe(true);
  expect(document.activeElement).toBe(button('Close'));
});
test('a flee outlines no card', async () => {
  const run = winningRun(DAY, lines[DAY])!;
  const n = run.moves.findIndex(m => 'flee' in m);
  expect(n).toBeGreaterThanOrEqual(0);
  await open();
  for (let i = 0; i < n; i++) press('Next');
  expect(root().textContent).toContain('Flee: these cards go under the deck');
  expect(root().querySelector('.card.up-next')).toBeNull();
});
test('watching leaves the saved run and everything stored alone', async () => {
  setState(newGame({ mode: 'free', code: '7K3Q92XM', hero: 'mage' }));
  const run = getState();
  const stored = JSON.stringify({ ...localStorage });
  await open();
  press('Next'); press('Next'); press('Close');
  expect(currentScreen()).toEqual({ name: 'past', month: MONTH });
  expect(getState()).toBe(run);
  expect(JSON.stringify({ ...localStorage })).toBe(stored);
});
test.each([
  ['offline', () => Promise.reject(new TypeError('offline'))],
  ['a missing file', async () => new Response('', { status: 404 })],
])('%s: says so, and Try again works', async (_, answer) => {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(answer));
  await open();
  expect(root().textContent).toContain("Couldn't load the winning run. Check your connection and try again.");
  expect(said()).toContain("Couldn't load");
  expect(document.activeElement).toBe(button('Try again'));
  expect(button('Close')).toBeTruthy();
  vi.stubGlobal('fetch', ok());
  press('Try again');
  await settle();
  expect(root().textContent).toContain('Move 1 of');
});
test.each([['no line', {}], ['a line that does not win', { [DAY]: '0u' }]])('%s: none available', async (_, file) => {
  vi.stubGlobal('fetch', ok(file));
  await open();
  expect(root().textContent).toContain('No winning run is available for this day.');
  expect(button('Next')).toBeUndefined();
  expect(document.activeElement).toBe(button('Close'));
});
test('a stalled connection can be left', async () => {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>(() => new Promise(() => {})));
  await open();
  expect(root().textContent).toContain('Loading…');
  press('Close');
  expect(currentScreen()).toEqual({ name: 'past', month: MONTH });
});
test('an answer that arrives after leaving draws nothing', async () => {
  go({ name: 'watch', dateKey: DAY, from: { name: 'home' } });
  go({ name: 'home' });
  const before = root().innerHTML;
  await settle();
  expect(root().innerHTML).toBe(before);
});
test("today's daily can't be watched, and nothing is fetched", async () => {
  go({ name: 'watch', dateKey: TODAY, from: { name: 'home' } });
  await settle();
  expect(currentScreen().name).toBe('home');
  expect(fetch).not.toHaveBeenCalled();
});
test('a held Enter does not run on, and Escape closes', async () => {
  await open();
  const key = (k: string, repeat = false) => {
    wait();
    const e = new KeyboardEvent('keydown', { key: k, repeat, bubbles: true, cancelable: true });
    document.activeElement!.dispatchEvent(e);
    return e;
  };
  expect(key('Enter', true).defaultPrevented).toBe(true);
  key('Escape');
  expect(currentScreen().name).toBe('past');
});
```

- [ ] **Step 2: Run** `npx vitest run tests/ui/watch.test.ts`. Expected: FAIL, no `watch` screen.

- [ ] **Step 3: Implement the screen.**
  - `import linesUrl from '../rules/daily-solutions.json?url'`; fetch it on each open, and throw when `!res.ok`. No cache of our own: the browser and service worker have one.
  - If `dateKey >= localDateKey(new Date())`, `go({ name: 'home' })` and return before fetching.
  - Show `Loading…` meanwhile. Loading, the error and "none available" all have `Close`, so a stalled connection never traps the player. Announce the error and "none available", with focus on `Try again` and `Close`. After the fetch, draw only if `currentScreen()` is still the same object.
  - Root element `main.screen.watch`, never `.dungeon`: the card and flee keys act on that class. Cards are `div`s with `role="img"` and `accessibleName`, placed by `slots` in `.room`, with `.gap` for empty places. The next card gets the class `up-next` (`pick` is already the hero pick's).
  - Order: heading row (hero, `Daily #n · Move i of n`), note, health bar, `health · cards left`, room, weapon, move sentence, `Back` and `Next` in `.end-nav`, then `Close`.
  - At the end the sentence is `Cleared with N health left`, and the count stays at `Move n of n`.
  - `Next` is `.btn.primary`, where a controller starts. `Close` has the class `back`, so Escape and B press it; `Back` must not have that class.
  - Each step redraws, calls `lockInput()`, announces the sentence (class `move`), and focuses the button that was pressed, or `Close` after the last move and `Next` back at the first. The first draw after loading announces its sentence and focuses `Next`.

- [ ] **Step 4: Held Enter:** in `controls.ts`, change the repeat check from `$('.dungeon')` to `$('.dungeon, .watch')`.

- [ ] **Step 5: Styles:** outline `.card.up-next` as `.card[aria-expanded='true']` is, and give the move sentence a minimum height of two lines so the buttons never move between steps. The whole screen fits 360x740 without scrolling.

- [ ] **Step 6: Run** `npm run check` and `npm run build`. Expected: PASS, and `dist/assets/` has a separate `daily-solutions-*.json`.

- [ ] **Step 7: Per-task routine, then commit** `feat: a screen that steps through a winning run`. Nothing links to the screen yet, so take its screenshot by calling `go` from the page: `(await import('/src/ui/app.ts')).go({ name: 'watch', dateKey: '2026-12-22', from: { name: 'home' } })`, with the browser's clock set to a later day (`page.clock.setFixedTime`) if needed. Check all three themes.

---

### Task 3: The buttons, release and docs

**Files:**
- Modify: `src/ui/watch.ts`, `src/ui/end.ts`, `src/ui/pick.ts`, `src/changelog.ts`
- Modify: `docs/FUTURE.md`, `docs/HANDOVER.md`, `AGENTS.md`, `docs/superpowers/specs/2026-12-22-winnable-dailies-design.md`
- Test: `tests/ui/watch.test.ts`

**Interfaces:**
- Consumes: the `watch` screen (Task 2); `ask(opener, question, yes, onYes)` from `sheet.ts`; `bestDaily(dateKey)`.
- Produces: `watchButton(dateKey: string): HTMLButtonElement` in `watch.ts`; asks, then opens the screen with `from` set to the screen it was on.

- [ ] **Step 1: Write the failing tests** (append to `tests/ui/watch.test.ts`; add `dailyCode` and `dailyHero` to the imports)

```ts
const SHOW = 'Show a winning run';
/** Plays a daily to its end; the end screen opens by itself. */
function finish(dateKey: string, status: 'dead' | 'won', code = dailyCode(dateKey)): void {
  setState(newGame({ mode: 'daily', code, hero: dailyHero(dateKey), dateKey }));
  setState({ ...getState()!, status, health: status === 'won' ? 5 : 0, cleared: status === 'won' ? 44 : 12 });
}
const dayPage = (dateKey: string) => go({ name: 'pick', mode: 'daily', dateKey });

test('a lost past daily offers it, asks first, and Close returns to the end screen', async () => {
  finish(DAY, 'dead');
  press(SHOW);
  expect(root().textContent).toContain('This shows how to beat this deck. Continue?');
  expect(fetch).not.toHaveBeenCalled();
  press('Show it');
  await settle();
  expect(root().textContent).toContain('Move 1 of');
  press('Close');
  expect(currentScreen().name).toBe('end');
  expect(root().textContent).toContain('You fell');
});
test("not after a win, for today's daily, a Free Run or a replaced deck", () => {
  finish(DAY, 'won');
  expect(button(SHOW)).toBeUndefined();
  finish(TODAY, 'dead');
  expect(button(SHOW)).toBeUndefined();
  finish(DAY, 'dead', '7K3Q92XM');
  expect(button(SHOW)).toBeUndefined();
  setState(newGame({ mode: 'free', code: dailyCode(DAY), hero: dailyHero(DAY) }));
  setState({ ...getState()!, status: 'dead', health: 0 });
  expect(button(SHOW)).toBeUndefined();
});
test("today's daily lost after midnight offers it", () => {
  setState(newGame({ mode: 'daily', code: dailyCode(TODAY), hero: dailyHero(TODAY), dateKey: TODAY, onTime: true }));
  at(addDays(TODAY, 1), 0);
  setState({ ...getState()!, status: 'dead', health: 0 });
  expect(button(SHOW)).toBeTruthy();
});
test("a day's page offers it only when finished and never won", () => {
  dayPage(DAY);
  expect(button(SHOW)).toBeUndefined();
  finish(DAY, 'dead');
  dayPage(DAY);
  expect(button(SHOW)).toBeTruthy();
  finish(DAY, 'won');
  dayPage(DAY);
  expect(button(SHOW)).toBeUndefined();
  finish(TODAY, 'dead');
  go({ name: 'pick', mode: 'daily' });
  expect(button(SHOW)).toBeUndefined();
});
```

- [ ] **Step 2: Run** `npx vitest run tests/ui/watch.test.ts`. Expected: the first, third and fourth new tests FAIL, with no such button.

- [ ] **Step 3: Implement.** `ask`'s confirming button reads `Show it`.
  - `end.ts`: a `.btn` just above `Play again`, when `past && s.status === 'dead' && s.dateKey! < localDateKey(new Date()) && s.code === dailyCode(s.dateKey!)`. The date check matters if the device's clock was set back.
  - `pick.ts`: a `.btn` just above `Enter the dungeon`, when `past` is before today and `bestDaily(past)?.won === false`.

- [ ] **Step 4: Release and docs.**
  - `src/changelog.ts`: version `1.20`, or the next free one if Endless merges first. Title `Could I have won?`. Items: `Lost a past daily? Tap Show a winning run to see one way to beat it, move by move.` and `It is also on that day's page in Past Dailies, once you have finished the day without winning.`
  - `FUTURE.md`: tick item 5 with its version and a link to the spec; tick its decisions (after a win: no) and its "Done when" lines.
  - Winnable dailies design: strike the non-goal with a link to the new spec, and note the lines' new path and that they now ship.
  - `HANDOVER.md`: the lines' new path, and the feature in Status. `AGENTS.md`: add the new spec and `src/ui/watch.ts` to the "Seeds or daily decks" row.
  - Feats: no change. This doesn't alter how a run is played or won.
  - Mark this plan `**Status: done**` under its title.

- [ ] **Step 5: Run** `npm run check` and `npm run build`. Expected: PASS.

- [ ] **Step 6: Try it in the browser** at 360x740, silently: lose a past daily, watch to the end, close. Then block the network for `daily-solutions` and check the message and `Try again`. Take screenshots of the end screen, the day's page and the watch screen.

- [ ] **Step 7: Commit** `feat: watch a winning run after losing a past daily`, then have one fresh reviewer check the whole branch. Push, open the pull request with the screenshots attached, merge once CI passes, and tag the release.
