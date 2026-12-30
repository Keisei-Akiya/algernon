import { defineConfig } from 'playwright/test'

const executablePath = process.env['PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH']

export default defineConfig({
  testDir: './modules',
  testMatch: '**/features/*/tests/*.e2e.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'line',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  use: {
    browserName: 'chromium',
    launchOptions: executablePath === undefined ? {} : { executablePath },
  },
})
