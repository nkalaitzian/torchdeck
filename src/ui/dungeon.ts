import type { Card } from '../rules/cards';
import { dailyNumber } from '../rules/daily';
import { canFlee, flee, options, resolve, type GameState, type How } from '../rules/game';
import { HEROES } from '../rules/heroes';
import { accessibleName, cardName } from '../rules/names';
import { formatCode } from '../rules/seed';
import { getState, go, setState } from './app';
import { h } from './dom';

const GLYPH = { C: '♣', S: '♠', H: '♥', D: '♦' } as const;
const FACE: Record<number, string> = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
const KIND_CLASS = { monster: 'mon', potion: 'pot', weapon: 'wep' } as const;

// Screen-local UI state, reset whenever the dungeon is entered from elsewhere.
let chooserFor: number | null = null;
let pulse: 'hurt' | 'heal' | null = null;

function weaponText(s: GameState): string {
  if (!s.weapon) return 'No weapon';
  const { card, lastKill } = s.weapon;
  const limit = lastKill === null ? 'hits any' : HEROES[s.hero].weaponHitsEqual ? `hits ≤ ${lastKill}` : `hits < ${lastKill}`;
  return `⚔ ${cardName(card)} ${card.value} · ${limit}`;
}

function cardButton(c: Card, i: number, s: GameState, rerender: () => void): HTMLButtonElement {
  const face = FACE[c.value];
  return h('button', {
    class: `card ${KIND_CLASS[c.kind]}`,
    'data-id': c.id,
    'aria-label': accessibleName(c),
    'aria-expanded': c.kind === 'monster' ? String(chooserFor === i) : undefined,
    onclick: () => tapCard(s, i, rerender),
  },
    h('span', { class: 'v', 'aria-hidden': 'true' }, face ?? String(c.value)),
    h('span', { class: 'g', 'aria-hidden': 'true' }, GLYPH[c.suit]),
    h('span', { class: 'n', 'aria-hidden': 'true' }, face ? `${cardName(c)} · ${c.value}` : cardName(c)),
  );
}

function act(s: GameState, next: GameState, rerender: () => void): void {
  chooserFor = null;
  pulse = next.health < s.health ? 'hurt' : next.health > s.health ? 'heal' : null;
  setState(next); // an ended run switches to the end screen inside setState
  if (next.status === 'playing') rerender();
}

function tapCard(s: GameState, i: number, rerender: () => void): void {
  const c = s.room[i];
  if (c.kind !== 'monster') return act(s, resolve(s, i, 'use'), rerender);
  const o = options(s, i);
  // Nothing to choose and nothing to explain: fight bare-handed straight away.
  if (!o.weapon && !o.fireball && !s.weapon) return act(s, resolve(s, i, 'bare'), rerender);
  chooserFor = chooserFor === i ? null : i;
  pulse = null;
  rerender();
}

function chooser(s: GameState, i: number, rerender: () => void): HTMLElement {
  const c = s.room[i];
  const o = options(s, i);
  const pick = (how: How) => () => act(s, resolve(s, i, how), rerender);
  return h('div', { class: 'panel chooser', role: 'group', 'aria-label': `Fight ${cardName(c)}` },
    o.weapon && h('button', { class: 'btn primary', onclick: pick('weapon') },
      `Weapon (take ${Math.max(0, c.value - s.weapon!.card.value)})`),
    o.fireball && h('button', { class: 'btn primary', onclick: pick('fireball') }, 'Fireball'),
    h('button', { class: 'btn', onclick: pick('bare') },
      `Bare hands (take ${c.value})`,
      !o.weapon && s.weapon && o.weaponReason ? h('small', {}, o.weaponReason) : null),
    h('button', { class: 'link', onclick: () => { chooserFor = null; rerender(); } }, 'Cancel'),
  );
}

export function render(root: HTMLElement): void {
  const s = getState();
  if (!s || s.status !== 'playing') { go({ name: 'home' }); return; }
  chooserFor = null;
  pulse = null;
  draw(root, s);
}

function draw(root: HTMLElement, s: GameState): void {
  const rerender = () => { root.replaceChildren(); draw(root, getState()!); };
  const hero = HEROES[s.hero];
  const fleeCheck = canFlee(s);
  const health = Math.max(0, s.health);
  const pct = Math.round((health / s.maxHealth) * 100);
  if (chooserFor !== null && !s.room[chooserFor]) chooserFor = null;

  root.append(h('main', { class: 'screen dungeon' },
    h('header', { class: 'top' },
      h('b', {}, hero.fireballMax > 0 ? `${hero.name} · Fireball ×${s.fireballs}` : hero.name),
      h('span', {}, `${s.mode === 'daily' && s.dateKey ? `Daily #${dailyNumber(s.dateKey)}` : 'Free'} · `,
        h('span', { class: 'code' }, formatCode(s.code))),
    ),
    h('div', {
      class: `hp${pulse ? ' ' + pulse : ''}`, role: 'progressbar', 'aria-label': 'Health',
      'aria-valuemin': 0, 'aria-valuemax': s.maxHealth, 'aria-valuenow': health,
    }, h('i', { style: `width:${pct}%` })),
    h('p', { class: 'meta' }, `${health} / ${s.maxHealth} health · ${s.deck.length + s.room.length} cards left`),
    h('div', { class: 'room' }, ...s.room.map((c, i) => cardButton(c, i, s, rerender))),
    chooserFor !== null ? chooser(s, chooserFor, rerender) : null,
    h('div', { class: 'row' },
      h('div', { class: 'wpn' }, weaponText(s)),
      h('button', {
        class: 'btn flee', disabled: !fleeCheck.ok,
        'aria-describedby': fleeCheck.ok ? undefined : 'flee-reason',
        onclick: () => { chooserFor = null; pulse = null; setState(flee(s)); rerender(); },
      }, 'Flee'),
    ),
    fleeCheck.ok ? null : h('p', { id: 'flee-reason', class: 'flee-reason' }, fleeCheck.reason!),
  ));
}
