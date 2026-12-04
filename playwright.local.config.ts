import {defineConfig, devices} from '@playwright/test';

// Local-only override so the suite can run against the installed Chrome instead
// of downloading Playwright's bundled revision. CI keeps using playwright.config.ts.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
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
