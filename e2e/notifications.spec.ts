import {expect, test, type Page} from '@playwright/test';

/**
 * M12 Notifications. There is no notifications table in abcin-api yet, so the
 * feed is a NotificationEndpoint fixture (see the TODO in that file) whose read
 * state is kept in localStorage — the stand-in for `read_at` being on the
 * server. Each test signs in fresh, which rebuilds the fixture store, so the
 * read state surviving a reload is exactly what these tests are asking about.
 *
 * Demo accounts come from DemoSeeder: `{role}@abcin.test` / `password1`.
 */
const PASSWORD = 'password1';

async function signIn(page: Page, email: string, home: RegExp): Promise<void> {
  await page.goto('/auth/login');
  await page.fill('input[formcontrolname="identifier"]', email);
  await page.fill('input[formcontrolname="password"]', PASSWORD);
  await page.getByRole('button', {name: 'Sign in'}).click();
  await expect(page).toHaveURL(home, {timeout: 30_000});
}

test('a published event reaches the bell without a reload, and read-all survives one', async ({page}) => {
  test.setTimeout(180_000);

  await signIn(page, 'contentmanager@abcin.test', /\/content-manager\/rankings/);

  const bell = page.locator('[data-notifications-bell]');
  const badge = bell.locator('[data-badge]');
  const panel = page.locator('.bell__panel');

  // Two seeded notifications address the Content Manager.
  await expect(badge).toHaveText('2', {timeout: 30_000});

  await bell.locator('[data-action="open-notifications"]').click();
  await expect(panel).toBeVisible();
  await expect(panel.locator('[data-notification]')).toHaveCount(2);
  await expect(panel.locator('[data-notification="3"]')).toContainText('New event registration');

  // Publishing the draft from the tournaments screen pushes a notification. The
  // app never reloads, so this only arrives through the endpoint's change signal
  // — well inside the 30s poll the plan allows as a fallback.
  await page
    .getByRole('navigation', {name: 'Content manager'})
    .getByRole('link', {name: 'Tournaments'})
    .click();

  const row = page.locator('tr', {hasText: 'ABCIN Masters 2027'});
  await row.getByRole('button', {name: 'Publish'}).click();
  await expect(page.locator('.toast__message', {hasText: 'is live'})).toBeVisible({timeout: 30_000});

  await expect(badge).toHaveText('3', {timeout: 10_000});

  await bell.locator('[data-action="open-notifications"]').click();
  await expect(panel.locator('[data-notification]')).toHaveCount(3);

  const newest = panel.locator('[data-notification]').first();
  await expect(newest).toContainText('New tournament published');
  await expect(newest).toContainText('ABCIN Masters 2027');
  await expect(newest).toHaveClass(/is-unread/);

  // Mark all read clears the badge...
  await panel.locator('[data-action="mark-all-read"]').click();
  await expect(badge).toHaveCount(0, {timeout: 10_000});

  // ...and a refresh does not bring it back, because the read state is not in
  // the component.
  await page.reload();

  const reloaded = page.locator('[data-notifications-bell]');
  await reloaded.locator('[data-action="open-notifications"]').click();

  const reloadedRows = page.locator('.bell__panel [data-notification]');
  await expect(reloadedRows).toHaveCount(2, {timeout: 30_000});
  await expect(page.locator('.bell__panel [data-notification].is-unread')).toHaveCount(0);
  await expect(reloaded.locator('[data-badge]')).toHaveCount(0);
});

test('the same bell serves the club portal with that club\'s own feed', async ({page}) => {
  test.setTimeout(120_000);

  await signIn(page, 'club@abcin.test', /\/club$/);

  const bell = page.locator('[data-notifications-bell]');
  await expect(bell).toBeVisible();

  // Dues reminder is unread; the approval notice was read when it arrived.
  await expect(bell.locator('[data-badge]')).toHaveText('1', {timeout: 30_000});

  await bell.locator('[data-action="open-notifications"]').click();

  const panel = page.locator('.bell__panel');
  await expect(panel.locator('[data-notification]')).toHaveCount(2);
  await expect(panel.locator('[data-notification="5"]')).toContainText('Dues reminder');
  await expect(panel.locator('[data-notification="2"]')).not.toHaveClass(/is-unread/);
  await expect(panel.locator('[data-notification="5"] [data-action="mark-read"]')).toBeVisible();
});
