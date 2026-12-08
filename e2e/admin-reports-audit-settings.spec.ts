import {expect, test, type Page} from '@playwright/test';

/**
 * M11 Admin Reports, Audit Logs & Settings.
 *
 * There are no audit_logs, settings or reporting tables in abcin-api yet, so the
 * screens read AuditLogEndpoint / ReportEndpoint / SettingEndpoint fixtures (see
 * the TODOs in those files). The audit trail ships seeded with 14 entries; a
 * write made through a portal endpoint adds exactly one more, which is the
 * module's first DoD line.
 *
 * Demo accounts come from DemoSeeder: `{role}@abcin.test` / `password1`.
 */
const PASSWORD = 'password1';

async function signInAsSuperAdmin(page: Page): Promise<void> {
  await page.goto('/auth/login');
  await page.fill('input[formcontrolname="identifier"]', 'superadmin@abcin.test');
  await page.fill('input[formcontrolname="password"]', PASSWORD);
  await page.getByRole('button', {name: 'Sign in'}).click();
  await expect(page).toHaveURL(/\/admin\/clubs$/, {timeout: 30_000});
}

/** The admin rail, which did not exist before this module. */
function rail(page: Page): ReturnType<Page['getByRole']> {
  return page.getByRole('navigation', {name: 'Administration'});
}

test('the admin rail reaches reports, the audit trail and settings', async ({page}) => {
  test.setTimeout(120_000);

  await signInAsSuperAdmin(page);

  // Every report, log and settings page is reachable from one another now.
  await expect(rail(page).getByRole('link', {name: 'Reports'})).toBeVisible();
  await expect(rail(page).getByRole('link', {name: 'Audit Logs'})).toBeVisible();
  await expect(rail(page).getByRole('link', {name: 'Settings'})).toBeVisible();

  await rail(page).getByRole('link', {name: 'Reports'}).click();
  await expect(page).toHaveURL(/\/admin\/reports$/);

  // One aggregate payload feeds five tiles and the breakdowns around them.
  await expect(page.locator('[data-tile]')).toHaveCount(5, {timeout: 30_000});
  await expect(page.locator('[data-tile="clubs"] .tile__value')).toHaveText('48');
  await expect(page.locator('[data-tile="pending"]')).toContainText('Pending approvals');
  await expect(page.locator('[data-breakdown="clubs_by_status"] [data-row]')).toHaveCount(3);

  // The revenue chart follows the reporting window.
  await expect(page.locator('[data-breakdown="revenue_by_period"] .chart__col')).toHaveCount(6);
  await page.locator('[data-period-months="12"]').click();
  await expect(page.locator('[data-breakdown="revenue_by_period"] .chart__col')).toHaveCount(12);

  // The trail is newest first and carries the seeded 14 entries.
  await rail(page).getByRole('link', {name: 'Audit Logs'}).click();
  await expect(page).toHaveURL(/\/admin\/audit-logs$/);
  await expect(page.locator('.count')).toHaveText('14 entries', {timeout: 30_000});
  await expect(page.locator('[data-entry]')).toHaveCount(14);
  await expect(page.locator('[data-entry]').first()).toContainText('Lagos Junior Open published');

  // Filters combine, and the empty state says so rather than showing a blank table.
  await page.getByLabel('Filter by action').selectOption('club.approved');
  await page.getByRole('button', {name: 'Apply filters'}).click();
  await expect(page.locator('[data-entry]')).toHaveCount(2);
  await expect(page.locator('.count')).toHaveText('2 entries');

  await page.getByRole('button', {name: 'Reset'}).click();
  await expect(page.locator('[data-entry]')).toHaveCount(14);
});

test('a settings save writes exactly one audit entry and the trail stays read-only', async ({page}) => {
  test.setTimeout(120_000);

  await signInAsSuperAdmin(page);
  await rail(page).getByRole('link', {name: 'Settings'}).click();
  await expect(page).toHaveURL(/\/admin\/settings$/);

  const fee = page.locator('[data-setting="club_registration_fee"] input');
  await expect(fee).toHaveValue('50000', {timeout: 30_000});
  await expect(page.locator('[data-group="Territory"]')).toContainText('One state per line');

  await fee.fill('60000');
  await expect(page.locator('[data-action="dirty"]')).toBeVisible();
  await expect(page.locator('[data-action="save-settings"]')).toBeEnabled();

  await page.locator('[data-action="save-settings"]').click();
  await expect(
    page.locator('.toast__message', {hasText: 'Settings saved across the platform'}),
  ).toBeVisible({timeout: 30_000});

  // Saved: the form is no longer dirty and the naira value survived the round trip.
  await expect(page.locator('[data-action="dirty"]')).toHaveCount(0);
  await expect(fee).toHaveValue('60000');

  // One save, one entry — and nothing in the table can change it.
  await rail(page).getByRole('link', {name: 'Audit Logs'}).click();
  await expect(page.locator('[data-entry]')).toHaveCount(15, {timeout: 30_000});
  await expect(page.locator('[data-entry]').first()).toContainText('Club registration fee updated');
  await expect(page.locator('[data-entry]').first().locator('.pill')).toHaveText('Settings updated');
  await expect(page.locator('[data-entry]').first()).toContainText('Demo Super Admin');
  await expect(page.locator('.logs tbody button')).toHaveCount(0);
});
