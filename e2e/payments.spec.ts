import {expect, test, type Page} from '@playwright/test';

/**
 * M7 Payments. abcin-api has no payments table or Paystack keys yet, so both
 * screens read from PaymentEndpoint's in-memory store (see the TODO there).
 * The rules the fixtures still honour are the plan's: amounts are integer kobo,
 * and only a reconciled bank transfer leaves "pending" — a Paystack payment
 * cannot be cleared from the browser.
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

test('super admin reconciles a bank transfer and the ledger updates in place', async ({page}) => {
  test.setTimeout(120_000);

  await signIn(page, 'superadmin@abcin.test', /\/admin\/clubs/);
  await page.goto('/admin/payments');

  await expect(page.locator('h1')).toHaveText('Payments & Transactions');
  const rows = page.locator('.payments tbody tr');
  await expect(rows).toHaveCount(7, {timeout: 30_000});

  // ₦60,000.00 confirmed, ₦100,000.00 still pending (two bank transfers).
  await expect(page.locator('[data-stat="revenue"]')).toHaveText('₦60,000.00');
  await expect(page.locator('[data-stat="pending"]')).toHaveText('₦100,000.00');
  await expect(page.locator('[data-stat="month"]')).toHaveText('₦55,000.00');
  await page.screenshot({path: 'e2e/screenshots/25-payments-ledger.png', fullPage: true});

  await page.evaluate(() => {
    (window as unknown as Record<string, unknown>)['m7Marker'] = 'no-reload';
  });

  const transfer = page.locator('.payments tbody tr', {hasText: 'Abuja Smashers'});
  await expect(transfer.locator('.pill')).toHaveText('pending');
  await transfer.getByRole('button', {name: 'Confirm'}).click();

  const dialog = page.getByRole('dialog', {name: 'Mark this transfer as paid?'});
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('₦75,000.00');
  await dialog.getByRole('button', {name: 'Mark as paid'}).click();

  await expect(transfer.locator('.pill')).toHaveText('completed');
  await expect(transfer.getByRole('button', {name: 'Confirm'})).toHaveCount(0);
  await expect(page.locator('[data-stat="revenue"]')).toHaveText('₦135,000.00');
  await expect(page.locator('[data-stat="pending"]')).toHaveText('₦25,000.00');
  await expect(
    page.locator('.toast__message', {hasText: 'Abuja Smashers marked as paid.'}),
  ).toBeVisible();

  // Nothing reloaded, so the marker survives.
  expect(
    await page.evaluate(() => (window as unknown as Record<string, unknown>)['m7Marker']),
  ).toBe('no-reload');

  // A Paystack row is never actionable from the browser — the webhook decides.
  const paystack = page.locator('.payments tbody tr', {hasText: 'Lagos Badminton Club'});
  await expect(paystack.locator('.pill')).toHaveText('completed');
  await expect(paystack.getByRole('button', {name: 'Confirm'})).toHaveCount(0);
});

test('the financial secretary sees the same ledger and nothing else in admin', async ({page}) => {
  test.setTimeout(120_000);

  await signIn(page, 'financialsecretary@abcin.test', /\/finance/);
  await expect(page.locator('h1')).toHaveText('Payments & Transactions');
  await expect(page.locator('.payments tbody tr')).toHaveCount(7, {timeout: 30_000});

  // The Super Admin page is closed to this role; the guard sends it home.
  await page.goto('/admin/payments');
  await expect(page).toHaveURL(/\/finance/, {timeout: 30_000});
  await expect(page.locator('h1')).toHaveText('Payments & Transactions');
});

test('a club pays by bank transfer and gets a pending reference', async ({page}) => {
  test.setTimeout(120_000);

  await signIn(page, 'club@abcin.test', /\/club/);
  await page.goto('/club/dues');

  await expect(page.locator('h1')).toHaveText('Pay Club Dues');
  await expect(page.locator('.count')).toHaveText('Lagos Badminton Club');

  await page.getByRole('radio', {name: /Bank transfer/}).check();
  await expect(page.locator('.bank')).toContainText('Zenith Bank');

  await page.getByLabel('Amount (₦)').fill('2500');
  await expect(page.locator('.summary__total strong')).toHaveText('₦2,500.00');
  // The naira amount is converted before it leaves the page.
  await expect(page.locator('.summary .muted')).toContainText('250000 kobo');
  await page.screenshot({path: 'e2e/screenshots/26-club-dues.png', fullPage: true});

  await page.getByRole('button', {name: /^Pay ₦/}).click();

  const done = page.locator('.card--done');
  await expect(done).toBeVisible();
  await expect(done).toContainText('Transfer recorded');
  await expect(done.locator('.done__facts dd').first()).toHaveText(/^BNK-\d{4}-\d{4}$/);
  await expect(done).toContainText('₦2,500.00');
  await expect(page.locator('.toast__message', {hasText: /is pending confirmation/})).toBeVisible();

  await page.getByRole('button', {name: 'Make another payment'}).click();
  await expect(page.locator('form.checkout')).toBeVisible();
});

test('a player starts a Paystack payment, which stays pending for the webhook', async ({page}) => {
  test.setTimeout(120_000);

  await signIn(page, 'player@abcin.test', /\/player/);
  await page.goto('/player/dues');

  await expect(page.locator('h1')).toHaveText('Pay Player Dues');
  await expect(page.getByRole('radio', {name: /Paystack/})).toBeChecked();

  await page.getByLabel('Amount (₦)').fill('5000');
  await page.getByRole('button', {name: /^Pay ₦/}).click();

  const done = page.locator('.card--done');
  await expect(done).toBeVisible();
  await expect(done).toContainText('Waiting for Paystack');
  await expect(done.locator('.done__url')).toContainText('checkout.paystack.com');
  await expect(done.locator('.pill')).toHaveText('Pending');
  await page.screenshot({path: 'e2e/screenshots/27-player-dues-paystack.png', fullPage: true});
});
