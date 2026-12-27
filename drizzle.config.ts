import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'sqlite',
  schema: './modules/practice/database/schema.ts',
  out: './modules/practice/database/migrations',
})
