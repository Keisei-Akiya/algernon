import { defineConfig } from 'knip/config'

export default defineConfig({
  ignoreBinaries: ['lake'],
  workspaces: {
    '.': {
      entry: ['**/tests/**/*.test.ts'],
      project: ['**/*.{ts,tsx}'],
      ignoreExportsUsedInFile: true,
    },
  },
})
