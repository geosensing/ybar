import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:3001',
    trace: 'on-first-retry',
  },

  projects: [
    {
      name: 'chromium',
      testIgnore: '**/android.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
    { name: 'android-chrome', testMatch: '**/android.spec.ts', use: { ...devices['Pixel 7'] } },
  ],

  webServer: {
    command: 'node ../frontend/e2e/server.mjs',
    cwd: '../backend',
    url: 'http://127.0.0.1:3001/api/health',
    reuseExistingServer: false,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 3000 },
  },
});
