import { getSound, playEffect, setSound, themeTrack, TRACK_NAMES } from '../audio';
import { localDateKey } from '../rules/daily';
import { exportProgress, importProgress, readProgress, type MusicChoice, type TrackId } from '../storage';
import { announce } from './announce';
import { go, setTheme } from './app';
import { h } from './dom';
import { inputLocked, lockInput } from './inputlock';

const count = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;

function download(): void {
  const url = URL.createObjectURL(new Blob([exportProgress()], { type: 'application/json' }));
  h('a', { href: url, download: `torchdeck-progress-${localDateKey(new Date())}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000); // some browsers read it only after the player agrees
}

/** Asks, then imports a file. Returns what to tell the player and whether anything changed; null if they said no. */
async function importFile(file: File): Promise<{ message: string; changed: boolean } | null> {
  const text = await file.text().catch(() => '');
  const p = readProgress(text, localDateKey(new Date()));
  if (typeof p === 'string') return { message: p, changed: false };
  const skipped = p.skipped > 0 ? ` ${count(p.skipped, 'damaged result')} will be left out.` : '';
  if (!window.confirm(`Add ${p.daily} daily and ${p.free} Free Run results and replace your settings? Better results you already have are kept.${skipped}`)) return null;
  const done = importProgress(p);
  if (!done) return { message: "Nothing was imported: this browser couldn't save it.", changed: false };
  if (p.theme) setTheme(p.theme);
  if (p.sound) setSound(p.sound);
  return { message: `Imported: ${count(done.added, 'new result')}, ${done.better} better than yours.`, changed: true };
}

/** Settings: a bottom sheet over the current screen. Changes are heard and saved at once. From Home it also
 * exports and imports progress; `message` is what the last import did. */
export function openSettings(opener: HTMLElement, message = ''): void {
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

  const status = h('p', { class: 'copy-status' }, message); // spoken through announce()
  const say = (text: string) => { status.textContent = text; announce(text); };
  const picker = h('input', {
    type: 'file', accept: '.json,application/json', hidden: true,
    onchange: async () => {
      const file = picker.files?.[0];
      if (!file) return;
      const result = await importFile(file);
      picker.value = ''; // so the same file can be picked again
      if (!result) return;
      if (!result.changed) return say(result.message);
      // Redraw Home with the new theme and results, and this sheet with the new settings.
      go({ name: 'home' });
      openSettings(document.querySelector<HTMLElement>('.open-settings')!, result.message);
      announce(result.message);
    },
  });
  const progress = under.classList.contains('home') && h('fieldset', { class: 'progress' },
    h('legend', {}, 'Your progress'),
    h('button', { class: 'btn', onclick: () => { download(); say('Progress file created'); } }, 'Export'),
    h('button', { class: 'btn', onclick: () => picker.click() }, 'Import'),
    picker, status);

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
      progress,
      h('button', { class: 'btn primary', onclick: close }, 'Done'),
    ),
  );
  under.setAttribute('inert', '');
  under.after(layer);
  layer.querySelector<HTMLInputElement>('input:checked')!.focus();
  lockInput();
}
