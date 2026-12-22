// @vitest-environment jsdom
import type { Card } from '../../src/rules/cards';
import { newGame, resolve, type GameState, type How } from '../../src/rules/game';
import type { HeroId } from '../../src/rules/heroes';
import { playEffect } from '../../src/audio';
import { go, restartRun, setState } from '../../src/ui/app';
import { effectsFor } from '../../src/ui/dungeon';

vi.mock('../../src/audio', () => ({ playEffect: vi.fn<() => void>(), refreshMusic: vi.fn<() => void>(), startAudio: vi.fn<() => void>() }));

const monster = (value: number): Card => ({ id: `S${value}`, suit: 'S', value, kind: 'monster' }) as unknown as Card;
const potion = (value: number): Card => ({ id: `H${value}`, suit: 'H', value, kind: 'potion' }) as unknown as Card;
const weapon = (value: number): Card => ({ id: `D${value}`, suit: 'D', value, kind: 'weapon' }) as unknown as Card;
const sword = (value: number) => ({ card: weapon(value), lastKill: null, kills: 0 });

function state(card: Card, hero: HeroId = 'knight', over: Partial<GameState> = {}): GameState {
  return { ...newGame({ mode: 'free', code: '7K3Q92XM', hero }), room: [card, monster(2), monster(3), monster(4)], slots: [0, 1, 2, 3], ...over };
}
function heard(s: GameState, how: How) { return effectsFor(s, resolve(s, 0, how), s.room[0], how); }

test('each kind of move has its effect', () => {
  expect(heard(state(weapon(5)), 'use')).toEqual(['equip']);
  expect(heard(state(potion(5), 'knight', { health: 10 }), 'use')).toEqual(['heal']);
  expect(heard(state(potion(5)), 'use')).toEqual(['waste']);
  expect(heard(state(monster(5), 'mage'), 'fireball')).toEqual(['fireball']);
  expect(heard(state(monster(14), 'barbarian'), 'fireball')).toEqual(['slash']);
  expect(heard(state(monster(5), 'knight', { weapon: sword(6) }), 'weapon')).toEqual(['clean']);
  expect(heard(state(monster(8), 'knight', { weapon: sword(6) }), 'weapon')).toEqual(['slash']);
  expect(heard(state(monster(5)), 'bare')).toEqual(['hurt']);
});
test("a Warlock's hit is heard, then the heal; the Paladin's shield makes a clean kill", () => {
  const warlock = state(monster(7), 'warlock', { health: 10, weapon: sword(6) });
  expect(resolve(warlock, 0, 'weapon').health).toBe(10);
  expect(heard(warlock, 'weapon')).toEqual(['slash', 'heal']);
  expect(heard({ ...warlock, resolvedInRoom: 2 }, 'weapon')).toEqual(['slash', 'heal', 'deal']);
  expect(heard({ ...warlock, foughtInRoom: true }, 'weapon')).toEqual(['slash']); // only the first kill in a room heals
  expect(heard(state(monster(5), 'warlock', { weapon: sword(6) }), 'weapon')).toEqual(['clean']); // already at full health
  expect(heard(state(monster(7), 'paladin', { weapon: sword(6) }), 'weapon')).toEqual(['clean']);
});
test('a finished room adds the deal, a won run the win; death stands alone', () => {
  expect(heard(state(monster(5), 'knight', { resolvedInRoom: 2 }), 'bare')).toEqual(['hurt', 'deal']);
  expect(heard(state(monster(5), 'knight', { health: 5, resolvedInRoom: 2 }), 'bare')).toEqual(['death']);
  const last = { room: [potion(5)], slots: [0], deck: [], finalRoom: true, resolvedInRoom: 3, health: 9 };
  expect(heard(state(potion(5), 'knight', last), 'use')).toEqual(['heal', 'win']);
});

describe('on screen', () => {
  const played = vi.mocked(playEffect);
  const root = () => document.getElementById('app')!;
  const card = (i: number) => root().querySelectorAll<HTMLButtonElement>('.room .card')[i];
  const button = (text: string) => [...root().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent!.includes(text))!;
  beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; setState(null); });
  function show(s: GameState) { setState(s); go({ name: 'dungeon' }); played.mockClear(); }

  test('opening the fight choices taps; closing them is silent; the hit is heard once', () => {
    show(state(monster(8), 'knight', { weapon: sword(6) }));
    card(0).click();
    expect(played.mock.calls).toEqual([['tap']]);
    card(0).click();
    expect(played).toHaveBeenCalledTimes(1);
    card(0).click();
    played.mockClear();
    button('Weapon (take').click();
    expect(played.mock.calls).toEqual([['slash']]);
  });
  test("a Warlock's hit and heal are both told, even when they cancel out", () => {
    const told = () => document.getElementById('announce')!.textContent;
    const fight = (over: Partial<GameState>) => {
      show(state(monster(7), 'warlock', { health: 10, weapon: sword(6), ...over }));
      card(0).click();
      button('Weapon (take').click();
    };
    fight({});
    expect(told()).toContain('Took 1 damage, then healed 1. 10 of 16 health.');
    expect(root().querySelector('.hp')!.classList.contains('hurt')).toBe(true);
    fight({ weapon: sword(4) });
    expect(told()).toContain('Took 3 damage, then healed 1. 8 of 16 health.');
    fight({ weapon: sword(9) });
    expect(told()).toMatch(/^Beat the .+ with no damage, then healed 1\. 11 of 16 health\./);
  });
  test('undo, flee and a blocked flee', () => {
    show(state(weapon(5)));
    card(0).click();
    button('Undo').click();
    button('Flee').click();
    button('Flee').click();
    expect(played.mock.calls).toEqual([['equip'], ['undo'], ['flee'], ['blocked']]);
  });
  test('starting and restarting a run deal the cards; continuing one does not', () => {
    go({ name: 'pick', mode: 'free' });
    played.mockClear();
    button('Enter the dungeon').click();
    expect(played.mock.calls).toEqual([['deal']]);
    restartRun();
    expect(played.mock.calls).toEqual([['deal'], ['deal']]);
    go({ name: 'home' });
    button('Continue run').click();
    expect(played).toHaveBeenCalledTimes(2);
  });
});
