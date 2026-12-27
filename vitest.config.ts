import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    fileParallelism: false,
  },
  resolve: {
    alias: { '@tooling': fileURLToPath(new URL('./tooling', import.meta.url)) },
  },
})
