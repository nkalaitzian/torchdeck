// @vitest-environment jsdom
import { HEROES } from '../../src/rules/heroes';
import { render } from '../../src/ui/howto';

const { mage, barbarian, paladin, rogue, warlock } = HEROES;
const word = (n: number) => ['zero', 'one', 'two', 'three'][n];

test('hero tiles state the numbers the rules use', () => {
  expect(mage.blurb).toBe(`Fireball ×${mage.fireballs}: destroy a monster ≤ ${mage.fireballMax}`);
  expect(barbarian.blurb).toBe(`${barbarian.startHealth} health, can't flee; Rage: ${barbarian.fireballs} free kill`);
  expect(barbarian.fireballMax).toBe(Infinity); // any monster, however grown
  expect(paladin.blurb).toBe(`First fight each room −${paladin.firstFightReduction}`);
  expect(warlock.blurb).toBe(`${warlock.startHealth} health; first kill each room heals ${warlock.firstKillHeal}`);
});

test('How to play states the numbers the rules use', () => {
  const root = document.createElement('div');
  render(root);
  for (const line of [
    `Mage: ${word(mage.fireballs)} Fireballs per run, each destroys a monster of ${mage.fireballMax} or lower.`,
    `Barbarian: starts with ${barbarian.startHealth} health and can never flee. Once per run, Rage beats any monster without damage.`,
    'W, B, M: fight with the weapon, bare hands, or Fireball or Rage, when asked.',
    `Paladin: the first monster fought in each room deals ${paladin.firstFightReduction} less damage.`,
    `${word(rogue.maxFleeStreak)} rooms in a row (not ${word(rogue.maxFleeStreak + 1)})`,
    `Warlock: starts with ${warlock.startHealth} health; the first monster beaten in each room heals ${warlock.firstKillHeal}, up to ${warlock.startHealth}.`,
  ]) expect(root.textContent).toContain(line);
});
