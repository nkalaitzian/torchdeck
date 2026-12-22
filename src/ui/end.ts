import { dailyCode, dailyNumber, localDateKey } from '../rules/daily';
import { roomsText } from '../rules/endless';
import { FEATS } from '../rules/feats';
import type { GameState } from '../rules/game';
import { HEROES } from '../rules/heroes';
import { challengeHash } from '../rules/link';
import { cardName } from '../rules/names';
import { resultOf, type RunResult } from '../rules/score';
import { formatCode } from '../rules/seed';
import { shareLine } from '../rules/share';
import { twistText } from '../rules/twists';
import { bestDaily, bestEndless, bestFree } from '../storage';
import { announce } from './announce';
import { currentScreen, getState, go, restartRun } from './app';
import { cardFace, KIND_CLASS } from './cardface';
import { copyText } from './copy';
import { h } from './dom';
import { heroName } from './accent';
import { resultText, streakText } from './home';
import { runCard } from './sharecard';
import { watchButton } from './watch';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const join = (parts: (string | false)[]) => parts.filter(Boolean).join(' · ');

/** The end screen's stat rows; a part that is zero is dropped and an empty row is left out. */
export function statRows(s: GameState): [string, string][] {
  const t = s.stats;
  const rows: [string, string][] = [
    ['Damage taken', join([
      t.damageTaken > 0 && `${t.damageTaken} total`,
      !!t.biggestHit && `biggest ${t.biggestHit.damage} (${cardName(t.biggestHit.card)})`,
      t.damageTaken > 0 && t.roomsPlayed > 0 && `${(t.damageTaken / t.roomsPlayed).toFixed(1)} per room`,
      t.fled > 0 && `fled ${t.fled}`,
    ])],
    ['Monsters beaten', t.monstersBeaten === 0 ? '' : join([
      String(t.monstersBeaten),
      `${t.strengthBeaten} strength`,
      !!t.biggestBeaten && `biggest ${cardName(t.biggestBeaten)} ${t.biggestBeaten.value}`,
      t.fireballsUsed > 0 && (HEROES[s.hero].charge !== 'Rage' ? plural(t.fireballsUsed, 'fireball') : t.fireballsUsed > 1 ? `Rage ×${t.fireballsUsed}` : 'Rage used'),
    ])],
    ['Weapon', t.weaponKills === 0 ? '' : join([
      plural(t.weaponKills, 'kill'),
      `${t.damageBlocked} blocked`,
      !!t.bestWeapon && `${cardName(t.bestWeapon.card)} ${plural(t.bestWeapon.kills, 'kill')}`,
    ])],
    ['Healing', join([
      t.healed > 0 && `${t.healed} healed`,
      t.potionsWasted > 0 && `${plural(t.potionsWasted, 'potion')} wasted`,
    ])],
    // What the upgrades added, not the hero's own rules.
    ['Upgrades', join([
      s.upgrades.health > 0 && `+${s.upgrades.health} health`,
      s.upgrades.flee > 0 && `+${s.upgrades.flee} flee`,
      s.upgrades.armor > 0 && `${s.upgrades.armor} armor`,
    ])],
  ];
  return rows.filter(([, text]) => text !== '');
}

export function render(root: HTMLElement): void {
  const s = getState();
  if (!s || s.status === 'playing') { go({ name: 'home' }); return; }
  const r = resultOf(s);
  const daily = s.mode === 'daily' && s.dateKey !== null;
  const past = daily && s.dateKey !== localDateKey(new Date());
  const endless = s.mode === 'endless';
  const best = daily ? bestDaily(s.dateKey!) : endless ? bestEndless(s.hero) : bestFree(s.code, s.hero, s.twists);
  const score = (result: RunResult | null) => endless ? roomsText((result?.cleared ?? 0) / 3) : resultText(result);
  // An old saved run may hold a deck the table has since replaced: the saved winning run is not for that one.
  const beatable = daily && s.status === 'dead' && s.dateKey! < localDateKey(new Date()) && s.code === dailyCode(s.dateKey!);
  const streak = s.onTime && streakText();
  const code = formatCode(s.code);
  const screen = currentScreen();
  const names = FEATS.filter(f => screen.name === 'end' && screen.feats?.includes(f.id)).map(f => f.name);
  const news = names.length > 0 && `New feat${names.length > 1 ? 's' : ''}: ${names.join(' · ')}`;
  const rows = statRows(s);
  const killer = s.status === 'dead' ? s.killedBy : null;

  const status = h('p', { class: 'copy-status', role: 'status' });
  const fallback = h('div', { class: 'copy-fallback', hidden: true });

  async function copy(text: string): Promise<void> {
    status.textContent = '';
    if (await copyText(text, fallback)) status.textContent = 'Copied';
  }

  // The image alone goes on the clipboard: with text beside it, some apps paste only the text.
  async function share(): Promise<void> {
    fallback.hidden = true;
    status.textContent = '';
    const image = runCard(s!, rows);
    try {
      // Safari only allows the write straight from the tap, so it gets the unfinished image.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': image })]);
      status.textContent = 'Image copied, ready to paste';
    } catch {
      const png = await image.catch(() => null);
      if (!png) return copy(shareLine(s!));
      fallback.replaceChildren(
        h('p', {}, 'Press and hold or right-click the image to copy it'),
        h('img', { src: URL.createObjectURL(png), alt: shareLine(s!) }));
      fallback.hidden = false;
      fallback.scrollIntoView?.({ block: 'nearest' });
    }
  }

  root.append(h('main', { class: 'screen end' },
    h('header', { class: 'end-head' },
      h('p', { class: 'sub' }, `${daily ? `Daily #${dailyNumber(s.dateKey!)}` : endless ? 'Endless' : 'Free Run'} · `, heroName(s.hero), twistText(s.twists)),
      h('h1', {}, r.won ? 'Victory' : 'You fell'),
      h('p', { class: 'score' }, score(r)),
      h('p', { class: 'best' }, `${past ? 'Your best for this day' : daily ? 'Your best today' : s.twists.length > 0 ? 'Best with this seed, hero and twists' : endless ? 'Best with this hero' : 'Best with this seed and hero'}: `, score(best)),
      streak && h('p', { class: 'best' }, streak),
      news && h('p', { class: 'new-feats' }, h('span', { 'aria-hidden': 'true' }, '🏆 '), news),
    ),
    killer && h('div', { class: 'killer' },
      h('div', { class: `card small ${KIND_CLASS[killer.card.kind]}`, role: 'img', 'aria-label': `Monster, ${cardName(killer.card)}, ${killer.card.value}` },
        ...cardFace(killer.card)),
      h('p', { class: 'cap' },
        h('b', {}, `Slain by the ${cardName(killer.card)}`),
        `took ${killer.damage} with ${s.health + killer.damage} health left`),
    ),
    rows.length > 0 && h('dl', { class: 'panel stats' },
      ...rows.flatMap(([label, text]) => [h('dt', {}, label), h('dd', {}, text)])),
    h('div', { class: 'spacer' }),
    h('div', { class: 'panel seed-row' },
      h('span', {}, 'Seed ', h('b', { class: 'code' }, code)),
      h('button', { class: 'btn', onclick: () => void copy(code) }, 'Copy seed'),
    ),
    r.won && h('p', { class: 'kofi' }, 'Enjoying Torchdeck? ',
      h('a', { href: 'https://ko-fi.com/pastouris', target: '_blank', rel: 'noopener' }, '☕ Buy me a coffee')),
    h('div', { class: 'end-nav' },
      h('button', { class: 'btn', onclick: () => void share() }, 'Share'),
      h('button', { class: 'btn', onclick: () => void copy(new URL(import.meta.env.BASE_URL + challengeHash(s), location.origin).href) }, 'Copy link'),
    ),
    status,
    fallback,
    beatable && watchButton(s.dateKey!),
    h('button', { class: 'btn primary', onclick: restartRun }, 'Play again'),
    h('div', { class: 'end-nav' },
      h('button', { class: 'btn', onclick: () => go(past ? { name: 'past', month: s.dateKey!.slice(0, 7) } : daily ? { name: 'home' } : { name: 'pick', mode: endless ? 'endless' : 'free' }) }, 'New run'),
      h('button', { class: 'btn', onclick: () => go({ name: 'home' }) }, 'Home'),
    ),
  ));
  if (news) announce(news);
}
