import {defineConfig, devices} from '@playwright/test';

// Local-only override so the suite can run against the installed Chrome instead
// of downloading Playwright's bundled revision. CI keeps using playwright.config.ts.
//
// workers: 1 because PHP's built-in server (abcin-api on :8010) handles one
// request at a time, and this workspace sits on a OneDrive-synced path where
// each boot takes seconds. Parallel workers just queue and hit the timeouts.
// The 15s expect timeout covers a single round trip on that same server.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: {timeout: 15_000},
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env['PW_BASE_URL'] ?? 'http://localhost:4210',
    trace: 'off',
    screenshot: 'off',
    channel: 'chrome',
  },
  projects: [{name: 'chrome', use: {...devices['Desktop Chrome'], channel: 'chrome'}}],
});
