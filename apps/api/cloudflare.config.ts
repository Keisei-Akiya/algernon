import { bindings, defineConfig } from 'cf/config'

import * as entrypoint from './src/main.ts' with { type: 'cf-worker' }
import { D1_DATABASE_NAMES } from '../../tooling/d1-databases.ts'

export default defineConfig(({ mode, isPreview }) => {
  const development = mode === 'development'
  const databaseName = isPreview ? D1_DATABASE_NAMES.preview : D1_DATABASE_NAMES.production
  const databaseId = process.env['D1_DATABASE_ID']
  return {
    worker: {
      name: 'algernon',
      compatibilityDate: '2026-12-26',
      entrypoint,
      workersDev: true,
      previewUrls: true,
      assets: { notFoundHandling: 'single-page-application', runWorkerFirst: ['/api/*'] },
      env: {
        DB: bindings.d1(
          development ? { name: 'algernon-local' } : { name: databaseName, ...(databaseId ? { id: databaseId } : {}) },
        ),
      },
    },
  }
})
