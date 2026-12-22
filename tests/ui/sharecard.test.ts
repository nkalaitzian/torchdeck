// @vitest-environment jsdom
import { newGame } from '../../src/rules/game';
import { runCard } from '../../src/ui/sharecard';

test('the share image says where to play, at the bottom', async () => {
  const drawn: [string, number][] = [];
  const ctx = new Proxy({ fillText: (t: string, _x: number, y: number) => drawn.push([t, y]) } as Record<string, unknown>,
    { get: (o, k: string) => o[k] ?? (() => {}) });
  HTMLImageElement.prototype.decode = () => Promise.resolve();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
  HTMLCanvasElement.prototype.toBlob = done => done(new Blob());
  await runCard({ ...newGame({ mode: 'free', code: '7K3Q92XM', hero: 'knight' }), status: 'won' }, []);
  expect(drawn.toSorted((a, b) => b[1] - a[1])[0][0]).toBe(location.host);
});
