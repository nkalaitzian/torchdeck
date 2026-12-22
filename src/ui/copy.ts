import { h } from './dom';

/** Copies text; true if it worked. Clipboard needs https and a recent browser: otherwise `fallback` shows the text to copy by hand. */
export async function copyText(text: string, fallback: HTMLElement): Promise<boolean> {
  fallback.hidden = true;
  try {
    if (!navigator.clipboard?.writeText) throw new Error('no clipboard');
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = h('textarea', { readonly: true, rows: 2, 'aria-label': 'Text to copy' });
    box.value = text;
    fallback.replaceChildren(h('p', {}, 'Copy this text'), box);
    fallback.hidden = false;
    box.focus();
    box.select();
    return false;
  }
}
