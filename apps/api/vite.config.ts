import { cloudflare } from '@cloudflare/vite-plugin'
import solid from '@solidjs/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  publicDir: '../web/public',
  resolve: { tsconfigPaths: true },
  plugins: [
    solid(),
    tailwindcss(),
    ...cloudflare(
      process.env['ALGERNON_PERSIST_STATE']
        ? { persistState: { path: process.env['ALGERNON_PERSIST_STATE'] } }
        : undefined,
    ),
  ],
})
