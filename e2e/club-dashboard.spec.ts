import {expect, test} from '@playwright/test';
import {SAMPLE_UPLOAD, latestOtpFor, uniqueEmail, uniquePhone} from './helpers';

const PASSWORD = 'Password123!';

/**
 * Full club lifecycle against the real API: register (multipart) -> OTP ->
 * login -> the wired dashboard (club from GET /auth/me, details, stats and the
 * roster from /clubs/{id}) -> add, rename and remove a member.
 *
 * Self-contained on purpose: the club it drives is created by the test, so it
 * never depends on seeded demo data.
 */
test('a newly registered club sees its own record and can manage its roster', async ({page}) => {
  test.setTimeout(180_000);

  const stamp = Date.now().toString().slice(-6);
  const email = uniqueEmail('e2e.dashboard');
  const clubName = `E2E Racquets ${stamp}`;
  const memberName = `Ada Obi ${stamp}`;
  const renamedMember = `Adaeze Obi ${stamp}`;

  // ---- Register the club -------------------------------------------------
  await page.goto('/auth/register-club');
  await page.getByLabel('Club Name').fill(clubName);
  await page.getByLabel('Club Address').fill('4 Test Close, Lekki, Lagos');
  await page.locator('#cac-document').setInputFiles(SAMPLE_UPLOAD);
  await page.getByRole('button', {name: 'Create Club Account'}).click();
  await page.getByRole('button', {name: 'Next Step'}).click();

  await page.getByLabel('First name').fill('Bola');
  await page.getByLabel('Last name').fill('Adeyemi');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Phone number').fill(uniquePhone());
  await page.getByLabel('Password', {exact: true}).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByRole('button', {name: 'Create Club Account'}).click();

  await expect(page).toHaveURL(/\/auth\/verification-sent\?userId=\d+/, {timeout: 30_000});
  await page.getByRole('link', {name: /enter it now/i}).click();
  await expect(page).toHaveURL(/\/auth\/otp-verify/);

  const code = latestOtpFor(email);
  for (let i = 0; i < 6; i += 1) {
    await page.locator(`#otp-${i}`).fill(code[i]);
  }
  await page.getByRole('button', {name: 'Verify OTP'}).click();
  await expect(page).toHaveURL(/\/auth\/login/, {timeout: 30_000});

  // ---- Sign in and load the dashboard ------------------------------------
  await page.fill('input[formcontrolname="identifier"]', email);
  await page.fill('input[formcontrolname="password"]', PASSWORD);
  await page.getByRole('button', {name: 'Sign in'}).click();

  await expect(page).toHaveURL(/\/club/, {timeout: 30_000});
  await expect(page.locator('h1')).toHaveText(clubName, {timeout: 30_000});

  // The header is the API's club record, not a fixture.
  await expect(page.locator('.hero .tag')).toHaveText(/^[A-Z]{2,4}-\d{3,4}$/);
  await expect(page.locator('.hero .pill')).toHaveText('pending');
  await expect(page.locator('.info dd').first()).not.toBeEmpty();

  // A brand-new club starts with an empty roster: GET /clubs/{id}/stats.
  await expect(page.locator('.stat').nth(0).locator('strong')).toHaveText('0');
  await expect(page.locator('.stat').nth(1).locator('strong')).toHaveText('0');
  await expect(page.getByText('No members yet — add the first player to get started.')).toBeVisible();
  await page.screenshot({path: 'e2e/screenshots/17-club-dashboard-empty.png', fullPage: true});

  // ---- Add a member ------------------------------------------------------
  await page.getByRole('button', {name: 'Add member'}).first().click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Full name').fill(memberName);
  await dialog.getByRole('button', {name: 'Add member'}).click();

  await expect(page.locator('.toast--success', {hasText: 'Member added.'})).toBeVisible();
  const row = page.locator('.members tbody tr', {hasText: stamp});
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('pending');
  await expect(row.locator('.mono')).not.toBeEmpty();

  // The pending tile follows the roster.
  await expect(page.locator('.stat').nth(1).locator('strong')).toHaveText('1');
  await page.screenshot({path: 'e2e/screenshots/18-club-dashboard-member.png', fullPage: true});

  // ---- Rename that member ------------------------------------------------
  await row.getByRole('button', {name: 'Edit'}).click();
  await dialog.getByLabel('Full name').fill(renamedMember);
  await dialog.getByRole('button', {name: 'Save changes'}).click();

  await expect(page.locator('.toast--success', {hasText: 'Member updated.'})).toBeVisible();
  await expect(page.locator('.members tbody tr', {hasText: renamedMember})).toHaveCount(1);
  await expect(page.locator('.members tbody tr', {hasText: `Ada Obi ${stamp}`})).toHaveCount(0);

  // ---- Remove that member ------------------------------------------------
  await page
    .locator('.members tbody tr', {hasText: renamedMember})
    .getByRole('button', {name: 'Remove'})
    .click();

  await expect(page.locator('.toast--success', {hasText: 'Member removed.'})).toBeVisible();
  await expect(page.locator('.members tbody tr', {hasText: stamp})).toHaveCount(0);
  await expect(page.locator('.stat').nth(0).locator('strong')).toHaveText('0');
  await expect(page.locator('.stat').nth(1).locator('strong')).toHaveText('0');
});
