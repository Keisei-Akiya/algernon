import { defineConfig } from 'oxfmt'

export default defineConfig({
  semi: false,
  singleQuote: true,
  printWidth: 120,
  ignorePatterns: ['node_modules', '.cloudflare', '.wrangler', 'dist', 'pnpm-lock.yaml'],
})
