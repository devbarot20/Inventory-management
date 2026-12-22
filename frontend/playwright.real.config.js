import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  testMatch: ['**/real-*.spec.js'],
  timeout: 60000,
  expect: {
    timeout: 10000,
  },
  fullyParallel: false,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'npm run start:e2e',
      cwd: '../backend',
      port: 5001,
      reuseExistingServer: !process.env.CI,
      timeout: 120000,
      env: {
        ...process.env,
        PORT: '5001',
        MONGOMS_SYSTEM_BINARY: process.env.MONGOMS_SYSTEM_BINARY || '/opt/homebrew/bin/mongod',
      },
    },
    {
      command: 'npm run start -- -p 3000',
      port: 3000,
      reuseExistingServer: !process.env.CI,
      timeout: 120000,
      env: {
        ...process.env,
        NEXT_PUBLIC_API_URL: 'http://localhost:5001/api',
      },
    },
  ],
});
