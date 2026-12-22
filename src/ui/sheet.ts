import { h } from './dom';
import { inputLocked, lockInput } from './inputlock';

/** Asks before something that can't be taken back. Our own sheet, not window.confirm: a controller can't answer that. */
export function ask(opener: HTMLElement, question: string, yes: string, onYes: () => void): void {
  openSheet(opener, { name: 'Are you sure?', className: 'ask', closeLabel: 'Cancel' }, [
    h('p', {}, question),
    h('button', { class: 'btn yes', onclick: onYes }, yes),
  ]);
}

/** A bottom sheet over the current screen, with a title and a button that closes it. Escape and a tap outside
 * close it too, and focus returns to `opener`. Focus starts on `first`, or on the closing button. */
export function openSheet(
  opener: HTMLElement,
  { name, title = name, className, closeLabel }: { name: string; title?: string | Node; className: string; closeLabel: string },
  content: (Node | string | null | false)[],
  first?: string,
): void {
  const under = opener.closest<HTMLElement>('.screen')!;
  const close = () => {
    layer.remove();
    under.removeAttribute('inert');
    opener.focus();
    lockInput();
  };
  // Sliders move on press: without this, the second press of a double tap would change a volume.
  const ignoreEarly = (e: Event) => { if (inputLocked()) e.preventDefault(); };
  const done = h('button', { class: 'btn primary', onclick: close }, closeLabel);
  const layer = h('div', {
    class: 'menu-layer', onmousedown: ignoreEarly, ontouchstart: ignoreEarly,
    onkeydown: (e: KeyboardEvent) => { if (e.key === 'Escape') close(); },
  },
    h('div', { class: 'menu-backdrop', onclick: close }),
    // tabindex: a tap on the sheet itself keeps focus inside, so Escape still works.
    h('div', { class: `panel menu-sheet sheet ${className}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': name, tabindex: -1 },
      h('h2', {}, title), ...content, done),
  );
  under.setAttribute('inert', '');
  under.after(layer);
  (first ? layer.querySelector<HTMLElement>(first)! : done).focus();
  lockInput();
}
