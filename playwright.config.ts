import { defineConfig, devices } from '@playwright/test';

/**
 * Browser tests for the full ordering flow against a local API (mock WhatsApp + mock POS).
 *   npm run test:e2e
 * No real WhatsApp or POS credentials are needed.
 */
const API = 'http://localhost:8788';
const WEB = 'http://localhost:3100';

export default defineConfig({
  testDir: './e2e',
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: WEB, trace: 'retain-on-failure', actionTimeout: 20_000, navigationTimeout: 120_000 },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 5'] } },
  ],
  webServer: [
    {
      command: 'node e2e/start-api.mjs',
      url: `${API}/api/health`,
      timeout: 300_000,
      reuseExistingServer: false,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: 'npx next dev --port 3100',
      url: WEB,
      timeout: 300_000,
      reuseExistingServer: false,
      env: { NEXT_PUBLIC_API_BASE_URL: API, NEXT_TELEMETRY_DISABLED: '1' },
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
