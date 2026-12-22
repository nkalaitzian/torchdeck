import { getSound, playEffect, setSound, themeTrack, TRACK_NAMES } from '../audio';
import type { MusicChoice, TrackId } from '../storage';
import { h } from './dom';
import { inputLocked, lockInput } from './inputlock';

/** Sound settings: a bottom sheet over the current screen. Changes are heard and saved at once. */
export function openSettings(opener: HTMLElement): void {
  const sound = getSound();
  const under = opener.closest<HTMLElement>('.screen')!;
  const close = () => {
    layer.remove();
    under.removeAttribute('inert');
    opener.focus();
    lockInput();
  };
  const choice = (value: MusicChoice, label: string, detail?: string) => h('label', { class: 'opt' },
    h('input', { type: 'radio', name: 'music', value, checked: sound.music === value, onchange: () => setSound({ music: value }) }),
    h('span', {}, label, detail ? h('small', {}, ` · ${detail}`) : null));
  const volume = (label: string, value: number, set: (v: number) => void, released?: () => void) => {
    const shown = h('span', { 'aria-hidden': 'true' }, String(value)); // the slider already speaks its value
    return h('label', { class: 'vol' }, label,
      h('input', {
        type: 'range', min: 0, max: 100, value, onchange: released,
        oninput: (e: Event) => {
          const v = Number((e.target as HTMLInputElement).value);
          shown.textContent = String(v);
          set(v);
        },
      }), shown);
  };

  // Sliders move on press: without this, the second press of a double tap would change a volume.
  const ignoreEarly = (e: Event) => { if (inputLocked()) e.preventDefault(); };
  const layer = h('div', {
    class: 'menu-layer', onmousedown: ignoreEarly, ontouchstart: ignoreEarly,
    onkeydown: (e: KeyboardEvent) => { if (e.key === 'Escape') close(); },
  },
    h('div', { class: 'menu-backdrop', onclick: close }),
    // tabindex: a tap on the sheet itself keeps focus inside, so Escape still works.
    h('div', { class: 'panel menu-sheet settings', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Settings', tabindex: -1 },
      h('h2', {}, 'Settings'),
      h('fieldset', {},
        h('legend', {}, 'Music'),
        choice('match', 'Match theme', TRACK_NAMES[themeTrack()]),
        ...(Object.keys(TRACK_NAMES) as TrackId[]).map(t => choice(t, TRACK_NAMES[t])),
        choice('off', 'Off')),
      volume('Music volume', sound.musicVolume, musicVolume => setSound({ musicVolume })),
      volume('Effects volume', sound.effectsVolume, effectsVolume => setSound({ effectsVolume }), () => playEffect('slash')),
      h('button', { class: 'btn primary', onclick: close }, 'Done'),
    ),
  );
  under.setAttribute('inert', '');
  under.after(layer);
  layer.querySelector<HTMLInputElement>('input:checked')!.focus();
  lockInput();
}
