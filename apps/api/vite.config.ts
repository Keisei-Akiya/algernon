import { fileURLToPath } from 'node:url'
import { cloudflare } from '@cloudflare/vite-plugin'
import solid from '@solidjs/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig(async () => {
  const pluginPath = fileURLToPath(new URL('../../tooling/exam-ontology-plugin.ts', import.meta.url))
  const { examOntologyPlugin } = await import(pluginPath)
  return {
    publicDir: '../web/public',
    resolve: { tsconfigPaths: true },
    plugins: [
      examOntologyPlugin(),
      solid(),
      tailwindcss(),
      ...cloudflare(
        process.env['ALGERNON_PERSIST_STATE']
          ? { persistState: { path: process.env['ALGERNON_PERSIST_STATE'] } }
          : undefined,
      ),
    ],
  }
})
