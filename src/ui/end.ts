import { dailyNumber } from '../rules/daily';
import { newGame } from '../rules/game';
import { HEROES } from '../rules/heroes';
import { resultOf } from '../rules/score';
import { formatCode } from '../rules/seed';
import { shareLine } from '../rules/share';
import { bestDaily, bestFree } from '../storage';
import { getState, go, setState } from './app';
import { h } from './dom';
import { bestText } from './home';

export function render(root: HTMLElement): void {
  const s = getState();
  if (!s || s.status === 'playing') { go({ name: 'home' }); return; }
  const r = resultOf(s);
  const daily = s.mode === 'daily' && s.dateKey !== null;
  const best = daily ? bestDaily(s.dateKey!) : bestFree(s.code, s.hero);
  const code = formatCode(s.code);

  const status = h('p', { class: 'copy-status', role: 'status' });
  const fallback = h('div', { class: 'copy-fallback', hidden: true });

  // Clipboard needs https and a recent browser; otherwise show the text to copy by hand.
  async function copy(text: string): Promise<void> {
    fallback.hidden = true;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('no clipboard');
      await navigator.clipboard.writeText(text);
      status.textContent = 'Copied';
    } catch {
      status.textContent = '';
      const box = h('textarea', { readonly: true, rows: 2, 'aria-label': 'Text to copy' });
      box.value = text;
      fallback.replaceChildren(h('p', {}, 'Copy this text'), box);
      fallback.hidden = false;
      box.focus();
      box.select();
    }
  }

  const playAgain = () => {
    setState(newGame({ mode: s.mode, code: s.code, hero: s.hero, dateKey: s.dateKey ?? undefined }));
    go({ name: 'dungeon' });
  };

  root.append(h('main', { class: 'screen end' },
    h('header', { class: 'end-head' },
      h('p', { class: 'sub' }, `${daily ? `Daily #${dailyNumber(s.dateKey!)}` : 'Free Run'} · ${HEROES[s.hero].name}`),
      h('h1', {}, r.won ? 'Victory' : 'You fell'),
      h('p', { class: 'score' }, bestText(r)),
      h('p', { class: 'best' }, `${daily ? 'Your best today' : 'Best with this seed and hero'}: ${bestText(best)}`),
    ),
    h('div', { class: 'panel seed-row' },
      h('span', {}, 'Seed ', h('b', { class: 'code' }, code)),
      h('button', { class: 'btn', onclick: () => void copy(code) }, 'Copy seed'),
    ),
    h('button', { class: 'btn', onclick: () => void copy(shareLine(s)) }, 'Copy share'),
    status,
    fallback,
    h('div', { class: 'spacer' }),
    h('button', { class: 'btn primary', onclick: playAgain }, 'Play again'),
    h('div', { class: 'end-nav' },
      h('button', { class: 'btn', onclick: () => go(daily ? { name: 'home' } : { name: 'pick', mode: 'free' }) }, 'New run'),
      h('button', { class: 'btn', onclick: () => go({ name: 'home' }) }, 'Home'),
    ),
  ));
}
