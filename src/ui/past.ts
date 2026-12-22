import { LAUNCH_DATE, dailyNumber, dateLabel, localDateKey } from '../rules/daily';
import { bestDaily } from '../storage';
import { announce } from './announce';
import { currentScreen, go } from './app';
import { h } from './dom';
import { bestText } from './home';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Calendar of earlier dailies, one month at a time. Months without a day to replay can't be reached. */
export function render(root: HTMLElement): void {
  const now = new Date();
  const last = localDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const screen = currentScreen();
  const month = (screen.name === 'past' && screen.month) || last.slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  // UTC throughout, so the time zone cannot shift a day.
  const shifted = (by: number) => new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
  const firstColumn = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7 + 1; // weeks start on Monday
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();

  const step = (by: number, label: string, arrow: string, disabled: boolean) => h('button', {
    class: 'btn', 'aria-label': label, disabled,
    onclick: () => {
      const to = shifted(by);
      go({ name: 'past', month: to });
      // The redraw drops keyboard focus; at the first or last month this button is off, so use the other one.
      (document.querySelector<HTMLElement>(`[aria-label="${label}"]:enabled`) ?? document.querySelector<HTMLElement>('.month-nav :enabled'))?.focus();
      announce(dateLabel(to));
    },
  }, arrow);

  const cells = Array.from({ length: days }, (_, i) => {
    const key = `${month}-${String(i + 1).padStart(2, '0')}`;
    const open = key >= LAUNCH_DATE && key <= last;
    const best = open ? bestDaily(key) : null;
    return h('button', {
      class: 'day', 'data-date': key, disabled: !open,
      style: i === 0 && `grid-column-start: ${firstColumn}`,
      'aria-label': open ? `Daily #${dailyNumber(key)}, ${dateLabel(key)}, ${best ? `your best: ${bestText(best)}` : 'not played'}` : dateLabel(key),
      onclick: () => go({ name: 'pick', mode: 'daily', dateKey: key }),
    }, h('b', {}, String(i + 1)),
      best && h('small', { class: best.won && 'good' }, best.won ? `${best.health} HP` : `${best.cleared}/44`));
  });

  root.append(h('main', { class: 'screen past' },
    h('header', { class: 'pick-head' },
      h('h1', {}, 'Past Dailies'),
      h('p', { class: 'sub' }, 'Pick a day to play its deck and hero'),
    ),
    h('div', { class: 'month-nav' },
      step(-1, 'Previous month', '‹', month <= LAUNCH_DATE.slice(0, 7)),
      h('h2', {}, dateLabel(month)),
      step(1, 'Next month', '›', month >= last.slice(0, 7)),
    ),
    h('div', { class: 'month' },
      ...WEEKDAYS.map(d => h('span', { class: 'weekday', 'aria-hidden': 'true' }, d)),
      ...cells),
    h('div', { class: 'spacer' }),
    h('button', { class: 'btn primary back', onclick: () => go({ name: 'home' }) }, 'Back'),
  ));
}
