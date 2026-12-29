import { defineConfig } from 'knip/config'

export default defineConfig({
  ignoreBinaries: ['lake', 'cf'],
  ignoreDependencies: ['tailwindcss'],
  workspaces: {
    '.': {
      entry: ['**/tests/**/*.test.ts'],
      project: ['**/*.{ts,tsx}'],
      ignoreExportsUsedInFile: true,
    },
  },
})
