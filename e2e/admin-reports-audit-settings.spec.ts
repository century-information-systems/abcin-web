import {expect, test, type Page} from '@playwright/test';

async function signIn(page: Page): Promise<void> {
  await page.goto('/auth/login');
  await page.fill('input[formcontrolname="identifier"]', 'superadmin@abcin.test');
  await page.fill('input[formcontrolname="password"]', 'password1');
  await page.getByRole('button', {name: 'Sign in'}).click();
  await expect(page).toHaveURL(/\/admin\//, {timeout: 30_000});
}

test('admin reports, audit and settings load from the API', async ({page}) => {
  await signIn(page);
  await page.goto('/admin/reports');
  await expect(page.locator('[data-tile]')).toHaveCount(8);
  await expect(page.locator('[data-tile="gross_collections"]')).toContainText('Gross collections');
  await expect(page.locator('[data-breakdown="recent_activity"]')).toHaveCount(0);
  await expect(page.locator('[data-breakdown="revenue_by_period"] .chart__col')).toHaveCount(6);
  await page.locator('[data-period-months="3"]').click();
  await expect(page.locator('[data-breakdown="revenue_by_period"] .chart__col')).toHaveCount(3);
  await expect(page.locator('[data-breakdown="entries_by_status"]')).toContainText('Awaiting review');
  const download = page.waitForEvent('download');
  await page.locator('[data-export="summary"]').click();
  await expect((await download).suggestedFilename()).toMatch(/abcin-summary-3m\.csv/);
  await page.screenshot({path: 'test-results/admin-reports-desktop.png', fullPage: true});
  await page.setViewportSize({width: 390, height: 844});
  await page.screenshot({path: 'test-results/admin-reports-mobile.png', fullPage: true});

  await page.goto('/admin/settings');
  await expect(page.locator('[data-setting="club_registration_fee"] input')).toHaveValue(/\d+/);
  await expect(page.locator('[data-setting="club_renewal_fee"] input')).toHaveValue(/\d+/);
  await expect(page.locator('[data-group="Territory"]')).toHaveCount(0);

  await page.goto('/admin/audit-logs');
  await expect(page.locator('.count')).toContainText('entries');
  await expect(page.locator('.logs tbody button')).toHaveCount(0);
});
