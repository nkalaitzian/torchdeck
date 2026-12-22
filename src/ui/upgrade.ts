import { playEffect } from '../audio';
import { offered, SHUFFLE_EVERY, upgradeDue, roomsText, armorOf, fleeLimit, type Upgrade } from '../rules/endless';
import { chooseUpgrade, type GameState } from '../rules/game';
import { announce } from './announce';
import { getState, go, setState } from './app';
import { h } from './dom';

const NAMES: Record<Upgrade, string> = { health: 'Health', flee: 'Flee', armor: 'Armor' };

function change(s: GameState, u: Upgrade): string {
  if (u === 'health') return `${s.maxHealth} → ${s.maxHealth + 2}, and heal 2`;
  if (u === 'flee') return `${fleeLimit(s)} → ${fleeLimit(s) + 1} rooms in a row`;
  return `${armorOf(s)} → ${armorOf(s) + 1} less from the first monster in each room`;
}

function take(u: Upgrade | null): void {
  const next = chooseUpgrade(getState()!, u);
  setState(next);
  playEffect(...(u === null ? ['deal' as const] : [u === 'health' ? 'heal' as const : 'equip' as const, 'deal' as const]));
  announce(`New room. ${next.health} of ${next.maxHealth} health.`);
  go({ name: 'dungeon' });
  document.querySelector<HTMLElement>('.room .card')?.focus();
}

/** Between an Endless room that ends a shuffle and the next one: pick one upgrade. The run is already saved. */
export function render(root: HTMLElement): void {
  const s = getState();
  if (!s || !upgradeDue(s)) { go({ name: s ? 'dungeon' : 'home' }); return; }
  const shuffle = s.rooms / SHUFFLE_EVERY;
  const decks = s.rooms / 15;
  const open = offered(s);
  root.append(h('main', { class: 'screen upgrade-screen' },
    h('h1', {}, `${roomsText(s.rooms)} cleared`),
    Number.isInteger(decks) && h('p', { class: 'milestone' }, decks === 1 ? "1 deck's worth cleared!" : `${decks} decks' worth cleared!`),
    h('p', {}, `The deck is shuffled again, and every monster gets 1 stronger: +${shuffle} in all.`),
    ...open.map(u => h('button', { class: 'btn primary upgrade', 'data-up': u, onclick: () => take(u) },
      h('b', {}, NAMES[u]), h('span', {}, change(s, u)))),
    open.length === 0 && h('button', { class: 'btn primary upgrade', onclick: () => take(null) }, 'Continue'),
    h('button', { class: 'btn back', onclick: () => go({ name: 'home' }) }, 'Save & Exit'),
  ));
  root.querySelector<HTMLElement>('.upgrade')!.focus();
}
