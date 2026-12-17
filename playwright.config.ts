import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT) || 3101;

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  // Every test runs in its own browser context, so it gets its own anonymous
  // session (and therefore its own demo data). That is what makes parallel runs safe.
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Builds the client and starts the API against a dedicated database, so the
  // suite never touches your development data. Requires a reachable MongoDB.
  webServer: {
    command: 'npm run build && npm start',
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { PORT: String(PORT), MONGODB_DB: process.env.E2E_MONGODB_DB || 'playground_e2e' },
  },
});
