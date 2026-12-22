import { RELEASES } from '../changelog';
import { dateLabel } from '../rules/daily';
import { isNewPlayer, saveSeen, seenVersion } from '../storage';
import { back } from './app';
import { h } from './dom';

/** The last release before this page existed: players from then start with everything up to it read. */
const BEFORE_PAGE = '1.10';

/** How many releases came out since the player last opened the page; a brand-new player starts with none. */
export function unread(): number {
  let seen = seenVersion();
  if (seen === null) {
    seen = isNewPlayer() ? RELEASES[0].version : BEFORE_PAGE;
    saveSeen(seen);
  }
  return Math.max(0, RELEASES.findIndex(r => r.version === seen)); // a version from a newer build counts as read
}

/** Opening the page marks everything as read; the "New" marks stay until it is left. */
export function render(root: HTMLElement): void {
  const n = unread();
  if (n > 0) saveSeen(RELEASES[0].version);
  const releases = RELEASES.map((r, i) => h('article', { class: i < n ? 'panel release unread' : 'panel release' },
    h('p', { class: 'release-meta' }, h('span', {}, `v${r.version} · ${dateLabel(r.date)}`), i < n && h('span', { class: 'new-tag' }, 'New')),
    h('b', {}, r.title),
    h('ul', {}, ...r.items.map(item => h('li', {}, item)))));
  root.append(h('main', { class: 'screen whatsnew' },
    h('h1', {}, "What's new"),
    ...releases.slice(0, n),
    n > 0 && h('p', { class: 'earlier' }, 'Earlier updates'),
    ...releases.slice(n),
    h('div', { class: 'spacer' }),
    h('div', { class: 'float-foot' }, h('button', { class: 'btn primary', onclick: back }, 'Back')),
  ));
}
