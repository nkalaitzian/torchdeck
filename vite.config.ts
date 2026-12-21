import { defineConfig } from 'vitest/config'

export default defineConfig(({ command }) => ({
  // GitHub Pages serves the site from /torchdeck/; dev stays at /.
  base: command === 'build' ? '/torchdeck/' : '/',
  // globals: the plan's tests call test/expect without importing them
  test: { globals: true },
}))
