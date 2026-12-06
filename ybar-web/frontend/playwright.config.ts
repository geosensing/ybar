import { defineConfig, devices } from '@playwright/test';
import { randomBytes } from 'node:crypto';

// Workers and the disposable seed process inherit the same per-run credentials.
process.env.YBAR_DEMO_ADMIN_PASSWORD ??= randomBytes(24).toString('hex');
process.env.YBAR_DEMO_WORKER_PASSWORD ??= randomBytes(24).toString('hex');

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
