import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// Firefox squeezes an SVG without its own width and height when the share image draws it on a canvas.
test.each(readdirSync('public/brand'))('%s states its size, in the shape of its viewBox', file => {
  const svg = readFileSync(`public/brand/${file}`, 'utf8');
  const [, w, h] = /viewBox="\S+ \S+ (\S+) (\S+)"/.exec(svg)!;
  expect(svg).toContain(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" `);
});
