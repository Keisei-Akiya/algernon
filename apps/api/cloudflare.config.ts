import { defineConfig } from 'cf/config'

import * as entrypoint from './src/main.ts' with { type: 'cf-worker' }

export default defineConfig({
  worker: {
    name: 'algernon',
    compatibilityDate: '2026-12-26',
    entrypoint,
    workersDev: true,
    previewUrls: true,
  },
})
