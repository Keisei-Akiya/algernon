import { defineConfig } from 'playwright/test'

const executablePath = process.env['PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH']

export default defineConfig({
  testDir: './modules',
  testMatch: '**/features/*/tests/*.e2e.ts',
  fullyParallel: true,
  retries: 0,
  reporter: 'line',
  use: {
    browserName: 'chromium',
    launchOptions: executablePath === undefined ? {} : { executablePath },
  },
})
