import { dailyHero, dailyNumber, localDateKey } from '../rules/daily';
import linesUrl from '../rules/daily-solutions.json?url';
import { accessibleName } from '../rules/names';
import { moveText, winningRun, type WinningRun } from '../rules/winning';
import { cardsLeft, good, heroName } from './accent';
import { announce } from './announce';
import { currentScreen, go } from './app';
import { cardFace, KIND_CLASS } from './cardface';
import { h } from './dom';
import { weaponText } from './dungeon';
import { lockInput } from './inputlock';
import { ask } from './sheet';

const LOAD_MS = 15_000; // a stalled download becomes Try again

/** Opens the winning run of a day that is over, after a warning. The caller decides when to offer it. */
export function watchButton(dateKey: string): HTMLButtonElement {
  const from = currentScreen();
  const button = h('button', {
    class: 'btn', onclick: () => ask(button, 'This shows how to beat this deck. Continue?', 'Show it', () => go({ name: 'watch', dateKey, from })),
  }, 'Show a winning run');
  return button;
}

/** Steps through one winning run of a past daily. It holds its own states and never touches the player's run. */
export function render(root: HTMLElement): void {
  const screen = currentScreen();
  if (screen.name !== 'watch' || screen.dateKey >= localDateKey(new Date())) { go({ name: 'home' }); return; }
  const { dateKey, from } = screen;

  /** Every version of the screen can be closed, so a stalled download never traps the player. */
  function show(progress: string, ...content: (Node | false)[]): HTMLButtonElement {
    const close = h('button', { class: 'link back', onclick: () => go(from) }, 'Close');
    root.replaceChildren(h('main', { class: 'screen watch' },
      h('header', { class: 'top' }, h('b', {}, heroName(dailyHero(dateKey))), h('span', {}, `Daily #${dailyNumber(dateKey)}${progress}`)),
      h('p', { class: 'meta' }, 'One winning run, not the best one'),
      ...content, close));
    lockInput();
    return close;
  }

  function message(text: string, ...buttons: HTMLButtonElement[]): void {
    const close = show('', h('p', { class: 'panel' }, text), h('div', { class: 'spacer' }), ...buttons);
    (buttons[0] ?? close).focus();
    announce(text);
  }

  function step({ states, moves }: WinningRun, i: number, pressed: 'Back' | 'Next'): void {
    const s = states[i];
    const move = i < moves.length ? moves[i] : null;
    const text = move ? moveText(s, move, states[i + 1]) : `Cleared with ${s.health} health left`;
    const nav = (label: 'Back' | 'Next', to: number, disabled: boolean) => h('button', {
      class: label === 'Next' ? 'btn primary' : 'btn', disabled, onclick: () => step({ states, moves }, to, label),
    }, label);
    const back = nav('Back', i - 1, i === 0);
    const next = nav('Next', i + 1, !move);
    const close = show(` · Move ${Math.min(i + 1, moves.length)} of ${moves.length}`,
      h('div', {
        class: 'hp', role: 'progressbar', 'aria-label': 'Health', 'aria-valuemin': 0, 'aria-valuemax': s.maxHealth, 'aria-valuenow': s.health,
      }, h('i', { style: `width:${Math.round((s.health / s.maxHealth) * 100)}%` })),
      h('p', { class: 'meta' }, good(`${s.health} / ${s.maxHealth}`), ' health · ', cardsLeft(s.deck.length + s.room.length)),
      h('div', { class: 'room' }, ...[0, 1, 2, 3].map(slot => {
        const at = s.slots.indexOf(slot);
        const c = s.room[at];
        if (!c) return h('div', { class: 'gap' });
        const upNext = move && 'i' in move && move.i === at;
        return h('div', {
          class: `card ${KIND_CLASS[c.kind]}${upNext ? ' up-next' : ''}`, 'data-id': c.id, role: 'img', 'aria-label': accessibleName(c),
        }, ...cardFace(c));
      })),
      h('div', { class: 'wpn' }, weaponText(s)),
      h('p', { class: 'move' }, text),
      h('div', { class: 'end-nav' }, back, next));
    const wanted = pressed === 'Back' && i > 0 ? back : next;
    (wanted.disabled ? close : wanted).focus();
    announce(text);
  }

  async function load(): Promise<void> {
    show('', h('p', { class: 'panel' }, 'Loading…'), h('div', { class: 'spacer' })).focus();
    let lines: Record<string, string> | null = null;
    try {
      const res = await fetch(linesUrl, { signal: AbortSignal.timeout(LOAD_MS) });
      if (res.ok) lines = await res.json() as Record<string, string>;
    } catch { /* offline or stalled: said below */ }
    if (currentScreen() !== screen) return; // closed meanwhile
    if (!lines) {
      message("Couldn't load the winning run. Check your connection and try again.",
        h('button', { class: 'btn primary', onclick: () => void load() }, 'Try again'));
      return;
    }
    const run = winningRun(dateKey, lines[dateKey]);
    if (run) step(run, 0, 'Next');
    else message('No winning run is available for this day.');
  }
  void load();
}
