import { dailyNumber } from './daily';
import type { GameState } from './game';
import { HEROES } from './heroes';
import { formatCode } from './seed';
import { twistText } from './twists';

/** e.g. "Torchdeck Daily #42 · Mage · 14 HP · 7K3Q-92XM" or "Torchdeck Free · Knight · fell at 31/44 · 4F0D-ZZ8A" */
export function shareLine(s: GameState): string {
  const mode = s.mode === 'daily' && s.dateKey ? `Daily #${dailyNumber(s.dateKey)}` : 'Free';
  const outcome = s.status === 'won' ? `${s.health} HP` : `fell at ${s.cleared}/44`;
  return `Torchdeck ${mode} · ${HEROES[s.hero].name}${twistText(s.twists)} · ${outcome} · ${formatCode(s.code)}`;
}
