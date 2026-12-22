// @vitest-environment jsdom
import type { Sound } from '../src/storage';

// Any node, parameter or buffer: every property exists and every call returns another one.
const stub = (): any => new Proxy(() => {}, {
  get: (_, k) => k === 'getChannelData' ? () => new Float32Array(8) : k === Symbol.toPrimitive ? () => 0 : stub(),
  set: () => true,
  apply: () => stub(),
});
let made: FakeContext[] = [];
class FakeContext {
  state = 'suspended'; sampleRate = 8; currentTime = 0; destination = stub();
  sources = 0;
  constructor() { made.push(this); }
  resume() { this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  createGain = stub; createConvolver = stub; createBiquadFilter = stub; createDynamicsCompressor = stub; createBuffer = stub;
  createOscillator() { this.sources++; return stub(); }
  createBufferSource() { this.sources++; return stub(); }
}

let hidden = false;
const show = (visible: boolean) => { hidden = !visible; document.dispatchEvent(new Event('visibilitychange')); };
const tap = () => document.dispatchEvent(new Event('pointerup'));
const flush = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
const silent: Sound = { music: 'off', musicVolume: 40, effectsVolume: 70 };

let unlisten = () => {};
let audio: typeof import('../src/audio');
beforeEach(async () => {
  vi.useFakeTimers();
  vi.resetModules();
  localStorage.clear();
  made = []; hidden = false;
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  vi.stubGlobal('AudioContext', FakeContext);
  document.documentElement.dataset.theme = 'torchlit';
  audio = await import('../src/audio');
  // Each test loads the module afresh, so the last one's listeners must go.
  const onWindow = vi.spyOn(window, 'addEventListener'), onDocument = vi.spyOn(document, 'addEventListener');
  audio.startAudio();
  unlisten = () => {
    for (const [type, fn, opts] of onWindow.mock.calls) window.removeEventListener(type, fn, opts);
    for (const [type, fn, opts] of onDocument.mock.calls) document.removeEventListener(type, fn, opts);
  };
});
afterEach(() => { unlisten(); vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

test('music matches the theme unless a track is picked', () => {
  const s: Sound = { music: 'match', musicVolume: 40, effectsVolume: 70 };
  for (const [theme, track] of [['torchlit', 'torch'], ['parchment', 'lute'], ['flat', 'deep']]) {
    document.documentElement.dataset.theme = theme;
    expect(audio.wantedTrack(s)).toBe(track);
    expect(audio.wantedTrack({ ...s, music: 'lute' })).toBe('lute');
  }
  expect(audio.wantedTrack({ ...s, music: 'off' })).toBeNull();
});
test('no sound before a tap, then music starts', () => {
  audio.playEffect('deal');
  expect(made).toHaveLength(0);
  tap();
  expect(made).toHaveLength(1);
  expect(made[0].state).toBe('running');
  expect(made[0].sources).toBeGreaterThan(0);
  tap();
  expect(made).toHaveLength(1);
});
test('nothing starts while hidden; hiding pauses and returning resumes', () => {
  show(false);
  tap();
  expect(made).toHaveLength(0);
  show(true);
  expect(made).toHaveLength(0);
  tap();
  show(false);
  expect(made[0].state).toBe('suspended');
  show(true);
  expect(made[0].state).toBe('running');
});
test('an effect waits for audio to start, but never plays late', async () => {
  audio.setSound(silent);
  let start = () => {};
  vi.spyOn(FakeContext.prototype, 'resume').mockImplementation(() => new Promise<void>(done => { start = done; }));
  tap();
  audio.playEffect('tap');
  vi.advanceTimersByTime(100);
  start();
  await flush();
  const soon = made[0].sources;
  expect(soon).toBeGreaterThan(0);
  audio.playEffect('tap');
  vi.advanceTimersByTime(600);
  start();
  await flush();
  expect(made[0].sources).toBe(soon);
});
test('an effect is dropped if the page was hidden while audio was starting', async () => {
  audio.setSound(silent);
  let start = () => {};
  vi.spyOn(FakeContext.prototype, 'resume').mockImplementation(() => new Promise<void>(done => { start = done; }));
  tap();
  audio.playEffect('tap');
  hidden = true;
  start();
  await flush();
  expect(made[0].sources).toBe(0);
});
test('returning resumes even if the browser has not finished pausing', () => {
  tap();
  vi.spyOn(FakeContext.prototype, 'suspend').mockImplementation(() => Promise.resolve()); // state still says running
  const resume = vi.spyOn(FakeContext.prototype, 'resume');
  show(false);
  show(true);
  expect(resume).toHaveBeenCalledTimes(1);
});
test('dragging the music volume through 0 does not restart the track', () => {
  tap();
  const { sources } = made[0];
  audio.setSound({ musicVolume: 0 });
  audio.setSound({ musicVolume: 30 });
  expect(made[0].sources).toBe(sources);
});
test('effects volume 0 plays nothing', () => {
  audio.setSound({ ...silent, effectsVolume: 0 });
  tap();
  audio.playEffect('fireball', 'deal');
  expect(made[0].sources).toBe(0);
});
test('sound can be turned off when storage is blocked', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
  audio.setSound({ music: 'off' });
  expect(audio.getSound()).toEqual(silent);
  tap();
  expect(made[0].sources).toBe(0);
});
test('missing or failing Web Audio never breaks the game', () => {
  vi.stubGlobal('AudioContext', undefined);
  tap(); audio.playEffect('win'); audio.setSound({ music: 'deep' }); audio.refreshMusic();
  const Broken = vi.fn<() => void>(function () { throw new Error('no audio device'); });
  vi.stubGlobal('AudioContext', Broken);
  tap(); tap(); audio.playEffect('win');
  expect(Broken).toHaveBeenCalledTimes(1);
});
