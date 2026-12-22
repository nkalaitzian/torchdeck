import { loadKeys } from '../storage';
import { h } from './dom';

// Keys and controllers press the buttons that are already on the screen, so rules, sounds, spoken messages
// and the double-tap lock are the same as for a tap.
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel);
/** Presses a button if it is there and not switched off by the tutorial. */
function press(sel: string): boolean {
  const el = $(sel);
  if (!el || el.closest('[inert]')) return false;
  el.click();
  return true;
}
const topSheet = () => [...document.querySelectorAll<HTMLElement>('.menu-layer')].at(-1);
/** Closes the sheet, cancels the choice, or goes back; false when there is nothing to leave. */
function leave(): boolean {
  const sheet = topSheet();
  if (sheet) { sheet.querySelector<HTMLElement>('.menu-backdrop')!.click(); return true; }
  if ($('.chooser')) return press('.chooser .link');
  return press('.float-foot > .primary, .about > .primary, .back');
}

const KEYS: Record<string, string> = {
  1: '.room > :nth-child(1).card', 2: '.room > :nth-child(2).card', 3: '.room > :nth-child(3).card', 4: '.room > :nth-child(4).card',
  w: '[data-how=weapon]', b: '[data-how=bare]', m: '[data-how=fireball]', f: '.flee', u: '.undo', d: '.deck-open',
};

function onKey(e: KeyboardEvent): void {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const at = e.target as Element;
  if (at.matches?.('textarea, input:not([type=radio], [type=checkbox], [type=range])')) return;
  if (e.repeat) {
    if (e.key === 'Enter' && $('.dungeon, .watch, .upgrade-screen')) e.preventDefault(); // a held Enter would play card after card
    return;
  }
  const sheet = topSheet();
  if (e.key === 'Escape') {
    if (sheet?.contains(at)) return; // it closes itself
    if (!leave()) press('.menu-btn');
    return;
  }
  if (sheet || !$('.dungeon') || !loadKeys()) return;
  // By its letter; on a layout without Latin letters or plain digits, by its place.
  const name = e.key.toLowerCase();
  const action = KEYS[name] ?? (/^[a-z0-9]$/.test(name) ? undefined : KEYS[/^(?:Key|Digit)(.)$/.exec(e.code)?.[1].toLowerCase() ?? '']);
  if (action) press(action);
}

type Direction = 'up' | 'down' | 'left' | 'right';
type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;

/** The item to move to from `from`, or -1. Left and right stay in the same row; up and down prefer the same column. */
export function nearest(from: Box, boxes: Box[], dir: Direction): number {
  const sideways = dir === 'left' || dir === 'right';
  const sign = dir === 'right' || dir === 'down' ? 1 : -1;
  const span = (b: Box, along: boolean) => along === sideways ? [b.left, b.right] : [b.top, b.bottom];
  const middle = ([a, b]: number[]) => (a + b) / 2;
  let best = -1;
  let least = Infinity;
  boxes.forEach((box, i) => {
    const ahead = (middle(span(box, true)) - middle(span(from, true))) * sign;
    const [a, b] = [span(from, false), span(box, false)];
    const gap = Math.max(0, b[0] - a[1], a[0] - b[1]);
    if (ahead <= 4 || (sideways && gap > 0)) return;
    const cost = ahead + 2 * gap + Math.abs(middle(b) - middle(a)) / 10;
    if (cost < least) { least = cost; best = i; }
  });
  return best;
}

/** What a controller can reach now: the sheet on top, else the open choice, else the whole screen. */
const reachable = (): HTMLElement[] => [...(topSheet() ?? $('.chooser') ?? $('#app')!)
  .querySelectorAll<HTMLElement>('button:enabled, a[href], input:enabled, summary')].filter(el => !el.closest('[inert], [hidden]'));
/** Where it starts on a new screen; the first that is there. */
const START = ['.hint .primary', 'button.hint-target', '.room .card', '.deck-card[aria-pressed=true]', '.hero-tile[aria-pressed=true]', '.upgrade', '.btn.primary:not(.back)', '.mode'];

function focusStart(items: HTMLElement[]): void {
  for (const sel of START) {
    const el = items.find(x => x.matches(sel));
    if (el) return el.focus();
  }
  items[0]?.focus();
}

function move(dir: Direction): void {
  const items = reachable();
  const at = document.activeElement as HTMLElement;
  if (at.matches('input[type=range]') && (dir === 'left' || dir === 'right')) {
    const slider = at as HTMLInputElement;
    slider.value = String(Number(slider.value) + (dir === 'right' ? 5 : -5));
    for (const type of ['input', 'change']) slider.dispatchEvent(new Event(type, { bubbles: true }));
    return;
  }
  const to = nearest(at.getBoundingClientRect(), items.map(x => x.getBoundingClientRect()), dir);
  if (to >= 0) items[to].focus();
}

// Button numbers of the standard layout, by their Xbox names.
const PAD: Record<number, string> = { 0: 'A', 1: 'B', 2: 'X', 3: 'Y', 5: 'RB', 9: 'menu', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const DIRECTIONS = ['up', 'down', 'left', 'right'];
const FIRST_REPEAT = 400;
const NEXT_REPEAT = 130;
let held = new Set<string>();
let repeatAt = 0;

/** One look at the controllers. A button counts when it goes down; a held direction repeats. */
export function poll(pads: (Gamepad | null)[], now: number): void {
  const down = new Set<string>();
  let scroll = 0;
  for (const pad of pads) {
    if (pad?.mapping !== 'standard') continue; // the buttons could be anything
    pad.buttons.forEach((b, i) => { if (b.pressed && PAD[i]) down.add(PAD[i]); });
    const [x = 0, y = 0, , ry = 0] = pad.axes;
    if (Math.max(Math.abs(x), Math.abs(y)) > 0.5) down.add(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : (y > 0 ? 'down' : 'up'));
    if (Math.abs(ry) > 0.2) scroll = ry;
  }
  const fresh = [...down].filter(b => !held.has(b));
  held = down;
  if (!document.hasFocus()) return; // someone is using the controller elsewhere

  const html = document.documentElement;
  if (fresh.length > 0) html.classList.add('pad');
  if (!html.classList.contains('pad')) return;
  if (scroll) (topSheet()?.querySelector('.sheet') ?? window).scrollBy(0, scroll * 14);

  const items = reachable();
  if (!items.includes(document.activeElement as HTMLElement)) {
    focusStart(items);
    // The press only showed where you are, unless it doesn't depend on that.
    repeatAt = now + FIRST_REPEAT;
    for (const b of ['A', ...DIRECTIONS]) if (fresh.includes(b)) return;
  }
  const dir = fresh.find(b => DIRECTIONS.includes(b));
  if (dir) { repeatAt = now + FIRST_REPEAT; return move(dir as Direction); }
  if (fresh.includes('A')) return document.activeElement instanceof HTMLElement ? document.activeElement.click() : undefined;
  if (fresh.includes('B')) return void leave();
  if (fresh.includes('menu')) return void (topSheet() ? leave() : press('.menu-btn'));
  if (!topSheet()) {
    if (fresh.includes('X')) return void press('.undo');
    if (fresh.includes('Y')) return void press('.deck-open');
    if (fresh.includes('RB')) return void press('.flee');
  }
  const still = [...down].find(b => DIRECTIONS.includes(b));
  if (still && now >= repeatAt) { repeatAt = now + NEXT_REPEAT; move(still as Direction); }
}

let polling = false;
function watch(): void {
  if (polling) return;
  polling = true;
  const tick = (now: number) => {
    const pads = navigator.getGamepads();
    if (!pads.some(Boolean)) { polling = false; return; }
    poll(pads, now);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

let installed = false;
export function installControls(): void {
  if (installed) return;
  installed = true;
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('pointerdown', () => document.documentElement.classList.remove('pad'), true);
  window.addEventListener('gamepadconnected', watch);
}

const li = (keys: string, does: string) => h('li', {}, h('b', {}, keys), `: ${does}`);
/** For How to play. Hidden on a touch screen, until a controller is used. */
export const controlsHelp = (): HTMLElement[] => [
  h('h2', { class: 'computer' }, 'Keyboard'),
  h('ul', { class: 'computer' },
    li('1 2 3 4', 'play the card in that place, from top left to bottom right.'),
    li('W, B, M', 'fight with the weapon, bare hands, or Fireball or Rage, when asked.'),
    li('F, U, D', 'flee, Undo, see the deck.'),
    li('Esc', 'cancel, close, go back, or open the menu.'),
    h('li', {}, 'Tab and Enter work everywhere. Settings can turn the letters and numbers off.'),
  ),
  h('h2', { class: 'computer' }, 'Controller'),
  h('ul', { class: 'computer' },
    li('D-pad or left stick', 'move. The right stick scrolls.'),
    li('A (✕ on PlayStation)', 'select.'),
    li('B (○)', 'cancel, close or go back.'),
    li('X (□), Y (△), RB (R1)', 'Undo, see the deck, flee.'),
    li('Menu (Options)', 'open or close the menu.'),
  ),
];
