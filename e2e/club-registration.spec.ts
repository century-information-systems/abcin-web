import {expect, test} from '@playwright/test';
import {SAMPLE_UPLOAD, uniqueEmail, uniquePhone} from './helpers';

test('club details and a CAC certificate are required before the review step', async ({page}) => {
  await page.goto('/auth/register-club');

  await page.getByRole('button', {name: 'Create Club Account'}).click();

  await expect(page.getByText('Club name is required.')).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Review Information'})).toHaveCount(0);
});

test('club registration walks details, review and account, then lands on the verification screen', async ({
  page,
}) => {
  // Unique per run: the API really creates the user, and email/phone are
  // unique columns, so fixed values would fail on the second run.
  const email = uniqueEmail('e2e.clubreg');

  await page.goto('/auth/register-club');
  await expect(page.getByRole('heading', {name: 'Club Registration'})).toBeVisible();
  await page.screenshot({path: 'e2e/screenshots/13-club-info-empty.png', fullPage: true});

  // Step 1 — club details (the CAC upload is required by the API)
  await page.getByLabel('Club Name').fill('Lekki Badminton Club');
  await page.getByLabel('Club Address').fill('1 Admiralty Way, Lekki, Lagos');
  await page.locator('#cac-document').setInputFiles(SAMPLE_UPLOAD);
  await expect(page.locator('.upload__box.has-file')).toHaveCount(1);
  await page.screenshot({path: 'e2e/screenshots/14-club-info-filled.png', fullPage: true});
  await page.getByRole('button', {name: 'Create Club Account'}).click();

  // Step 2 — review shows what was entered
  await expect(page.getByRole('heading', {name: 'Review Information'})).toBeVisible();
  await page.screenshot({path: 'e2e/screenshots/15-club-review.png', fullPage: true});
  await expect(page.locator('.review')).toContainText('Lekki Badminton Club');
  await expect(page.locator('.review')).toContainText('1 Admiralty Way, Lekki, Lagos');
  await expect(page.locator('.review')).toContainText('africa-para-badminton-championship-2025.jpg');
  await expect(page.getByText('Not uploaded')).toBeVisible();
  await page.getByRole('button', {name: 'Next Step'}).click();

  // Step 3 — the account the club signs in with
  await page.getByLabel('First name').fill('Bola');
  await page.getByLabel('Last name').fill('Adeyemi');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Phone number').fill(uniquePhone());
  await page.getByLabel('Password', {exact: true}).fill('password123');
  await page.getByLabel('Confirm password').fill('password123');
  await page.getByRole('button', {name: 'Create Club Account'}).click();

  // Hand-off to the verification screen (real multipart API call, so allow for
  // a slow round trip) and on to the code entry step.
  await expect(page).toHaveURL(/\/auth\/verification-sent\?userId=\d+/, {timeout: 30_000});
  await expect(page.getByRole('heading', {name: 'Verification Code Sent'})).toBeVisible();
  await expect(page.locator('.verify__pill')).toContainText(email);
  await page.screenshot({path: 'e2e/screenshots/16-verification-sent.png', fullPage: true});

  const userId = Number(new URL(page.url()).searchParams.get('userId'));
  await page.getByRole('link', {name: /enter it now/i}).click();
  await expect(page).toHaveURL(new RegExp(`/auth/otp-verify\\?userId=${userId}`));
});

test('review step can be sent back to the club details form', async ({page}) => {
  await page.goto('/auth/register-club');
  await page.getByLabel('Club Name').fill('Ikeja Rackets');
  await page.getByLabel('Club Address').fill('2 Allen Avenue, Ikeja');
  await page.locator('#cac-document').setInputFiles(SAMPLE_UPLOAD);
  await page.getByRole('button', {name: 'Create Club Account'}).click();

  await page.getByRole('button', {name: 'Previous'}).click();

  await expect(page.getByLabel('Club Name')).toHaveValue('Ikeja Rackets');
  await expect(page.getByLabel('Club Address')).toHaveValue('2 Allen Avenue, Ikeja');
});

test('cancelling the club form returns to the login screen', async ({page}) => {
  await page.goto('/auth/register-club');

  await page.getByRole('button', {name: 'Cancel'}).click();

  await expect(page).toHaveURL(/\/auth\/login$/);
});
