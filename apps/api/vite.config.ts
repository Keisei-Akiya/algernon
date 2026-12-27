import { cloudflare } from '@cloudflare/vite-plugin'
import { defineConfig } from 'vite'

export default defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [
    ...cloudflare(
      process.env['ALGERNON_PERSIST_STATE']
        ? { persistState: { path: process.env['ALGERNON_PERSIST_STATE'] } }
        : undefined,
    ),
  ],
})
