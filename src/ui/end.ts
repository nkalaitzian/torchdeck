import { dailyNumber } from '../rules/daily';
import { newGame, type GameState } from '../rules/game';
import { cardName } from '../rules/names';
import { resultOf } from '../rules/score';
import { formatCode } from '../rules/seed';
import { shareLine } from '../rules/share';
import { bestDaily, bestFree } from '../storage';
import { getState, go, setState } from './app';
import { cardFace, KIND_CLASS } from './cardface';
import { h } from './dom';
import { heroName } from './accent';
import { resultText } from './home';
import { runCard } from './sharecard';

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
      t.fireballsUsed > 0 && plural(t.fireballsUsed, 'fireball'),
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
  ];
  return rows.filter(([, text]) => text !== '');
}

export function render(root: HTMLElement): void {
  const s = getState();
  if (!s || s.status === 'playing') { go({ name: 'home' }); return; }
  const r = resultOf(s);
  const daily = s.mode === 'daily' && s.dateKey !== null;
  const best = daily ? bestDaily(s.dateKey!) : bestFree(s.code, s.hero);
  const code = formatCode(s.code);
  const rows = statRows(s);
  const killer = s.status === 'dead' ? s.killedBy : null;

  const status = h('p', { class: 'copy-status', role: 'status' });
  const fallback = h('div', { class: 'copy-fallback', hidden: true });

  // Clipboard needs https and a recent browser; otherwise show the text to copy by hand.
  async function copy(text: string): Promise<void> {
    fallback.hidden = true;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('no clipboard');
      await navigator.clipboard.writeText(text);
      status.textContent = 'Copied';
    } catch {
      status.textContent = '';
      const box = h('textarea', { readonly: true, rows: 2, 'aria-label': 'Text to copy' });
      box.value = text;
      fallback.replaceChildren(h('p', {}, 'Copy this text'), box);
      fallback.hidden = false;
      box.focus();
      box.select();
    }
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

  const playAgain = () => {
    setState(newGame({ mode: s.mode, code: s.code, hero: s.hero, dateKey: s.dateKey ?? undefined }));
    go({ name: 'dungeon' });
  };

  root.append(h('main', { class: 'screen end' },
    h('header', { class: 'end-head' },
      h('p', { class: 'sub' }, `${daily ? `Daily #${dailyNumber(s.dateKey!)}` : 'Free Run'} · `, heroName(s.hero)),
      h('h1', {}, r.won ? 'Victory' : 'You fell'),
      h('p', { class: 'score' }, resultText(r)),
      h('p', { class: 'best' }, `${daily ? 'Your best today' : 'Best with this seed and hero'}: `, resultText(best)),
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
    h('button', { class: 'btn', onclick: () => void share() }, 'Share'),
    status,
    fallback,
    h('button', { class: 'btn primary', onclick: playAgain }, 'Play again'),
    h('div', { class: 'end-nav' },
      h('button', { class: 'btn', onclick: () => go(daily ? { name: 'home' } : { name: 'pick', mode: 'free' }) }, 'New run'),
      h('button', { class: 'btn', onclick: () => go({ name: 'home' }) }, 'Home'),
    ),
  ));
}
