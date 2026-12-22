import { announce } from './announce';
import { back, startTutorial } from './app';
import { h } from './dom';
import { resetHints } from './hints';

export const CREDIT = 'Room rules inspired by the solitaire card game Scoundrel by Zach Gage and Kurt Bieg.';

const p = (text: string) => h('p', {}, text);
const li = (...parts: (string | Node)[]) => h('li', {}, ...parts);

export function render(root: HTMLElement): void {
  const hints = h('button', {
    class: 'btn', onclick: () => { resetHints(); hints.textContent = 'Hints are on again'; announce('Hints are on again'); },
  }, 'Show hints again');
  root.append(h('main', { class: 'screen howto' },
    h('h1', {}, 'How to play'),
    p('Get through the whole deck alive. The deck has 44 cards: monsters, potions and weapons.'),
    h('button', { class: 'btn', onclick: startTutorial }, 'Play the tutorial'),
    h('h2', {}, 'Rooms'),
    h('ul', {},
      li('Each room shows 4 cards. Tap them one at a time.'),
      li('After you deal with 3, the fourth stays and the next room fills up around it.'),
      li('You can flee a room before touching any of its cards: all 4 go to the bottom of the deck. You can\'t flee two rooms in a row.'),
      li('Undo takes back the first card you play in a room, so you can pick another or flee instead. It is gone once you play a second card, and there is no Undo in Darkness.'),
      li('Tap "cards left" to see the whole deck, with the cards you have played greyed out.'),
      li('When the deck can\'t fill a room, the last cards form the final room, and you must deal with all of them.'),
    ),
    h('h2', {}, 'Cards'),
    h('ul', {},
      li(h('b', {}, '♥ Potions'), ' heal their value, up to your starting health. Only the first potion in a room heals.'),
      li(h('b', {}, '♦ Weapons'), ' replace your old weapon.'),
      li(h('b', {}, '♣ ♠ Monsters'), ' (2 to 14) hurt you by their value. With a weapon you take only the difference, but after each kill a weapon can only hit monsters lower than its last kill. You can always choose bare hands.'),
    ),
    h('h2', {}, 'Heroes'),
    h('ul', {},
      li(h('b', {}, 'Knight'), ': a weapon may also hit a monster equal to its last kill.'),
      li(h('b', {}, 'Cleric'), ': the second potion in a room heals half its value.'),
      li(h('b', {}, 'Mage'), ': two Fireballs per run, each destroys a monster of 7 or lower.'),
      li(h('b', {}, 'Barbarian'), ': starts with 26 health but can never flee.'),
      li(h('b', {}, 'Paladin'), ': the first monster fought in each room deals 1 less damage.'),
      li(h('b', {}, 'Rogue'), ': may flee after playing one card of a room, and two rooms in a row (not three).'),
      li(h('b', {}, 'Ranger'), ': always sees the next card of the deck.'),
      li(h('b', {}, 'Warlock'), ': starts with 16 health; the first monster beaten in each room heals 1, up to 16.'),
    ),
    h('h2', {}, 'Twists'),
    p('Optional rule changes for a Free Run. Runs with a twist keep their own bests.'),
    h('ul', {},
      li(h('b', {}, 'Darkness'), ': one card per room is face down. It flips once you play another card of the room.'),
      li(h('b', {}, 'The current'), ': you can flee as many rooms in a row as you like, but each one costs 2 health.'),
    ),
    h('h2', {}, 'Winning'),
    p('Health 0 means death; your score is the cards you cleared. Clear all 44 and your score is the health you have left.'),
    p('Daily Dungeon: everyone gets the same deck and hero each day. Free Run: any hero, a random deck, or type a seed. To send a friend your deck, tap Copy link when a run ends.'),
    h('details', { class: 'panel irl' },
      h('summary', {}, 'Play it with a real deck'),
      h('ul', {},
        li('Take out the jokers, the red jacks, queens, kings and aces: 44 cards are left. Shuffle them face down; that is the dungeon.'),
        li('♣ and ♠ are monsters, ♦ weapons, ♥ potions. Number cards count their number; Jack 11, Queen 12, King 13, Ace 14.'),
        li('Keep your health on paper or with dice. Start at 20 (or your hero\'s health, if you play one).'),
        li('Deal 4 cards face up for a room. Play 3 of them, then deal 3 more next to the one that stays.'),
        li('To flee, put all 4 cards of an untouched room face down under the deck.'),
        li('Lay your weapon face up and put each monster it kills on top, slightly offset, so the last kill shows. A new weapon sends the old one and its kills to the discard pile.'),
        li('Used potions and monsters beaten bare-handed go to a discard pile.'),
      ),
    ),
    hints,
    h('p', { class: 'credit' }, CREDIT),
    h('div', { class: 'float-foot' }, h('button', { class: 'btn primary', onclick: back }, 'Back')),
  ));
}
