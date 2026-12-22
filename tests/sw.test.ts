/// <reference types="node" />
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { stampWorker } from '../scripts/stamp-sw';

const BASE = 'https://t.dev/';
const urlOf = (req: any) => new URL(typeof req === 'string' ? req : req.url, BASE).href;
const PAGE = '<script src="/assets/a.js"></script>';

// Runs public/sw.js against fake caches and a fake network. Its timers only fire through expire().
function loadWorker(network: (url: string, req: any, init?: RequestInit) => Response | Promise<Response>, others: string[] = []) {
  const all = new Map<string, Map<string, Response>>(others.map(k => [k, new Map()]));
  const listeners: Record<string, (e: any) => void> = {};
  const timers: (() => void)[] = [];
  const fetch = async (req: any, init?: RequestInit) => network(urlOf(req), req, init);
  const open = async (name: string) => {
    if (!all.has(name)) all.set(name, new Map());
    const store = all.get(name)!;
    return {
      put: async (req: any, res: Response) => { store.set(urlOf(req), res); },
      match: async (req: any) => store.get(urlOf(req))?.clone(),
      addAll: async (reqs: any[]) => { for (const r of reqs) store.set(urlOf(r), await fetch(r)); },
    };
  };
  const match = async (req: any) => [...all.values()].map(s => s.get(urlOf(req))).find(Boolean)?.clone();
  runInNewContext(readFileSync('public/sw.js', 'utf8'), {
    self: { addEventListener: (t: string, f: any) => { listeners[t] = f; }, skipWaiting: () => {}, clients: { claim: () => {} } },
    caches: { open, match, keys: async () => [...all.keys()], delete: async (k: string) => all.delete(k) },
    fetch, location: { origin: 'https://t.dev' }, URL, Response, AbortController,
    Request: class extends Request { constructor(url: string, init?: RequestInit) { super(new URL(url, BASE), init); } },
    setTimeout: (f: () => void) => { timers.push(f); },
  });
  return { all, match, listeners, expire: () => timers.splice(0).forEach(f => f()) };
}
type Worker = ReturnType<typeof loadWorker>;

async function lifecycle(w: Worker, type: 'install' | 'activate') {
  let done: Promise<unknown> | undefined;
  w.listeners[type]({ waitUntil: (p: Promise<unknown>) => { done = p; } });
  await done;
}
function navigate(w: Worker, path = ''): Promise<Response> {
  let out: Promise<Response> | undefined;
  w.listeners.fetch({ request: { url: BASE + path, method: 'GET', mode: 'navigate' }, respondWith: (p: Promise<Response>) => { out = p; } });
  return out!;
}
const settle = () => new Promise(r => setTimeout(r, 0));
const savedPage = async (w: Worker) => (await w.match('./index.html'))!.text();

test('an error page is never saved as the offline copy', async () => {
  const w = loadWorker(url => url.endsWith('/typo') ? new Response('Not found', { status: 404 }) : new Response(PAGE));
  await lifecycle(w, 'install');
  expect((await navigate(w, 'typo')).status).toBe(404);
  await settle();
  expect(await savedPage(w)).toBe(PAGE);
});

test('a connection that hangs opens the saved page after the wait', async () => {
  let hang = false;
  const w = loadWorker(() => hang ? new Promise(() => {}) : new Response(PAGE));
  await lifecycle(w, 'install');
  hang = true;
  const page = navigate(w);
  w.expire();
  const res = await Promise.race([page, settle().then(settle)]);
  expect(await (res as Response | undefined)?.text()).toBe(PAGE);
});

test('using the saved page cancels the stalled request, so it cannot hold up the next visit', async () => {
  let signal: AbortSignal | null | undefined;
  let hang = false;
  const w = loadWorker((_url, _req, init) => { signal = init?.signal; return hang ? new Promise(() => {}) : new Response(PAGE); });
  await lifecycle(w, 'install');
  hang = true;
  const page = navigate(w);
  w.expire();
  await page;
  expect(signal?.aborted).toBe(true);
});

test('a page that has started arriving is not cut off when the wait ends', async () => {
  let signal: AbortSignal | null | undefined;
  const w = loadWorker((_url, _req, init) => { signal = init?.signal; return new Response(PAGE); });
  await lifecycle(w, 'install');
  await navigate(w);
  w.expire();
  await settle();
  expect(signal?.aborted).toBe(false);
});

test('a slow first visit with nothing saved still waits for the network', async () => {
  let answer!: (r: Response) => void;
  let signal: AbortSignal | null | undefined;
  const w = loadWorker((_url, _req, init) => { signal = init?.signal; return new Promise(r => { answer = r; }); });
  const page = navigate(w);
  w.expire();
  await settle();
  answer(new Response('late'));
  expect(await (await page).text()).toBe('late');
  expect(signal?.aborted ?? false).toBe(false);
});

test('a dropped connection opens the saved page', async () => {
  let down = false;
  const w = loadWorker(() => { if (down) throw new TypeError('offline'); return new Response(PAGE); });
  await lifecycle(w, 'install');
  down = true;
  expect(await (await navigate(w)).text()).toBe(PAGE);
});

test("opening a newer release does not save its page without that release's files", async () => {
  let page = PAGE;
  const w = loadWorker(() => new Response(page));
  await lifecycle(w, 'install');
  page = '<script src="/assets/b.js"></script>';
  expect(await (await navigate(w)).text()).toBe(page);
  await settle();
  expect(await savedPage(w)).toBe(PAGE);
});

test('installing saves the page, its script and the logos, skipping the browser cache', async () => {
  const modes: string[] = [];
  const w = loadWorker((_url, req) => { modes.push(req.cache); return new Response(PAGE); });
  await lifecycle(w, 'install');
  for (const f of ['./index.html', '/assets/a.js', './brand/lockup-stacked-ember.svg']) expect([f, !!await w.match(f)]).toEqual([f, true]);
  expect(new Set(modes)).toEqual(new Set(['reload']));
});

test("a new release clears the game's old caches and leaves other sites' alone", async () => {
  const w = loadWorker(() => new Response(PAGE), ['torchdeck-v3', 'other-project']);
  await lifecycle(w, 'install');
  await lifecycle(w, 'activate');
  expect([...w.all.keys()]).toEqual(['other-project', 'torchdeck-dev']);
});

test('the build stamps the worker with a version that changes with any shipped file', () => {
  const stamp = (logo: string) => {
    const dir = mkdtempSync(join(tmpdir(), 'sw-'));
    try {
      writeFileSync(join(dir, 'sw.js'), readFileSync('public/sw.js'));
      writeFileSync(join(dir, 'logo.svg'), logo);
      stampWorker(dir);
      return readFileSync(join(dir, 'sw.js'), 'utf8').match(/const CACHE = '(.+)'/)![1];
    } finally { rmSync(dir, { recursive: true }); }
  };
  expect(stamp('one')).toMatch(/^torchdeck-[0-9a-f]{12}$/);
  expect(stamp('one')).toBe(stamp('one'));
  expect(stamp('two')).not.toBe(stamp('one'));
});
