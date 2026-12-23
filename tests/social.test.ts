/// <reference types="node" />
import { readFileSync } from 'node:fs';

const page = readFileSync('index.html', 'utf8');
const meta = (name: string) => page.match(new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`))?.[1];

test('a shared link has a title, the description and a picture of the size it claims', () => {
  expect(meta('og:title')).toBe('Torchdeck');
  expect(meta('og:description')).toBe(meta('description'));
  // With og:url, Facebook would treat a challenge link as the plain game.
  expect(meta('og:url')).toBeUndefined();
  expect(meta('og:image:alt')).toBeTruthy();
  expect(meta('twitter:card')).toBe('summary_large_image');
  // Previews need a full address; the file itself is in public/.
  expect(meta('og:image')).toBe('https://nkalaitzian.github.io/torchdeck/social.png');
  const png = readFileSync('public/social.png');
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([Number(meta('og:image:width')), Number(meta('og:image:height'))]);
});
