// Ignores taps that land just after the screen was redrawn: on a quick double tap the second
// tap would otherwise hit whatever moved under the finger (the next card, Flee in a new room).
const LOCK_MS = 300;
let until = 0;
let installed = false;

export function lockInput(): void {
  until = Date.now() + LOCK_MS;
}

/** True for a moment after a redraw. For controls that act on press, before the click the lock stops. */
export const inputLocked = (): boolean => Date.now() < until;

function guard(e: Event): void {
  if (inputLocked()) { e.stopImmediatePropagation(); e.preventDefault(); }
}

/** Starts ignoring early taps; returns a function that stops it (for tests). */
export function installInputLock(): () => void {
  if (!installed) document.addEventListener('click', guard, true);
  installed = true;
  return () => { document.removeEventListener('click', guard, true); installed = false; };
}
