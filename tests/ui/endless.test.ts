// @vitest-environment jsdom
import { newGame, type GameState } from '../../src/rules/game';
import { parseSeedInput } from '../../src/rules/seed';
import { bestEndless, saveRun } from '../../src/storage';
import { getState, go, restartRun, setState } from '../../src/ui/app';

const root = () => document.getElementById('app')!;
const button = (text: string) => [...root().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent!.includes(text))!;
const asked = () => root().querySelector('.ask p')?.textContent;
const yes = () => root().querySelector<HTMLButtonElement>('.ask .yes')!.click();
const endless = (over: Partial<GameState> = {}) =>
  ({ ...newGame({ mode: 'endless', code: '7K3Q92XM', hero: 'knight' }), ...over });
const best = (hero: string, rooms: number) =>
  localStorage.setItem(`torchdeck:best:endless:${hero}`, JSON.stringify({ won: false, health: 0, cleared: rooms * 3 }));
function show(over: Partial<GameState> = {}) {
  setState(endless(over));
  go({ name: 'dungeon' });
}

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; setState(null); });

test('Home: Free Run and Endless share a row, with the best over all heroes', () => {
  go({ name: 'home' });
  const free = button('Free Run');
  expect(free.parentElement!.className).toBe('mode-pair');
  expect(free.textContent).toContain('Any hero, any deck');
  expect(button('Endless').parentElement).toBe(free.parentElement);
  expect(button('Endless').textContent).toContain('How far can you get?');
  best('knight', 12);
  best('mage', 37);
  go({ name: 'home' });
  expect(button('Endless').textContent).toContain('Best: 37 rooms');
  button('Endless').click();
  expect(root().querySelector('h1')!.textContent).toBe('Endless');
});
test('Continue shows the room you are in', () => {
  setState(endless({ rooms: 22, health: 18 }));
  go({ name: 'home' });
  expect(button('Continue run').textContent).toContain('Endless · Knight · Room 23 · 18 HP');
});
test('the Endless pick: no twists or difficulty, bests in rooms, and it starts an Endless run', () => {
  best('mage', 1);
  go({ name: 'pick', mode: 'endless' });
  expect(root().textContent).toContain('How many rooms can you survive?');
  expect(root().querySelector('.twist')).toBeNull();
  expect(root().querySelector('.diff')).toBeNull();
  expect(button('Mage').textContent).toContain('Best: 1 room');
  expect(button('Knight').textContent).toContain('Best: —');
  expect(button('Barbarian').textContent).toContain("26 health, can't flee; Rage: 4 free kills");
  button('Mage').click();
  root().querySelector<HTMLInputElement>('#seed')!.value = 'pizza';
  button('Enter the dungeon').click();
  const s = getState()!;
  expect([s.mode, s.code, s.hero]).toEqual(['endless', parseSeedInput('pizza'), 'mage']);
});
test('an Endless link fills in the pick and keeps its friend line', () => {
  go({ name: 'pick', mode: 'endless', seed: '7K3Q92XM', hero: 'rogue' });
  expect(root().textContent).toContain('A friend sent you this deck');
  expect(root().querySelector<HTMLInputElement>('#seed')!.value).toBe('7K3Q-92XM');
  expect(button('Rogue').getAttribute('aria-pressed')).toBe('true');
});
test.each([
  [22, "Replace your Endless run? You're in room 23. The 22 rooms you cleared still count."],
  [1, "Replace your Endless run? You're in room 2. The 1 room you cleared still counts."],
  [0, "Replace your Endless run? You're in room 1."],
])('replacing a run %i rooms in asks, and keeps the rooms', (rooms, question) => {
  show({ rooms });
  go({ name: 'pick', mode: 'endless' });
  button('Enter the dungeon').click();
  expect(asked()).toBe(question);
  yes();
  expect(bestEndless('knight')?.cleared ?? 0).toBe(rooms * 3);
});
test('restarting keeps the rooms and deals the same Endless run', () => {
  show({ rooms: 22 });
  root().querySelector<HTMLButtonElement>('button[aria-label="Menu"]')!.click();
  button('Restart run').click();
  expect(asked()).toBe('Restart this run from the first room? The 22 rooms you cleared still count.');
  yes();
  expect([getState()!.mode, getState()!.rooms, getState()!.code]).toEqual(['endless', 0, '7K3Q92XM']);
  expect(bestEndless('knight')!.cleared).toBe(66);
});
test('abandoning keeps the rooms', () => {
  show({ rooms: 22 });
  root().querySelector<HTMLButtonElement>('button[aria-label="Menu"]')!.click();
  button('Abandon run').click();
  expect(asked()).toBe('Abandon this run? The 22 rooms you cleared still count.');
  yes();
  expect(getState()).toBeNull();
  expect(bestEndless('knight')!.cleared).toBe(66);
});
test('Play again after a death does not count the dead run twice or lose it', () => {
  setState(endless({ status: 'dead', rooms: 3 }));
  restartRun();
  expect(getState()!.mode).toBe('endless');
});

test('the armor upgrade is called armor in the fight choice', () => {
  show({ upgrades: { health: 0, flee: 0, armor: 1 }, room: [{ id: 'C9', suit: 'C', rank: 9, value: 9, kind: 'monster' }], slots: [0],
    weapon: { card: { id: 'D5', suit: 'D', rank: 5, value: 5, kind: 'weapon' }, lastKill: null, kills: 0 } });
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 1000);
  root().querySelector<HTMLButtonElement>('[data-id=C9]')!.click();
  expect(root().querySelector('.chooser [data-how=bare]')!.textContent).toContain('armor −1');
  expect(root().querySelector('.chooser')!.textContent).not.toContain('shield');
});
test('a tab with no run of its own still asks, and keeps the rooms another tab saved', () => {
  go({ name: 'pick', mode: 'endless' });
  saveRun(endless({ rooms: 12 })); // the other tab
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 1000);
  button('Enter the dungeon').click();
  expect(asked()).toContain("You're in room 13.");
  yes();
  expect(bestEndless('knight')!.cleared).toBe(36);
});
test('Restart in a stale tab keeps the rooms of the newer saved run', () => {
  show({ rooms: 2 });
  saveRun(endless({ rooms: 9 }));
  restartRun();
  expect(bestEndless('knight')!.cleared).toBe(27);
});
