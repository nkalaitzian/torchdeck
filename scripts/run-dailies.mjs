// Runs scripts/dailies.ts through Vite's module runner (no extra TypeScript tooling needed).
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const { module } = await runnerImport(fileURLToPath(new URL('./dailies.ts', import.meta.url)));
module.main(process.argv.slice(2));
