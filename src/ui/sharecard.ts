import { dailyNumber } from '../rules/daily';
import { roomsText } from '../rules/endless';
import type { GameState } from '../rules/game';
import { HEROES } from '../rules/heroes';
import { cardName } from '../rules/names';
import { resultOf } from '../rules/score';
import { formatCode } from '../rules/seed';
import { twistText } from '../rules/twists';
import { cardFace } from './cardface';
import { bestText, themeLogo } from './home';

// 5:7, like the cards in the game.
const W = 1000;
const H = 1400;
const LEFT = 90;
const INNER = W - 2 * LEFT;

/** A finished run drawn as a card in the current theme, as a PNG. `rows` are the end screen's stat rows. */
export async function runCard(s: GameState, rows: [string, string][]): Promise<Blob> {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => css.getPropertyValue(`--${name}`).trim();
  const logo = new Image();
  logo.src = themeLogo();
  await logo.decode().catch(() => {}); // no logo is better than no card

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');

  const text = (t: string, x: number, y: number, font: string, color = v('text'), maxWidth = INNER) => {
    ctx.font = `${font} ${v('font')}`;
    ctx.fillStyle = color;
    ctx.fillText(t, x, y, maxWidth);
  };
  const box = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  };

  ctx.fillStyle = v('bg-solid');
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = v('accent');
  ctx.lineWidth = 6;
  box(30, 30, W - 60, H - 60, 44);
  ctx.stroke();

  ctx.textAlign = 'center';
  if (logo.naturalWidth) ctx.drawImage(logo, W / 2 - 155, 75, 310, 200);
  const mode = s.mode === 'daily' && s.dateKey ? `Daily #${dailyNumber(s.dateKey)}` : s.mode === 'endless' ? 'Endless' : 'Free Run';
  const r = resultOf(s);
  text(`${mode} · ${HEROES[s.hero].name}${twistText(s.twists)}`, W / 2, 345, '700 38px', v(s.hero));
  text(r.won ? 'Victory' : 'You fell', W / 2, 455, '700 104px');
  text(s.mode === 'endless' ? roomsText(r.cleared / 3) : bestText(r), W / 2, 525, '700 48px', r.won ? v('good') : undefined);

  const killer = r.won ? null : s.killedBy;
  if (killer) {
    const [value, glyph, name] = cardFace(killer.card).map(e => e.textContent!);
    ctx.fillStyle = v('panel-bg');
    ctx.fillStyle = v('mon-bg'); // a gradient here is not a canvas colour, so it is ignored and panel-bg stays
    box(LEFT + 60, 570, 190, 266, 20);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.stroke();
    const mid = LEFT + 155;
    text(value, LEFT + 92, 622, '700 40px', v('mon'));
    text(glyph, mid, 735, '90px', v('mon'));
    text(name.toUpperCase(), mid, 795, '22px', v('mon'), 170);
    ctx.textAlign = 'left';
    text(`Slain by the ${cardName(killer.card)}`, 390, 695, '700 44px', undefined, W - LEFT - 390);
    text(`took ${killer.damage} with ${s.health + killer.damage} health left`, 390, 750, '34px', undefined, W - LEFT - 390);
  }

  // Stats sit in the middle of the space left above the seed.
  ctx.textAlign = 'left';
  const top = killer ? 850 : 560;
  const row = Math.min(92, (1235 - top) / rows.length); // 5 rows must not run into the killer card
  let y = top + (1235 - top - rows.length * row) / 2;
  for (const [label, value] of rows) {
    text(label, LEFT, y + 34, '700 32px', v('accent'));
    text(value, LEFT, y + 74, '32px');
    y += row;
  }

  ctx.textAlign = 'center';
  // Not the theme font: Georgia's old-style 0 looks like an o in seed codes.
  ctx.font = '700 44px system-ui, sans-serif';
  ctx.fillStyle = v('text');
  ctx.fillText(`Seed ${formatCode(s.code)}`, W / 2, 1290);
  // Where to play: this page's address, as short as it reads.
  ctx.font = '32px system-ui, sans-serif';
  ctx.fillStyle = v('accent');
  ctx.fillText((location.host + import.meta.env.BASE_URL).replace(/\/$/, ''), W / 2, 1342, INNER);

  return new Promise((resolve, reject) =>
    canvas.toBlob(b => b ? resolve(b) : reject(new Error('no image')), 'image/png'));
}
