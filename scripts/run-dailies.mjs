// Runs scripts/dailies.ts through Vite's module runner (no extra TypeScript tooling needed).
import { runnerImport } from 'vite';

const { module } = await runnerImport(new URL('./dailies.ts', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
module.main(process.argv.slice(2));
