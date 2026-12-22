// The only file that touches Web Audio. Every sound is generated here: there are no audio files.
// It lives outside the screens, so redraws never interrupt the music.
import { loadSound, saveSound, type Sound, type ThemeId, type TrackId } from './storage';

export type EffectId = 'tap' | 'equip' | 'heal' | 'waste' | 'slash' | 'clean' | 'hurt' | 'fireball'
  | 'deal' | 'flee' | 'blocked' | 'undo' | 'win' | 'death';

export const TRACK_NAMES: Record<TrackId, string> = { torch: 'Torchlight', lute: 'Old lute', deep: 'The deep' };
const THEME_TRACKS: Record<ThemeId, TrackId> = { torchlit: 'torch', parchment: 'lute', flat: 'deep' };

/** Where a sound goes: straight out, and optionally into an echo. */
interface Route { out: AudioNode; send?: AudioNode }
interface Tone extends Route { freq: number; to?: number; attack?: number; decay: number; vol: number; type?: OscillatorType; lowpass?: number }
interface Noise extends Route { freq: number; to?: number; attack?: number; decay: number; vol: number; type?: BiquadFilterType; q?: number }
interface Track { /** Seconds. */ bar: number; play: (n: number, t: number, to: Required<Route>) => void }

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const vary = () => 1 + (Math.random() - 0.5) * 0.08;

const LUTE_CHORDS = [[50, 57, 62, 65], [48, 55, 60, 64], [53, 57, 60, 65], [45, 52, 57, 60], [50, 57, 62, 65], [55, 59, 62, 67], [48, 55, 60, 64], [50, 57, 62, 69]];
/** [beat, note] pairs for each of the tune's eight bars. */
const LUTE_TUNE = [
  [[0, 69], [3, 72], [4, 74]], [[0, 72], [4, 67]], [[0, 69], [2, 72], [4, 69]], [[0, 64], [3, 67], [4, 69]],
  [[0, 74], [3, 72], [4, 69]], [[0, 71], [2, 74], [4, 71]], [[0, 72], [3, 69], [4, 67]], [[0, 69]],
];

export function createEngine(ctx: BaseAudioContext) {
  const rate = ctx.sampleRate;
  const gain = (value: number, to: AudioNode) => {
    const g = ctx.createGain();
    g.gain.value = value;
    g.connect(to);
    return g;
  };
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -14;
  master.ratio.value = 5;
  master.connect(gain(0.8, ctx.destination));
  const dip = gain(1, master);
  const music = gain(0, dip);
  const sfx = gain(0, master);

  const hiss = ctx.createBuffer(1, rate * 2, rate);
  const hissData = hiss.getChannelData(0);
  for (let i = 0; i < hissData.length; i++) hissData[i] = Math.random() * 2 - 1;

  // The echo of a stone hall: noise that dies away.
  const hallLength = Math.floor(rate * 2.4);
  const hall = ctx.createBuffer(2, hallLength, rate);
  for (let c = 0; c < 2; c++) {
    const d = hall.getChannelData(c);
    let low = 0;
    for (let i = 0; i < hallLength; i++) {
      low += 0.35 * (Math.random() * 2 - 1 - low);
      d[i] = low * (1 - i / hallLength) ** 3;
    }
  }
  const echo = (out: AudioNode, wet: number) => {
    const c = ctx.createConvolver();
    c.buffer = hall;
    c.connect(gain(wet, out));
    return c;
  };
  const S = { out: sfx, send: echo(sfx, 0.35) };
  const DRY = { out: sfx };

  function envelope(t: number, attack: number, decay: number, vol: number, { out, send }: Route): GainNode {
    const g = gain(0, out);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    if (send) g.connect(send);
    return g;
  }
  function tone(t: number, o: Tone): void {
    const attack = o.attack ?? 0.005;
    const g = envelope(t, attack, o.decay, o.vol, o);
    const s = ctx.createOscillator();
    s.type = o.type ?? 'sine';
    s.frequency.setValueAtTime(o.freq, t);
    if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + o.decay);
    if (o.lowpass) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lowpass;
      s.connect(f).connect(g);
    } else s.connect(g);
    s.start(t);
    s.stop(t + attack + o.decay + 0.05);
  }
  function noise(t: number, o: Noise): void {
    const attack = o.attack ?? 0.003;
    const end = t + attack + o.decay;
    const s = ctx.createBufferSource();
    s.buffer = hiss;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.type ?? 'bandpass';
    f.Q.value = o.q ?? 1;
    f.frequency.setValueAtTime(o.freq, t);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, end);
    s.connect(f).connect(envelope(t, attack, o.decay, o.vol, o));
    s.start(t, Math.random() * 1.5);
    s.stop(end + 0.05);
  }

  // Plucked strings (Karplus-Strong): a burst of noise fed back through its own average. Kept per note.
  const strings = new Map<number, AudioBuffer>();
  function string(midi: number): AudioBuffer {
    const known = strings.get(midi);
    if (known) return known;
    const length = Math.floor(rate * 2.2);
    const period = Math.round(rate / hz(midi));
    const b = ctx.createBuffer(1, length, rate);
    const d = b.getChannelData(0);
    let low = 0;
    for (let i = 0; i < period; i++) {
      low += 0.45 * (Math.random() * 2 - 1 - low);
      d[i] = low;
    }
    for (let i = period; i < length; i++) d[i] = 0.4985 * (d[i - period] + d[Math.max(0, i - period - 1)]);
    let peak = 0;
    for (const x of d) peak = Math.max(peak, Math.abs(x));
    for (let i = 0; i < length; i++) d[i] = (d[i] / peak) * Math.min(1, (length - i) / 2000);
    strings.set(midi, b);
    return b;
  }
  function pluck(t: number, midi: number, vol: number, { out, send }: Route): void {
    const s = ctx.createBufferSource();
    s.buffer = string(midi);
    const g = gain(vol, out);
    if (send) g.connect(send);
    s.connect(g);
    s.start(t);
  }
  function pad(t: number, notes: number[], length: number, vol: number, lowpass: number, { out, send }: Required<Route>): void {
    for (const midi of notes) for (const detune of [-6, 6]) {
      const g = gain(0, out);
      g.connect(send);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol, t + length * 0.4);
      g.gain.linearRampToValueAtTime(0, t + length * 1.3);
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = hz(midi);
      o.detune.value = detune;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpass;
      o.connect(f).connect(g);
      o.start(t);
      o.stop(t + length * 1.3 + 0.05);
    }
  }

  function flick(t: number, vol: number): void {
    noise(t, { ...DRY, freq: 2600 * vary(), to: 900, q: 0.8, attack: 0.008, decay: 0.07, vol });
    tone(t + 0.05, { ...DRY, freq: 210, to: 120, decay: 0.05, vol: vol * 0.5, type: 'triangle' });
  }
  function clang(t: number, freq: number, vol: number): void {
    [1, 2.76, 5.4, 8.9].forEach((ratio, i) =>
      tone(t, { ...S, freq: freq * ratio * vary(), decay: 0.5 / (i + 1), vol: vol / (i + 1.3), type: i ? 'sine' : 'triangle' }));
  }
  function thud(t: number, vol: number): void {
    tone(t, { ...S, freq: 190, to: 55, decay: 0.2, vol, type: 'triangle' });
    noise(t, { ...S, freq: 650, to: 200, decay: 0.12, vol: vol * 0.9 });
  }

  const effects: Record<EffectId, (t: number) => void> = {
    tap: t => flick(t, 0.8),
    equip: t => {
      noise(t, { ...S, freq: 3000, to: 7000, q: 3, attack: 0.12, decay: 0.12, vol: 0.22 });
      clang(t + 0.17, 620, 0.24);
    },
    heal: t => {
      [0, 1, 2].forEach(i => tone(t + i * 0.09, { ...S, freq: 330 + i * 120, to: 560 + i * 150, decay: 0.09, vol: 0.24 }));
      [74, 78, 81].forEach((m, i) => tone(t + 0.32 + i * 0.07, { ...S, freq: hz(m), decay: 0.6, vol: 0.14 }));
    },
    waste: t => {
      tone(t, { ...S, freq: 330, to: 560, decay: 0.09, vol: 0.2 });
      tone(t + 0.14, { ...S, freq: 300, to: 150, decay: 0.28, vol: 0.26, type: 'triangle' });
    },
    slash: t => {
      noise(t, { ...S, freq: 1200, to: 5500, q: 1.5, attack: 0.05, decay: 0.08, vol: 0.5 });
      thud(t + 0.1, 0.45);
      clang(t + 0.1, 840, 0.1);
    },
    clean: t => {
      noise(t, { ...S, freq: 1500, to: 7000, q: 1.5, attack: 0.05, decay: 0.08, vol: 0.45 });
      clang(t + 0.09, 1050, 0.26);
      tone(t + 0.2, { ...S, freq: hz(86), decay: 0.5, vol: 0.1 });
    },
    hurt: t => {
      thud(t, 1);
      tone(t + 0.03, { ...S, freq: 260, to: 95, decay: 0.3, vol: 0.4, type: 'sawtooth', lowpass: 1100 });
    },
    fireball: t => {
      noise(t, { ...S, freq: 300, to: 2200, attack: 0.28, decay: 0.12, vol: 0.5 });
      noise(t + 0.33, { ...S, type: 'lowpass', freq: 3200, to: 180, decay: 0.8, vol: 0.8 });
      tone(t + 0.33, { ...S, freq: 160, to: 45, decay: 0.5, vol: 0.55, type: 'triangle' });
    },
    deal: t => [0, 0.09, 0.18, 0.27].forEach(d => flick(t + d, 0.6)),
    flee: t => {
      [0, 1, 2, 3].forEach(i => noise(t + i * 0.11, { ...S, freq: 480 - i * 40, decay: 0.06, vol: 1 - i * 0.16 }));
      noise(t + 0.1, { ...S, freq: 900, to: 250, attack: 0.15, decay: 0.35, vol: 0.5 });
      [0.55, 0.63, 0.71, 0.79].forEach(d => flick(t + d, 0.55));
    },
    blocked: t => [0, 0.12].forEach(d => tone(t + d, { ...S, freq: 150, to: 110, decay: 0.09, vol: 0.4, type: 'triangle' })),
    undo: t => {
      noise(t, { ...S, freq: 700, to: 3200, attack: 0.16, decay: 0.05, vol: 0.6 });
      tone(t + 0.05, { ...S, freq: 260, to: 520, decay: 0.18, vol: 0.22 });
    },
    win: t => {
      [62, 66, 69, 74].forEach((m, i) => {
        pluck(t + i * 0.16, m, 0.4, S);
        tone(t + i * 0.16, { ...S, freq: hz(m), decay: 0.5, vol: 0.12, type: 'triangle' });
      });
      [62, 66, 69, 74, 78].forEach(m => tone(t + 0.75, { ...S, freq: hz(m), attack: 0.04, decay: 1.9, vol: 0.1, type: 'triangle' }));
    },
    death: t => {
      thud(t, 0.7);
      [[0.15, 62], [0.5, 60], [0.85, 57], [1.25, 50]].forEach(([d, m]) =>
        tone(t + d, { ...S, freq: hz(m), attack: 0.03, decay: 0.9, vol: 0.2, type: 'triangle' }));
      tone(t + 1.25, { ...S, freq: hz(56), attack: 0.05, decay: 1.8, vol: 0.1, type: 'triangle' });
    },
  };

  const tracks: Record<TrackId, Track> = {
    torch: {
      bar: 8,
      play: (n, t, to) => {
        pad(t, [[50, 57, 60], [46, 53, 62], [48, 55, 63], [45, 52, 60]][n % 4], 8, 0.075, 800, to);
        for (let i = 0; i < 26; i++) { // the fire crackling
          noise(t + Math.random() * 8, { out: to.out, freq: 1500 + Math.random() * 4000, q: 2, decay: 0.012 + Math.random() * 0.03, vol: 0.03 + Math.random() * 0.12 });
        }
        if (n === 0) return;
        for (let bells = 1 + Math.floor(Math.random() * 3); bells > 0; bells--) {
          const at = t + 0.5 + Math.random() * 6.5;
          const freq = hz([69, 72, 74, 77, 81][Math.floor(Math.random() * 5)]);
          tone(at, { ...to, freq, decay: 2.4, vol: 0.12 });
          tone(at, { ...to, freq: freq * 2.76, decay: 0.7, vol: 0.015 });
        }
      },
    },
    lute: {
      bar: 3,
      play: (n, t, to) => {
        const verse = Math.floor(n / 8);
        [0, 1, 2, 3, 2, 1].forEach((k, i) => pluck(t + i * 0.5 + Math.random() * 0.012, LUTE_CHORDS[n % 8][k], i ? 0.17 : 0.28, to));
        if (n > 3 && verse % 3 !== 2) LUTE_TUNE[n % 8].forEach(([beat, m]) => pluck(t + beat * 0.5, m, 0.27, to));
        if (verse % 2) [0, 3].forEach(beat => tone(t + beat * 0.5, { out: to.out, freq: 150, to: 75, decay: 0.16, vol: beat ? 0.12 : 0.22, type: 'triangle' }));
      },
    },
    deep: {
      bar: 2.6,
      play: (n, t, to) => {
        const beat = 2.6 / 8;
        const root = [38, 38, 39, 36][Math.floor(n / 4) % 4];
        [0, 3, 4, 6].forEach(i => tone(t + i * beat, { out: to.out, freq: hz(root + 12), decay: 0.24, vol: 0.2, type: 'sawtooth', lowpass: 650 }));
        [0, 4].forEach(i => {
          tone(t + i * beat, { ...to, freq: 140, to: 50, decay: 0.25, vol: 0.4, type: 'triangle' });
          noise(t + i * beat, { ...to, freq: 300, decay: 0.07, vol: 0.16 });
        });
        if (n % 4 === 3) [5, 6, 7].forEach(i => noise(t + i * beat, { ...to, freq: 900, decay: 0.05, vol: 0.12 }));
        if (n % 4 === 0) pad(t, [root + 24, root + 31], 10.4, 0.02, 900, to);
        if (n > 3 && n % 2) {
          [[0, 74], [3, 75], [4, 72], [6, 70]].slice(0, 2 + n % 3).forEach(([i, m]) =>
            tone(t + i * beat, { ...to, freq: hz(m + root - 38), decay: 0.7, vol: 0.06, type: 'triangle' }));
        }
      },
    },
  };

  let live: { track: TrackId; out: GainNode; timer: number } | null = null;
  return {
    tracks,
    setVolumes(s: Sound): void {
      music.gain.setTargetAtTime(s.musicVolume / 100, ctx.currentTime, 0.03);
      sfx.gain.setTargetAtTime(s.effectsVolume / 100, ctx.currentTime, 0.03);
    },
    effect(id: EffectId, t: number): void {
      effects[id](t);
      if (id !== 'win' && id !== 'death') return;
      dip.gain.setTargetAtTime(0.25, t, 0.1);
      dip.gain.setTargetAtTime(1, t + 2.8, 0.6);
    },
    /** A fresh output for a track, with its own echo. */
    trackRoute(): { out: GainNode; send: AudioNode } {
      const out = gain(1, music);
      return { out, send: echo(out, 0.5) };
    },
    /** Fades to another track, or to silence; the same track plays on. */
    play(track: TrackId | null): void {
      if ((live?.track ?? null) === track) return;
      if (live) {
        const { out, timer } = live;
        clearInterval(timer);
        out.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
        setTimeout(() => out.disconnect(), 1000);
        live = null;
      }
      if (!track) return;
      const { bar, play } = tracks[track];
      const to = this.trackRoute();
      let n = 0;
      let next = ctx.currentTime + 0.1;
      // Bars are booked a little ahead, so a busy page never makes the music stumble.
      const book = () => {
        next = Math.max(next, ctx.currentTime);
        for (; next < ctx.currentTime + 2.5; next += bar) play(n++, next, to);
      };
      book();
      live = { track, out: to.out, timer: window.setInterval(book, 300) };
    },
  };
}

const EFFECT_GAP = 0.35; // seconds between a move's own effect and what it leads to
const LATE_MS = 500;
let sound: Sound = loadSound();
let ctx: AudioContext | null = null;
let engine: ReturnType<typeof createEngine> | null = null;
let failed = false;

/** The track that goes with the theme on screen. */
export const themeTrack = (): TrackId => THEME_TRACKS[document.documentElement.dataset.theme as ThemeId] ?? 'torch';

export function wantedTrack(s: Sound): TrackId | null {
  if (s.music === 'off') return null;
  return s.music === 'match' ? themeTrack() : s.music;
}

export const getSound = (): Sound => sound;
/** Heard at once, and kept in memory too, so Off works even when nothing can be saved. */
export function setSound(change: Partial<Sound>): void {
  sound = { ...sound, ...change };
  saveSound(sound);
  refreshMusic();
}

/** Applies the volumes, and changes track if the theme or the settings ask for another. */
export function refreshMusic(): void {
  try {
    engine?.setVolumes(sound);
    engine?.play(wantedTrack(sound));
  } catch { /* no sound: the game plays on */ }
}

function resume(): void {
  ctx?.resume().catch(() => { /* the next tap tries again */ });
}

/** Browsers only allow sound after a tap or key press. */
function unlock(): void {
  if (failed || document.hidden || typeof AudioContext === 'undefined') return;
  if (!ctx) {
    try {
      ctx = new AudioContext();
      engine = createEngine(ctx);
    } catch {
      failed = true;
      ctx = engine = null;
      return;
    }
    refreshMusic();
  }
  if (ctx.state !== 'running') resume();
}

/** Plays effects one after another. Dropped, not queued, if audio cannot start right away. */
export function playEffect(...ids: EffectId[]): void {
  if (!ctx || !engine || sound.effectsVolume === 0) return;
  const c = ctx;
  const e = engine;
  const asked = Date.now();
  const play = () => {
    if (document.hidden || Date.now() - asked > LATE_MS) return;
    try { ids.forEach((id, i) => e.effect(id, c.currentTime + 0.01 + i * EFFECT_GAP)); } catch { /* no sound: the game plays on */ }
  };
  if (c.state === 'running') play();
  else if (!document.hidden) c.resume().then(play, () => { /* the next tap tries again */ });
}

function visibility(): void {
  if (!document.hidden) resume(); // whatever ctx.state says: a pause may still be under way
  else ctx?.suspend().catch(() => { /* already stopped */ });
}

export function startAudio(): void {
  sound = loadSound();
  // On window, so the input lock never swallows the tap that starts the sound.
  for (const type of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(type, unlock, true);
  document.addEventListener('visibilitychange', visibility);
}
