import {expect, test} from '@playwright/test';
import {readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {SAMPLE_UPLOAD, uniqueEmail, uniquePhone} from './helpers';

/**
 * Full round trip against the real API: the club registration form creates a
 * User + Club in abcin-api (multipart), the OTP is read back out of the mail log
 * (MAIL_MAILER=log), and verifying it promotes the account to active.
 *
 * Requires abcin-api on :8010 and the web app on :4210.
 */
const LOG_FILE = join(__dirname, '..', '..', 'abcin-api', 'storage', 'logs', 'laravel.log');

/**
 * Reads the OTP out of the slice of the mail log written after `offset`, so a
 * code mailed by a test running in parallel can never be picked up.
 */
function otpCodeWrittenAfter(offset: number): string {
  const chunk = readFileSync(LOG_FILE, 'utf8').slice(offset);
  const matches = [...chunk.matchAll(/verification code is:<\/p>[\s\S]{0,80}?<h1>(\d{6})<\/h1>/g)];

  if (matches.length === 0) {
    throw new Error('No OTP code was written to the mail log after submitting the form');
  }

  return matches[matches.length - 1][1];
}

test('club registration creates a real club account and verifies the emailed OTP', async ({
  page,
}) => {
  const email = uniqueEmail('e2e.clublive');

  await page.goto('/auth/register-club');

  await page.getByLabel('Club Name').fill('Lekki Badminton Club');
  await page.getByLabel('Club Address').fill('1 Admiralty Way, Lekki, Lagos');
  await page.locator('#cac-document').setInputFiles(SAMPLE_UPLOAD);
  await page.getByRole('button', {name: 'Create Club Account'}).click();
  await page.getByRole('button', {name: 'Next Step'}).click();

  await page.getByLabel('First name').fill('Bola');
  await page.getByLabel('Last name').fill('Adeyemi');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Phone number').fill(uniquePhone());
  await page.getByLabel('Password', {exact: true}).fill('password123');
  await page.getByLabel('Confirm password').fill('password123');

  const logOffset = statSync(LOG_FILE).size;
  await page.getByRole('button', {name: 'Create Club Account'}).click();

  // The API responded 201 and the store redirected with the new user id.
  await expect(page).toHaveURL(/\/auth\/verification-sent\?userId=\d+/, {timeout: 30_000});
  const userId = Number(new URL(page.url()).searchParams.get('userId'));
  expect(userId).toBeGreaterThan(0);
  await expect(page.locator('.verify__pill')).toContainText(email);

  await page.getByRole('link', {name: /enter it now/i}).click();
  await expect(page).toHaveURL(new RegExp(`/auth/otp-verify\\?userId=${userId}`));

  const code = otpCodeWrittenAfter(logOffset);
  for (let i = 0; i < 6; i += 1) {
    await page.locator(`#otp-${i}`).fill(code[i]);
  }
  await page.getByRole('button', {name: 'Verify OTP'}).click();

  // verifyOtpSuccess redirects to the login screen.
  await expect(page).toHaveURL(/\/auth\/login/, {timeout: 30_000});
});
