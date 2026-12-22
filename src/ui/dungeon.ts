import { playEffect, type EffectId } from '../audio';
import type { Card } from '../rules/cards';
import { dailyNumber } from '../rules/daily';
import { armorOf, keptText, roomsText, SHUFFLE_EVERY, upgradeDue } from '../rules/endless';
import { canFlee, flee, isDark, options, resolve, type GameState, type How } from '../rules/game';
import { HEROES } from '../rules/heroes';
import { accessibleName, cardName, shortName, growthOf } from '../rules/names';
import { formatCode } from '../rules/seed';
import { FLEE_COST } from '../rules/twists';
import { cardsLeft, good, heroClass } from './accent';
import { announce } from './announce';
import { currentScreen, getState, go, restartRun, setState, startTutorial } from './app';
import { cardFace, KIND_CLASS } from './cardface';
import { copyText } from './copy';
import { openDeckView } from './deckview';
import { h, icon } from './dom';
import { lockInput } from './inputlock';
import { openSettings } from './settings';
import { ask } from './sheet';
import { keepEndlessScore } from '../storage';
import { markStep, stepFor, tutorialDeck, type TutorialStep } from './tutorial';

// Screen-local UI state, reset whenever the dungeon is entered from elsewhere.
let chooserFor: number | null = null;
let pulse: 'hurt' | 'heal' | null = null;
// Where keyboard focus goes after the next redraw, so it never drops to the top of the page.
let focusTarget: { slot: number } | 'chooser' | 'menu' | 'menu-button' | null = null;
let menuOpen = false;
// How the room just changed: plays that entrance on the next redraw only.
let entrance: 'dealt' | 'fled' | null = null;
const NOTICE_MS = 2500;
let noticeTimer = 0;
const COPIED_MS = 1500;
let copiedTimer = 0;
const COPY_PATH = 'M16 1H4a2 2 0 0 0-2 2v14h2V3h12zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11z';
const MENU_PATH = 'M3 6h18v2H3zm0 5h18v2H3zm0 5h18v2H3z';
const CHECK_PATH = 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z';

/** Damage and healing of one move, apart: the Warlock can take a hit and heal at once, so the change in health hides both. */
const outcome = (s: GameState, next: GameState) => ({
  damage: next.stats.damageTaken - s.stats.damageTaken,
  healed: next.stats.healed - s.stats.healed,
});

/** What just happened, in words, for the live region. */
function describe(s: GameState, next: GameState, c: Card, how: How): string {
  const { damage, healed } = outcome(s, next);
  const drained = healed > 0 ? `, then healed ${healed}` : '';
  const what = how === 'fireball' ? `${HEROES[s.hero].charge} destroyed the ${cardName(c)}.`
    : c.kind === 'weapon' ? `Equipped the ${cardName(c)}.`
    : c.kind === 'potion' ? (healed > 0 ? `Healed ${healed}.` : `The ${cardName(c)} had no effect.`)
    : damage > 0 ? `Took ${damage} damage${drained}.` : `Beat the ${cardName(c)} with no damage${drained}.`;
  const room = next.status === 'playing' && next.resolvedInRoom === 0 ? ' New room.' : '';
  const last = s.room.length - 1;
  const flipped = isDark(s, last) ? ` The dark card is ${accessibleName(s.room[last])}.` : '';
  const up = upgradeDue(next) ? ' Choose an upgrade.' : '';
  return `${what} ${Math.max(0, next.health)} of ${next.maxHealth} health.${room}${flipped}${up}`;
}

/** The sounds of a move: its own, then what it leads to. */
export function effectsFor(s: GameState, next: GameState, c: Card, how: How): EffectId[] {
  if (next.status === 'dead') return ['death'];
  const { damage, healed } = outcome(s, next);
  const own: EffectId = how === 'fireball' ? (HEROES[s.hero].charge === 'Rage' ? 'slash' : 'fireball')
    : c.kind === 'weapon' ? 'equip'
    : c.kind === 'potion' ? (healed > 0 ? 'heal' : 'waste')
    : damage === 0 ? 'clean' : how === 'weapon' ? 'slash' : 'hurt';
  const effects: EffectId[] = c.kind === 'monster' && healed > 0 ? [own, 'heal'] : [own];
  if (next.status === 'won') effects.push('win');
  else if (next.resolvedInRoom === 0) effects.push('deal');
  return effects;
}

const inTutorial = (): boolean => currentScreen().name === 'tutorial';
const leaveTutorial = (): void => go({ name: 'home' });
/** The tutorial's step to be spoken after whatever else is said; nothing in a real run. */
function spokenStep(s: GameState): string {
  if (!inTutorial()) return '';
  const step = stepFor(s, chooserFor !== null);
  return ` ${step.text} ${step.more}`;
}

/** The tutorial's panel. Got it only when there is nothing to tap. */
function stepPanel(s: GameState, step: TutorialStep, rerender: () => void): HTMLElement {
  return h('div', { class: 'panel hint', role: 'group', 'aria-label': 'Tutorial' },
    h('p', {}, h('b', {}, step.text), h('br', {}), step.more),
    h('div', { class: 'hint-row' },
      h('button', { class: 'link', onclick: leaveTutorial }, 'Leave tutorial'),
      !!step.step && h('span', { class: 'step' }, step.step),
      !!step.look && h('button', { class: 'btn primary', onclick: () => { markStep(step.id); announce(spokenStep(s).trim()); rerender(); } }, 'Got it')),
  );
}

/** Leaves only the target usable: everything beside it, at every level, is switched off except the panel. */
function spotlight(root: HTMLElement, target: HTMLElement): void {
  const main = root.querySelector('.dungeon')!;
  main.classList.add('spot');
  for (let el: HTMLElement = target; el !== main; el = el.parentElement!) {
    for (const other of el.parentElement!.children) if (other !== el && !other.matches('.hint')) other.setAttribute('inert', '');
  }
}

export function weaponText(s: GameState): string {
  if (!s.weapon) return 'No weapon';
  const { card, lastKill } = s.weapon;
  const limit = lastKill === null ? 'hits any' : HEROES[s.hero].weaponHitsEqual ? `hits ≤ ${lastKill}` : `hits < ${lastKill}`;
  return `⚔ ${cardName(card)} ${card.value} · ${limit}`;
}

/** The Ranger's line. Clearing the room before a shuffle throws the deck's order away, so only a flee deals its top card. */
function nextText(s: GameState): string {
  const shuffling = s.mode === 'endless' && s.rooms % SHUFFLE_EVERY === SHUFFLE_EVERY - 1;
  if (shuffling && !canFlee(s).ok) return 'Next: unknown until the shuffle';
  const c = s.deck[0];
  return `${shuffling ? 'If you flee' : 'Next'}: ${shortName(c)}${growthOf(c) > 0 ? ' ·' : ''} ${c.value}`;
}

/** Says why a tap did nothing: a sound, a spoken message and a floating one. */
function blocked(root: HTMLElement, reason: string): void {
  playEffect('blocked');
  announce(reason);
  fleeNotice(root, reason);
}

/** Floats the reason above the Flee button for a moment; a repeat tap starts it over. */
function fleeNotice(root: HTMLElement, reason: string): void {
  clearTimeout(noticeTimer);
  root.querySelector('.flee-notice')?.remove();
  const el = h('div', { class: 'flee-notice', 'aria-hidden': 'true' }, reason); // spoken through announce()
  root.querySelector('.dungeon .row')!.append(el);
  noticeTimer = window.setTimeout(() => el.remove(), NOTICE_MS);
}

/** The seed as a button that copies it; the icon turns into a check for a moment. */
function seedButton(code: string, fallback: HTMLElement): HTMLButtonElement {
  const btn = h('button', {
    class: 'seed-copy', 'aria-label': `Copy seed ${code}`, title: 'Copy seed',
    onclick: async () => {
      if (!await copyText(code, fallback)) return;
      announce('Seed copied');
      clearTimeout(copiedTimer);
      btn.classList.add('copied');
      btn.lastElementChild!.replaceWith(icon(CHECK_PATH));
      copiedTimer = window.setTimeout(() => {
        btn.classList.remove('copied');
        btn.lastElementChild!.replaceWith(icon(COPY_PATH));
      }, COPIED_MS);
    },
  }, h('span', { class: 'code' }, code), icon(COPY_PATH));
  return btn;
}

function cardButton(c: Card, i: number, s: GameState, rerender: () => void, kept: boolean): HTMLButtonElement {
  return h('button', {
    class: `card ${KIND_CLASS[c.kind]}${kept ? ' kept' : ''}`,
    'data-id': c.id,
    'aria-label': accessibleName(c),
    'aria-expanded': c.kind === 'monster' ? String(chooserFor === i) : undefined,
    onclick: () => tapCard(s, i, rerender),
  }, ...cardFace(c));
}

function darkCard(root: HTMLElement): HTMLButtonElement {
  return h('button', {
    class: 'card dark', 'aria-label': 'Face-down card', 'aria-disabled': 'true',
    onclick: () => blocked(root, 'Play another card first'),
  }, h('span', { class: 'g', 'aria-hidden': 'true' }, '?'));
}

function act(s: GameState, i: number, how: How, rerender: () => void): void {
  const next = resolve(s, i, how);
  chooserFor = null;
  const { damage, healed } = outcome(s, next);
  pulse = damage > 0 ? 'hurt' : healed > 0 ? 'heal' : null;
  if (next.resolvedInRoom === 0) entrance = 'dealt';
  focusTarget = { slot: s.slots[i] };
  announce(describe(s, next, s.room[i], how) + spokenStep(next));
  playEffect(...effectsFor(s, next, s.room[i], how));
  setState(next); // an ended run switches to the end screen inside setState
  if (upgradeDue(next)) go({ name: 'upgrade' });
  else if (next.status === 'playing') rerender();
}

function tapCard(s: GameState, i: number, rerender: () => void): void {
  const c = s.room[i];
  if (c.kind !== 'monster') return act(s, i, 'use', rerender);
  const o = options(s, i);
  // Nothing to choose and nothing to explain: fight bare-handed straight away.
  if (!o.weapon && !o.fireball && !s.weapon) return act(s, i, 'bare', rerender);
  chooserFor = chooserFor === i ? null : i;
  if (chooserFor !== null) playEffect('tap');
  focusTarget = chooserFor === null ? { slot: s.slots[i] } : 'chooser';
  pulse = null;
  if (inTutorial()) announce(spokenStep(s).trim());
  rerender();
}

function chooser(s: GameState, i: number, rerender: () => void): HTMLElement {
  const c = s.room[i];
  const o = options(s, i);
  const pick = (how: How) => () => act(s, i, how, rerender);
  // The engine's own number, so the label always matches the hit.
  const take = (how: How, unshielded: number) => {
    const damage = resolve(s, i, how).stats.damageTaken - s.stats.damageTaken;
    return `(take ${damage}${damage < unshielded ? `, ${s.mode === 'endless' ? 'armor' : 'shield'} −${unshielded - damage}` : ''})`;
  };
  return h('div', { class: 'panel chooser', role: 'group', 'aria-label': `Fight ${cardName(c)}` },
    o.weapon && h('button', { class: 'btn primary', 'data-how': 'weapon', onclick: pick('weapon') },
      `Weapon ${take('weapon', Math.max(0, c.value - s.weapon!.card.value))}`),
    o.fireball && h('button', { class: 'btn primary', 'data-how': 'fireball', onclick: pick('fireball') }, HEROES[s.hero].charge),
    h('button', { class: 'btn', 'data-how': 'bare', onclick: pick('bare') },
      `Bare hands ${take('bare', c.value)}`,
      !o.weapon && s.weapon && o.weaponReason ? h('small', {}, o.weaponReason) : null),
    h('button', { class: 'link', onclick: () => { chooserFor = null; focusTarget = { slot: s.slots[i] }; rerender(); } }, 'Cancel'),
  );
}

export function render(root: HTMLElement): void {
  const s = getState();
  if (!s || s.status !== 'playing') { go({ name: 'home' }); return; }
  if (upgradeDue(s)) { go({ name: 'upgrade' }); return; }
  chooserFor = null;
  pulse = null;
  focusTarget = null;
  menuOpen = false;
  entrance = null;
  draw(root, s);
  if (inTutorial()) announce(spokenStep(s).trim());
}

function restart(e: Event): void {
  const s = getState()!;
  ask(e.currentTarget as HTMLElement, `Restart this run from the first room?${s.mode === 'endless' ? keptText(s.rooms) : " This attempt won't count toward your bests."}`, 'Restart run', restartRun);
}

function abandon(e: Event): void {
  const s = getState()!;
  ask(e.currentTarget as HTMLElement, `Abandon this run?${s.mode === 'endless' ? keptText(s.rooms) : " It won't count toward your bests."}`, 'Abandon run', () => {
    if (s.mode === 'endless') keepEndlessScore(s);
    setState(null);
    go({ name: 'home' });
  });
}

/** The pause menu: a bottom sheet over the dimmed room. The run is already saved, so leaving loses nothing. */
function menu(rerender: () => void): HTMLElement {
  const resume = () => { menuOpen = false; focusTarget = 'menu-button'; rerender(); };
  const settings = h('button', { class: 'link', onclick: () => openSettings(settings) }, 'Settings');
  const buttons = inTutorial() ? [
    h('button', { class: 'btn', onclick: startTutorial }, 'Restart tutorial'),
    h('button', { class: 'btn', onclick: leaveTutorial }, 'Leave tutorial'),
    h('div', { class: 'menu-links' }, settings),
    h('p', { class: 'menu-note' }, 'A real run is saved here, and you continue it from Home.'),
  ] : [
    h('button', { class: 'btn', onclick: restart }, 'Restart run'),
    h('button', { class: 'btn', onclick: () => go({ name: 'home' }) }, 'Save & Exit to menu'),
    h('div', { class: 'menu-links' },
      h('button', { class: 'link', onclick: () => go({ name: 'howto', from: 'dungeon' }) }, 'How to play'),
      h('button', { class: 'link', onclick: () => go({ name: 'about', from: 'dungeon' }) }, 'About'),
      settings,
    ),
    h('p', { class: 'menu-note' }, 'Your run is saved. Continue it from Home.'),
    h('button', { class: 'link abandon', onclick: abandon }, 'Abandon run'),
  ];
  return h('div', { class: 'menu-layer', onkeydown: (e: KeyboardEvent) => { if (e.key === 'Escape') resume(); } },
    h('div', { class: 'menu-backdrop', onclick: resume }),
    h('div', { class: 'panel menu-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu' },
      h('button', { class: 'btn primary', onclick: resume }, 'Resume'),
      ...buttons,
    ),
  );
}

function draw(root: HTMLElement, s: GameState): void {
  const rerender = () => {
    root.replaceChildren();
    draw(root, getState()!);
    lockInput();
    const target = focusTarget;
    focusTarget = null;
    const step = root.querySelector<HTMLButtonElement>('.spot :is(.hint .primary, button.hint-target)');
    if (step) step.focus();
    else if (target === 'chooser') root.querySelector<HTMLButtonElement>('.chooser button')?.focus();
    else if (target === 'menu') root.querySelector<HTMLButtonElement>('.menu-sheet button')?.focus();
    else if (target === 'menu-button') root.querySelector<HTMLButtonElement>('.menu-btn')?.focus();
    else if (target) {
      // The card in that place, else the next one along, else the last.
      const cards = [...root.querySelectorAll<HTMLButtonElement>('.room .card')];
      (cards.find(c => [...c.parentElement!.children].indexOf(c) >= target.slot) ?? cards[cards.length - 1] ?? root.querySelector<HTMLButtonElement>('.flee'))?.focus();
    }
  };
  const enter = entrance;
  entrance = null;
  const hero = HEROES[s.hero];
  const fleeCheck = canFlee(s);
  const health = Math.max(0, s.health);
  const pct = Math.round((health / s.maxHealth) * 100);
  if (chooserFor !== null && !s.room[chooserFor]) chooserFor = null;

  const lesson = inTutorial();
  const step = lesson ? stepFor(s, chooserFor !== null) : null;
  const left = cardsLeft(s.deck.length + s.room.length, lesson ? tutorialDeck().length : undefined);
  const deck = h('button', {
    class: 'link deck-open', 'aria-label': `${left.textContent}, show the deck`, onclick: () => {
      // The next step is drawn first, under the sheet; closing it lands there.
      if (lesson) { markStep('deck'); rerender(); openDeckView(root.querySelector<HTMLElement>('.hint-target') ?? root.querySelector<HTMLElement>('.deck-open')!, s, tutorialDeck()); return; }
      openDeckView(deck, s);
    },
  }, left);
  const copyFallback = h('div', { class: 'copy-fallback', hidden: true });
  root.append(h('main', { class: step ? 'screen dungeon hinted' : 'screen dungeon' },
    h('header', { class: 'top' },
      h('b', { class: heroClass(s.hero) }, hero.fireballMax > 0 ? `${hero.name} · ${hero.charge} ×${s.fireballs}`
        : hero.firstFightReduction > 0 && !s.foughtInRoom ? `${hero.name} · Shield ready` : hero.name),
      lesson ? h('span', {}, 'Tutorial') : h('span', {}, `${s.mode === 'daily' && s.dateKey ? `Daily #${dailyNumber(s.dateKey)}` : s.mode === 'endless' ? 'Endless' : 'Free'} · `,
        seedButton(formatCode(s.code), copyFallback)),
      h('button', {
        class: 'menu-btn', 'aria-label': 'Menu', 'aria-expanded': String(menuOpen),
        onclick: () => { markStep('menu'); menuOpen = true; chooserFor = null; focusTarget = 'menu'; rerender(); },
      }, icon(MENU_PATH)),
    ),
    copyFallback,
    h('div', {
      class: `hp${pulse ? ' ' + pulse : ''}`, role: 'progressbar', 'aria-label': 'Health',
      'aria-valuemin': 0, 'aria-valuemax': s.maxHealth, 'aria-valuenow': health,
    }, h('i', { style: `width:${pct}%` })),
    h('p', { class: 'meta' }, good(`${health} / ${s.maxHealth}`), ' health · ', deck),
    s.mode === 'endless' ? h('p', { class: 'endless-line' }, [`Room ${s.rooms + 1}`, `shuffle after ${roomsText(SHUFFLE_EVERY - s.rooms % SHUFFLE_EVERY)}`,
      armorOf(s) > 0 ? `Armor ${armorOf(s)}` : ''].filter(Boolean).join(' · ')) : null,
    hero.seesNext && s.deck[0] ? h('p', { class: 'next' }, nextText(s)) : null,
    step && stepPanel(s, step, rerender),
    h('div', { class: enter ? `room ${enter}` : 'room' }, ...[0, 1, 2, 3].map(slot => {
      const i = s.slots.indexOf(slot);
      if (isDark(s, i)) return darkCard(root);
      // An empty place keeps its size, so the other cards don't move. After a deal, room[0] is the leftover.
      return s.room[i] ? cardButton(s.room[i], i, s, rerender, enter === 'dealt' && i === 0) : h('div', { class: 'gap' });
    })),
    chooserFor !== null ? chooser(s, chooserFor, rerender) : null,
    h('div', { class: 'row' },
      h('div', { class: 'wpn' }, weaponText(s)),
      s.undo && h('button', {
        class: 'btn undo',
        onclick: () => {
          const before = s.undo!;
          chooserFor = null; pulse = null; focusTarget = { slot: 0 };
          setState(before);
          playEffect('undo');
          announce(`Move undone. ${before.health} of ${before.maxHealth} health.${spokenStep(before)}`);
          rerender();
        },
      }, 'Undo'),
      h('button', {
        // Not `disabled`: a blocked tap must still land, to say why.
        class: 'btn flee', 'aria-disabled': fleeCheck.ok ? undefined : 'true',
        'aria-describedby': fleeCheck.ok ? undefined : 'flee-reason',
        onclick: () => {
          if (!fleeCheck.ok) {
            blocked(root, fleeCheck.reason!);
            return;
          }
          const next = flee(s);
          chooserFor = null; pulse = next.health < s.health ? 'hurt' : null; focusTarget = { slot: 0 }; entrance = 'fled';
          const { reason } = canFlee(next);
          setState(next);
          playEffect('flee');
          announce(`Fled. New room.${next.health < s.health ? ` ${next.health} of ${next.maxHealth} health.` : ''}${reason ? ` ${reason}.` : ''}${spokenStep(next)}`);
          rerender();
          if (reason) fleeNotice(root, reason);
        },
      }, s.twists.includes('current') ? `Flee −${FLEE_COST}` : 'Flee'),
    ),
    fleeCheck.ok ? null : h('p', { id: 'flee-reason', class: 'sr-only' }, fleeCheck.reason!),
    menuOpen ? menu(rerender) : null,
  ));
  const target = step?.target && root.querySelector<HTMLElement>(step.target);
  if (!target) return;
  target.classList.add('hint-target');
  spotlight(root, target);
}
