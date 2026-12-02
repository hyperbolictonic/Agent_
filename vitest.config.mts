import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const renderer = fileURLToPath(new URL('./src/renderer/src', import.meta.url))

export default defineConfig({
  resolve: {
    alias: { '@renderer': renderer, '@': renderer }
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'scripts/checks/**/*.test.mjs']
  }
})
