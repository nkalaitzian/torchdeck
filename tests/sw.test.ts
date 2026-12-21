/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// Runs public/sw.js against a fake cache and network.
function loadWorker(network: (url: string) => Response) {
  const store = new Map<string, Response>();
  const listeners: Record<string, (e: any) => void> = {};
  const cache = {
    put: async (req: any, res: Response) => { store.set(typeof req === 'string' ? req : req.url, res); },
    match: async (req: any) => store.get(typeof req === 'string' ? req : req.url)?.clone(),
    addAll: async () => {},
  };
  const ctx = {
    self: { addEventListener: (t: string, f: any) => { listeners[t] = f; }, skipWaiting: () => {}, clients: { claim: () => {} } },
    caches: { open: async () => cache, match: (req: any) => cache.match(req), keys: async () => [], delete: async () => true },
    fetch: async (req: any) => network(typeof req === 'string' ? req : req.url),
    location: { origin: 'https://t.dev' },
    URL, Response,
  };
  runInNewContext(readFileSync('public/sw.js', 'utf8'), ctx);
  return { store, listeners };
}
async function navigate(w: ReturnType<typeof loadWorker>, url: string) {
  let out: Promise<Response> | undefined;
  w.listeners.fetch({ request: { url, method: 'GET', mode: 'navigate' }, respondWith: (p: Promise<Response>) => { out = p; } });
  const res = await out!;
  await new Promise(r => setTimeout(r, 0));
  return res;
}

test('an error page is never saved as the offline copy', async () => {
  const w = loadWorker(url => url.endsWith('/typo') ? new Response('Not found', { status: 404 }) : new Response('<game>'));
  await navigate(w, 'https://t.dev/');
  expect(await w.store.get('./index.html')!.clone().text()).toBe('<game>');
  await navigate(w, 'https://t.dev/typo');
  expect(await w.store.get('./index.html')!.clone().text()).toBe('<game>');
});
