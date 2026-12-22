// @vitest-environment jsdom
import { buildDeck } from '../../src/rules/cards';
import { emptyStats, newGame, type GameState } from '../../src/rules/game';
import { localDateKey } from '../../src/rules/daily';
import { shareLine } from '../../src/rules/share';
import { getState, go, setState } from '../../src/ui/app';
import { statRows } from '../../src/ui/end';
import { runCard } from '../../src/ui/sharecard';

// jsdom has no canvas, ClipboardItem or object URLs.
const png = new Blob(['card'], { type: 'image/png' });
vi.mock('../../src/ui/sharecard', () => ({ runCard: vi.fn<() => Promise<Blob>>() }));
vi.stubGlobal('ClipboardItem', class { data: unknown; constructor(data: unknown) { this.data = data; } });
URL.createObjectURL = () => 'blob:card';

const card = (id: string) => buildDeck().find(c => c.id === id)!;

const root = () => document.getElementById('app')!;
const button = (text: string) => [...root().querySelectorAll<HTMLButtonElement>('button')].find(b => b.textContent === text)!;
const tick = () => new Promise(r => setTimeout(r, 0));

function finish(over: Partial<GameState>) {
  setState({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'barbarian' }), ...over });
  go({ name: 'end' });
}
function setClipboard(value: unknown) {
  Object.defineProperty(navigator, 'clipboard', { value, configurable: true });
}

beforeEach(() => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; setState(null); vi.mocked(runCard).mockResolvedValue(png); });

test('a run ending in the dungeon switches to the end screen', () => {
  setState(newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' }));
  setState({ ...getState()!, status: 'dead', health: -1, cleared: 12 });
  expect(root().textContent).toContain('You fell');
  expect(root().textContent).toContain('12 / 44 cards cleared');
  expect(root().textContent).not.toContain('fell at');
});
test('victory shows health score, best and seed', () => {
  finish({ status: 'won', health: 7, cleared: 44 });
  expect(root().textContent).toContain('Victory');
  expect(root().textContent).toContain('7 HP');
  expect(root().textContent).toContain('7K3Q-92XM');
});
test('Play again starts the same code and hero', () => {
  finish({ status: 'dead', health: 0, cleared: 20 });
  button('Play again').click();
  const s = getState()!;
  expect([s.code, s.hero, s.mode, s.status, s.cleared]).toEqual(['7K3Q92XM', 'barbarian', 'free', 'playing', 0]);
  expect(root().querySelector('.dungeon')).toBeTruthy();
});
test('a rejected clipboard write also reveals the text', async () => {
  setClipboard({ writeText: () => Promise.reject(new Error('denied')) });
  finish({ status: 'won', health: 7, cleared: 44 });
  button('Copy seed').click();
  await tick(); await tick();
  expect(root().querySelector('textarea')!.value).toBe('7K3Q-92XM');
});
test('Share copies the card image, handing it over before it is drawn', async () => {
  const items: Record<string, Promise<Blob>>[] = [];
  setClipboard({ write: ([i]: { data: Record<string, Promise<Blob>> }[]) => { items.push(i.data); return Promise.resolve(); } });
  finish({ status: 'won', health: 7, cleared: 44 });
  button('Share').click();
  expect(items).toHaveLength(1); // synchronously, inside the tap
  expect(Object.keys(items[0])).toEqual(['image/png']);
  expect(await items[0]['image/png']).toBe(png);
  await tick();
  expect(root().querySelector('.copy-fallback img')).toBeNull();
  expect(root().textContent).toContain('Image copied');
});
test.each([
  ['no clipboard', undefined],
  ['a rejected write', { write: () => Promise.reject(new Error('denied')) }],
])('with %s, Share shows the image to copy by hand', async (_, clipboard) => {
  setClipboard(clipboard);
  finish({ status: 'won', health: 7, cleared: 44 });
  button('Share').click();
  await tick();
  const img = root().querySelector<HTMLImageElement>('.copy-fallback img')!;
  expect(img.src).toBe('blob:card');
  expect(img.alt).toBe(shareLine(getState()!));
  expect(root().textContent).not.toContain('Image copied');
});
test('if the image cannot be drawn, Share falls back to the share line', async () => {
  vi.mocked(runCard).mockRejectedValueOnce(new Error('no canvas'));
  setClipboard(undefined);
  finish({ status: 'won', health: 7, cleared: 44 });
  button('Share').click();
  await tick();
  const box = root().querySelector('textarea')!;
  expect(box.value).toBe(shareLine(getState()!));
  expect(box.readOnly).toBe(true);
  expect(root().textContent).toContain('Copy this text');
});

test('death shows the killing card with its caption', () => {
  finish({ status: 'dead', health: -4, cleared: 16, killedBy: { card: card('S13'), damage: 13 } });
  const killer = root().querySelector('.killer')!;
  expect(killer.querySelector('.card')!.textContent).toContain('Ogre');
  expect(killer.textContent).toContain('Slain by the Ogre');
  expect(killer.textContent).toContain('took 13 with 9 health left');
});
test('a win shows no killer card', () => {
  finish({ status: 'won', health: 7, cleared: 44 });
  expect(root().querySelector('.card')).toBeNull();
});
test('stat rows read like the mockup', () => {
  const s = { ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'cleric' }), stats: {
    ...emptyStats(), damageTaken: 38, biggestHit: { card: card('S13'), damage: 13 }, roomsPlayed: 5, fled: 1,
    monstersBeaten: 9, strengthBeaten: 61, biggestBeaten: card('S12'),
    weaponKills: 5, damageBlocked: 23, bestWeapon: { card: card('D7'), kills: 3 },
    healed: 18, potionsWasted: 1,
  } };
  expect(statRows(s)).toEqual([
    ['Damage taken', '38 total · biggest 13 (Ogre) · 7.6 per room · fled 1'],
    ['Monsters beaten', '9 · 61 strength · biggest Troll 12'],
    ['Weapon', '5 kills · 23 blocked · Mace 3 kills'],
    ['Healing', '18 healed · 1 potion wasted'],
  ]);
  const mage = { ...s, stats: { ...emptyStats(), monstersBeaten: 1, strengthBeaten: 7, biggestBeaten: card('S7'),
    fireballsUsed: 1, weaponKills: 1, damageBlocked: 3, bestWeapon: { card: card('D3'), kills: 1 }, potionsWasted: 2 } };
  expect(statRows(mage)).toEqual([
    ['Monsters beaten', '1 · 7 strength · biggest Skeleton 7 · 1 fireball'],
    ['Weapon', '1 kill · 3 blocked · Club 1 kill'],
    ['Healing', '2 potions wasted'],
  ]);
  expect(statRows({ ...mage, hero: 'barbarian' })[0]).toEqual(['Monsters beaten', '1 · 7 strength · biggest Skeleton 7 · Rage used']);
});
test('empty stats show no rows', () => {
  expect(statRows({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' }), stats: emptyStats() })).toEqual([]);
  finish({ status: 'won', health: 20, cleared: 44, stats: emptyStats() });
  expect(root().querySelector('.stats')).toBeNull();
});

test('the end screen shows the streak after a daily played on its day, and only then', () => {
  const key = localDateKey(new Date());
  const play = (onTime: boolean) => {
    setState(newGame({ mode: 'daily', code: '7K3Q92XM', hero: 'knight', dateKey: key, onTime }));
    setState({ ...getState()!, status: 'dead', health: 0, cleared: 12 });
    return root().querySelector('.streak')?.textContent;
  };
  expect(play(true)).toBe('🔥 1-day streak');
  expect(play(false)).toBeUndefined();
});

const fell = (rooms: number, over: Partial<GameState> = {}) => {
  setState(newGame({ mode: 'endless', code: '7K3Q92XM', hero: 'knight' }));
  setState({ ...getState()!, status: 'dead', health: 0, rooms, ...over });
};
const stats = () => [...root().querySelectorAll('.stats dt')].map((dt, i) => [dt.textContent, root().querySelectorAll('.stats dd')[i].textContent]);
test('a fallen Endless run shows the rooms, the best with this hero and the upgrades', () => {
  fell(37, { upgrades: { health: 6, flee: 1, armor: 2 } });
  expect(root().querySelector('.sub')!.textContent).toBe('Endless · Knight');
  expect(root().querySelector('.score')!.textContent).toBe('37 rooms');
  expect(root().textContent).toContain('Best with this hero: 37 rooms');
  expect(stats()).toContainEqual(['Upgrades', '+6 health · +1 flee · 2 armor']);
  expect(root().textContent).not.toContain('cards cleared');
  expect(button('Watch a winning run')).toBeUndefined();
});
test('upgrade parts that are zero are dropped', () => {
  fell(1, { upgrades: { health: 0, flee: 0, armor: 1 } });
  expect(root().querySelector('.score')!.textContent).toBe('1 room');
  expect(stats()).toContainEqual(['Upgrades', '1 armor']);
  fell(1);
  expect(stats().map(r => r[0])).not.toContain('Upgrades');
});
test('Rage used more than once is counted', () => {
  const s = newGame({ mode: 'endless', code: '7K3Q92XM', hero: 'barbarian' });
  const beaten = (fireballsUsed: number) => statRows({ ...s, stats: { ...emptyStats(), monstersBeaten: 6, fireballsUsed } })[0][1];
  expect(beaten(5)).toContain('Rage ×5');
  expect(beaten(1)).toContain('Rage used');
});
test('Endless: Play again keeps the seed and hero, New run opens the Endless pick', () => {
  fell(3);
  button('Play again').click();
  const s = getState()!;
  expect([s.mode, s.code, s.hero, s.rooms, s.status]).toEqual(['endless', '7K3Q92XM', 'knight', 0, 'playing']);
  fell(3);
  button('New run').click();
  expect(root().querySelector('h1')!.textContent).toBe('Endless');
});
