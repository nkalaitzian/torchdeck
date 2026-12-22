import { defineConfig } from 'vitest/config'
import { stampWorker } from './scripts/stamp-sw.ts'

export default defineConfig(({ command }) => ({
  // GitHub Pages serves the site from /torchdeck/; dev stays at /.
  base: command === 'build' ? '/torchdeck/' : '/',
  plugins: [{ name: 'stamp-sw', apply: 'build', writeBundle: o => stampWorker(o.dir!) }],
  // globals: the plan's tests call test/expect without importing them
  test: { globals: true },
}))
