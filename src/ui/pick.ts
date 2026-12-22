import { playEffect } from '../audio';
import { dailyCode, dailyHero, dailyNumber, dateLabel, localDateKey } from '../rules/daily';
import { keptText, roomsText } from '../rules/endless';
import { newGame } from '../rules/game';
import { HEROES, HERO_ORDER, type HeroId } from '../rules/heroes';
import { formatCode, parseSeedInput, randomCode } from '../rules/seed';
import { TWISTS, TWIST_ORDER } from '../rules/twists';
import { bestDaily, bestEndless, bestHero, keepEndlessScore, loadRun, type Slot } from '../storage';
import { currentScreen, go, savedRun, setState } from './app';
import { good, heroClass } from './accent';
import { h } from './dom';
import { resultText } from './home';
import { ask } from './sheet';
import { watchButton } from './watch';

export function render(root: HTMLElement): void {
  const screen = currentScreen();
  const daily = screen.name === 'pick' && screen.mode === 'daily';
  const endless = screen.name === 'pick' && screen.mode === 'endless';
  const sent = screen.name === 'pick' && screen.seed ? screen : null; // from a challenge link
  const past = screen.name === 'pick' ? screen.dateKey : undefined;
  const key = past ?? localDateKey(new Date());
  let chosen: HeroId = daily ? dailyHero(key) : sent?.hero ?? 'knight';

  const bests = HERO_ORDER.map(() => h('span', { class: 'hero-best' }));
  const tiles = HERO_ORDER.map((id, at) => {
    const hero = HEROES[id];
    return h('button', {
      class: 'panel hero-tile',
      'aria-pressed': String(id === chosen),
      disabled: daily && id !== chosen,
      onclick: () => {
        chosen = id;
        tiles.forEach((t, i) => t.setAttribute('aria-pressed', String(HERO_ORDER[i] === id)));
        if (!endless) {
          const current = twists[TWIST_ORDER.indexOf('current')];
          if (!hero.canFlee) current.setAttribute('aria-pressed', 'false');
          current.disabled = !hero.canFlee;
        }
        showBests();
      },
    }, h('b', { class: heroClass(id) }, hero.name),
      // The Barbarian is the one hero whose numbers differ in Endless.
      h('span', {}, endless && id === 'barbarian' ? `${hero.startHealth} health, can't flee; Rage: ${hero.endlessFireballs} free kills` : hero.blurb),
      h('span', { class: 'tile-foot' },
        // Difficulty was measured on normal runs.
        !endless && h('span', { class: `diff diff-${hero.difficulty.toLowerCase()}` }, hero.difficulty),
        !daily && bests[at]));
  });

  const twists = endless ? [] : TWIST_ORDER.map(id => {
    const btn = h('button', {
      class: 'panel twist', 'aria-pressed': String(sent?.twists?.includes(id) ?? false), disabled: id === 'current' && !HEROES[chosen].canFlee,
      onclick: () => {
        btn.setAttribute('aria-pressed', String(btn.getAttribute('aria-pressed') !== 'true'));
        showBests();
      },
    }, h('b', {}, TWISTS[id].name), h('span', {}, TWISTS[id].blurb));
    return btn;
  });

  const chosenTwists = () => TWIST_ORDER.filter((_, i) => twists[i]?.getAttribute('aria-pressed') === 'true');

  /** Each hero's best with the twists now switched on. The Barbarian never plays The current. */
  function showBests(): void {
    HERO_ORDER.forEach((id, i) => {
      if (endless) {
        const rooms = bestEndless(id);
        bests[i].replaceChildren('Best: ', rooms ? roomsText(rooms.cleared / 3) : '—');
        return;
      }
      const r = bestHero(id, chosenTwists().filter(t => t !== 'current' || HEROES[id].canFlee));
      bests[i].replaceChildren('Best: ', !r ? '—' : r.won ? good(`${r.health} HP`) : `${r.cleared}/44`);
    });
  }
  showBests();

  const seed = daily ? null : h('input', {
    id: 'seed', type: 'text', inputmode: 'text', autocapitalize: 'characters', autocomplete: 'off',
    autocorrect: 'off', value: sent?.seed && formatCode(sent.seed), spellcheck: 'false', maxlength: 64, placeholder: 'Seed (optional) · e.g. 7K3Q-92XM',
  });

  const enter = (e: Event) => {
    const slot: Slot = endless ? 'endless' : 'run';
    const old = loadRun(slot) ?? savedRun(slot); // the saved one first: another tab may have started it
    if (old?.status !== 'playing') return begin();
    ask(e.currentTarget as HTMLElement, old.mode === 'endless' ? `Replace your Endless run? You're in room ${old.rooms + 1}.${keptText(old.rooms)}`
      : "Replace your saved run? It won't count toward your bests.", 'Replace it', begin);
  };
  const begin = () => {
    const s = daily
      ? newGame({ mode: 'daily', code: dailyCode(key), hero: chosen, dateKey: key, onTime: key === localDateKey(new Date()) })
      : newGame({ mode: endless ? 'endless' : 'free', code: parseSeedInput(seed!.value) ?? randomCode(), hero: chosen,
        twists: chosenTwists() });
    if (endless) keepEndlessScore(savedRun('endless'));
    setState(s);
    playEffect('deal');
    go({ name: 'dungeon' });
  };

  root.append(h('main', { class: 'screen pick' },
    h('header', { class: 'pick-head' },
      h('h1', {}, daily ? `Daily #${dailyNumber(key)}` : endless ? 'Endless' : 'Free Run'),
      h('p', { class: 'sub' }, past ? `${dateLabel(past)} · everyone plays the ${HEROES[chosen].name}`
        : daily ? `Everyone plays this deck as the ${HEROES[chosen].name} today` : sent ? 'A friend sent you this deck. Play it as it is, or change it.' : endless ? 'How many rooms can you survive?' : 'Pick your hero, and a twist if you like'),
      !!past && h('p', { class: 'sub' }, 'Seed ', h('b', { class: 'code' }, formatCode(dailyCode(past))), ' · Your best: ', resultText(bestDaily(past))),
    ),
    h('div', { class: 'hero-grid' }, ...tiles),
    twists.length > 0 && !daily && h('div', { class: 'hero-grid', role: 'group', 'aria-label': 'Twists (optional)' }, ...twists),
    h('div', { class: 'spacer' }),
    seed && h('label', { for: 'seed', class: 'sr-only' }, 'Seed (optional)'),
    seed,
    !!past && past < localDateKey(new Date()) && bestDaily(past)?.won === false && watchButton(past),
    h('button', { class: 'btn primary', onclick: enter }, 'Enter the dungeon'),
    h('button', { class: 'btn back', onclick: () => go(past ? { name: 'past', month: past.slice(0, 7) } : { name: 'home' }) }, 'Back'),
  ));
}
