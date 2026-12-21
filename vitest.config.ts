import { defineConfig } from 'vitest/config'

// globals: the plan's tests call test/expect without importing them
export default defineConfig({ test: { globals: true } })
