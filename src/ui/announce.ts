/** Speaks a short message to screen readers through one live region that outlives screen redraws. */
export function announce(text: string): void {
  let el = document.getElementById('announce');
  if (!el) {
    el = document.createElement('p');
    el.id = 'announce';
    el.className = 'sr-only';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.append(el);
  }
  // Screen readers skip a message that hasn't changed: a repeat gets an invisible, unspoken space.
  el.textContent = text && el.textContent === text ? `${text}\u00A0` : text;
}
