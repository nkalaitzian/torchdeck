import { buildDeck, type Card, type Suit } from '../rules/cards';
import { accessibleName, cardName } from '../rules/names';
import { announce } from './announce';
import { back } from './app';
import { cardFace, KIND_CLASS } from './cardface';
import { h } from './dom';

/** One line of character per card name. Clubs and spades share their monsters. */
export const FLAVOUR: Record<string, string> = {
  Rat: 'It was here first, and it knows it.',
  Bat: 'Hates your torch. Loves your hair.',
  Slime: 'Slow, patient and very hard to get out of a boot.',
  Kobold: 'Braver in a group. Sadly for it, this one is alone.',
  Spider: 'Has been knitting something in your size.',
  Skeleton: 'All that is left of the last person who skipped the tutorial.',
  Zombie: "Not in a hurry. It knows you'll get tired first.",
  Goblin: 'Quick hands, slow wits. Wants your boots.',
  Wraith: 'The cold spot in the corridor, only closer.',
  Orc: 'Knocks once. The door was not locked.',
  Troll: 'Used to have a bridge. Does not want to talk about it.',
  Ogre: 'Thinks you are lunch. Has been wrong only once.',
  Dragon: 'Sleeps on gold, wakes for footsteps.',
  Herb: 'Tastes like lawn. Works a little.',
  Tonic: 'The label promises everything and delivers three.',
  Salve: 'Smells awful, so you know it is medicine.',
  Draught: 'Drink it in one go and try not to breathe.',
  Potion: 'Red, warm and best not asked about.',
  Elixir: 'Brewed by moonlight, sold at daylight prices.',
  Remedy: 'Someone down here used to be a very good doctor.',
  Panacea: 'Cures everything except bad decisions.',
  'Phoenix Tear': 'It cried once. It was worth the wait.',
  Dagger: 'Better than nothing, and only just.',
  Club: 'A tree with a grudge.',
  Spear: 'Keeps trouble at arm\'s length, plus a bit.',
  Sword: 'Plain, straight and honest. Unlike the dungeon.',
  Axe: 'Meant for firewood. Has opinions about skulls.',
  Mace: 'For when the point is not to have a point.',
  Warhammer: 'Every problem starts to look like a nail.',
  Halberd: 'An axe on a spear, by someone who could not choose.',
  Greatsword: 'Takes two hands and most of the corridor.',
};

function rules(c: Card): string {
  if (c.kind === 'potion') return `Heals ${c.value}, up to your starting health. Only the first potion in a room heals.`;
  if (c.kind === 'weapon') return `Takes ${c.value} off a monster's hit. It replaces the weapon you hold.`;
  return `Hits you for ${c.value}, less your weapon's value. ${c.value === 2
    ? 'A weapon that kills it then has nothing left to hit.' : `A weapon that kills it then only hits below ${c.value}.`}`;
}

const KIND = { monster: 'Monster', potion: 'Potion', weapon: 'Weapon' } as const;
const SUITS: [Suit, string][] = [['C', 'Clubs, monsters'], ['S', 'Spades, monsters'], ['H', 'Hearts, potions'], ['D', 'Diamonds, weapons']];

/** Every card, and what the selected one does. */
export function render(root: HTMLElement): void {
  const deck = buildDeck();
  const detail = h('div', { class: 'panel gallery-detail' });
  const select = (c: Card) => {
    for (const b of root.querySelectorAll<HTMLElement>('.deck-card')) b.setAttribute('aria-pressed', String(b.dataset.card === c.id));
    detail.replaceChildren(
      h('div', { class: `card small ${KIND_CLASS[c.kind]}`, 'aria-hidden': 'true' }, ...cardFace(c)),
      h('div', {},
        h('b', {}, cardName(c)), h('small', {}, `${KIND[c.kind]} · ${c.value}`),
        h('p', {}, rules(c)), h('p', { class: 'flavour' }, FLAVOUR[cardName(c)])),
    );
  };
  root.append(h('main', { class: 'screen gallery' },
    h('h1', {}, 'Cards'),
    ...SUITS.map(([suit, name]) => h('div', { class: 'deck-suit', role: 'group', 'aria-label': name },
      ...deck.filter(c => c.suit === suit).map(c => h('button', {
        class: `deck-card ${KIND_CLASS[c.kind]}`, 'data-card': c.id, 'aria-label': accessibleName(c), 'aria-pressed': 'false',
        onclick: () => { select(c); announce(`${rules(c)} ${FLAVOUR[cardName(c)]}`); },
      }, ...cardFace(c).slice(0, 2))))),
    h('div', { class: 'spacer' }),
    h('div', { class: 'float-foot' }, detail, h('button', { class: 'btn primary', onclick: back }, 'Back')),
  ));
  select(deck[0]);
}
