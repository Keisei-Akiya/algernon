import { defineConfig } from 'knip/config'

export default defineConfig({
  workspaces: {
    '.': {
      entry: ['**/tests/**/*.test.ts'],
      project: ['**/*.{ts,tsx}'],
      ignoreExportsUsedInFile: true,
    },
  },
})
