import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Names the built service worker's cache after a hash of everything shipped, so each release replaces the last one's files. */
export function stampWorker(dist: string): void {
  const hash = createHash('sha256');
  for (const name of (readdirSync(dist, { recursive: true }) as string[]).toSorted()) {
    const file = join(dist, name);
    if (statSync(file).isFile()) hash.update(name).update(readFileSync(file));
  }
  const path = join(dist, 'sw.js');
  const worker = readFileSync(path, 'utf8');
  if (!worker.includes("'torchdeck-dev'")) throw new Error(`${path}: no 'torchdeck-dev' cache name to stamp`);
  writeFileSync(path, worker.replace("'torchdeck-dev'", `'torchdeck-${hash.digest('hex').slice(0, 12)}'`));
}
