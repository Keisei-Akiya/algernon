import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { examOntologyPlugin } from '#tooling/exam-ontology-plugin.ts'

export default defineConfig({
  plugins: [examOntologyPlugin()],
  test: {
    fileParallelism: false,
  },
  resolve: {
    alias: { '@tooling': fileURLToPath(new URL('./tooling', import.meta.url)) },
  },
})
