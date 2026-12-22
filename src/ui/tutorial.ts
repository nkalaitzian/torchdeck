import { buildDeck, type Card } from '../rules/cards';
import { newGame, type GameState } from '../rules/game';
import { markSeen, type Hint } from './hints';
import { h } from './dom';
import { finishTutorial } from '../storage';
import { go } from './app';

// Eleven cards in a fixed order. The steps below were written for it and tested against the real rules:
// followed, they reach the last room with 15 health, where even the worst play still wins.
const IDS = ['D6', 'C9', 'H5', 'S4', 'C13', 'S12', 'C8', 'C5', 'H7', 'S10', 'D10'];
export const tutorialDeck = (): Card[] => {
  const all = buildDeck();
  return IDS.map(id => all.find(c => c.id === id)!);
};

/** The steps that only explain or open something; the others are done once the game shows it. */
const seen = new Set<string>();
export const markStep = (id: string | undefined): void => { if (id) seen.add(id); };

export function newTutorial(): GameState {
  seen.clear();
  const deck = tutorialDeck();
  // The Cleric is a hero whose own rule never comes up with these cards. The code is not used.
  return { ...newGame({ mode: 'free', code: '00000000', hero: 'cleric' }), room: deck.slice(0, 4), deck: deck.slice(4) };
}

interface Step {
  id: string;
  text: string;
  more: string;
  target: string | ((s: GameState) => string);
  /** Said instead once the player has tapped the monster and must choose how to fight. */
  fight?: string;
  /** Nothing to tap: the panel gets a Got it button. */
  look?: boolean;
  /** Missing: done once markStep() was called. */
  done?: (s: GameState) => boolean;
}
const played = (s: GameState, id: string) => ![...s.room, ...s.deck].some(c => c.id === id);
const card = (id: string) => ({ id, target: `[data-id=${id}]`, done: (s: GameState) => played(s, id) });

const STEPS: Step[] = [
  { ...card('D6'), text: 'Tap the Axe to pick it up.', more: "A weapon takes its value off a monster's hit." },
  {
    ...card('C9'), text: 'Now tap the Goblin.', more: 'Clubs and spades are monsters. The number is how hard they hit.',
    fight: 'It hits for 9. The Axe blocks 6, so you lose 3.',
  },
  { id: 'wpn', target: '.wpn', look: true, text: 'Your Axe got weaker.', more: 'It only hits monsters below its last kill: now below 9.' },
  { ...card('H5'), text: 'Tap the Draught to heal.', more: 'That is 3 cards played, so the Slime stays and a new room is dealt.' },
  {
    id: 'flee', target: '.flee', done: s => s.stats.fled > 0,
    text: 'Three strong monsters: flee!', more: "All 4 cards go under the deck. You can't flee twice in a row.",
  },
  {
    ...card('C5'), text: 'Tap the Kobold.', more: 'It is a 5, below 9, so your Axe can still hit it.',
    fight: 'The Axe blocks all of it: you lose nothing.',
  },
  { ...card('H7'), text: 'Tap the Elixir.', more: "You're at full health, so it heals nothing. But it is safer than the Wraith." },
  { ...card('D10'), text: 'Take the Greatsword.', more: 'It replaces your Axe, and a new weapon hits any monster.' },
  { id: 'deck', target: '.deck-open', text: 'Tap "cards left".', more: 'It shows which cards are still to come.' },
  {
    ...card('C13'), text: 'Strongest first: tap the Ogre.', more: 'After a kill, a weapon only hits weaker monsters.',
    fight: 'The Greatsword blocks 10 of 13, so you lose 3.',
  },
  {
    id: 'order', target: s => `[data-id=${played(s, 'S12') ? 'S10' : 'S12'}]`, done: s => played(s, 'S12') && played(s, 'S10'),
    text: 'Keep going: next strongest.', more: 'The Troll, then the Wraith.', fight: 'Weaker than your last kill, so the Greatsword still works.',
  },
  { id: 'menu', target: '.menu-btn', text: 'Need a break? Open the menu.', more: 'Real runs save themselves: leave and carry on whenever you like.' },
];

export interface TutorialHint extends Omit<Hint, 'id'> { id: string; more: string; step?: string; look?: boolean }

/** What to say now. `choosing`: the player is picking how to fight. */
export function stepFor(s: GameState, choosing: boolean): TutorialHint {
  const i = STEPS.findIndex(t => t.done ? !t.done(s) : !seen.has(t.id));
  if (i < 0) return { id: 'finish', text: 'Your turn!', more: s.room.length > 1 ? 'In the last room you must play every card. Which one first?' : 'One card left.' };
  const t = STEPS[i];
  const step = `${i + 1} of ${STEPS.length}`;
  return choosing && t.fight
    ? { id: t.id, text: 'Fight it with your weapon.', more: t.fight, target: '.chooser .primary', step }
    : { id: t.id, text: t.text, more: t.more, target: typeof t.target === 'string' ? t.target : t.target(s), look: t.look, step };
}

/** Won: Home stops offering it, and the hints it covered stay away. It has no second potion in a room, so that hint stays. */
export function completeTutorial(): void {
  finishTutorial();
  for (const id of ['room', 'flee', 'weapon', 'kill', 'deck', 'menu'] as const) markSeen(id);
}

export function renderReady(root: HTMLElement): void {
  root.append(h('main', { class: 'screen end' },
    h('div', { class: 'spacer' }),
    h('header', { class: 'end-head' },
      h('h1', {}, "You're ready"),
      h('p', { class: 'score' }, 'You cleared the tutorial dungeon.'),
    ),
    h('p', { class: 'panel' }, 'A real run has 44 cards, and each of the eight heroes has a rule of their own. The Daily Dungeon is the same for everyone, and new every day.'),
    h('button', { class: 'btn primary', onclick: () => go({ name: 'pick', mode: 'daily' }) }, "Play today's Daily Dungeon"),
    h('button', { class: 'btn', onclick: () => go({ name: 'home' }) }, 'Home'),
    h('div', { class: 'spacer' }),
  ));
}
