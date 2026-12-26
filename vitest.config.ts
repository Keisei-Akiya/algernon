import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: { '@tooling': fileURLToPath(new URL('./tooling', import.meta.url)) },
  },
})
