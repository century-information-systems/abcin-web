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

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * Reads the OTP out of the slice of the mail log written after `offset`, so a
 * code mailed by a test running in parallel can never be picked up.
 *
 * OtpMail is queued, so there's a real gap between the form submitting and
 * the mail actually landing in the log once a queue worker picks the job
 * up — poll instead of reading once, up to 5s total.
 */
function otpCodeWrittenAfter(offset: number): string {
  // resources/views/emails/otp.blade.php renders the code inside a
  // `mail::panel` <div style="font-size: 28px; ..."> — not an <h1> (that's
  // just the email's static "Verify your ABCIN account" heading), and the
  // intro text reads "Enter this code to verify your account:", not
  // "verification code is:".
  const pattern = /font-size: 28px[\s\S]{0,200}?(\d{6})/g;

  for (let attempt = 0; attempt < 20; attempt++) {
    const chunk = readFileSync(LOG_FILE, 'utf8').slice(offset);
    const matches = [...chunk.matchAll(pattern)];

    if (matches.length > 0) {
      return matches[matches.length - 1][1];
    }

    sleepSync(250);
  }

  throw new Error(
    'No OTP code was written to the mail log after submitting the form (waited 5s) — check a queue worker (php artisan queue:work) is running.',
  );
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

/**
 * A file the API rejects must come back as a readable message on the upload
 * field (M3 DoD), not just a generic toast.
 */
test('a CAC certificate the API rejects is reported on the field', async ({page}) => {
  const email = uniqueEmail('e2e.badupload');

  await page.goto('/auth/register-club');
  await page.getByLabel('Club Name').fill('Bad Upload Badminton Club');
  await page.getByLabel('Club Address').fill('9 Marina Road, Lagos');
  // setInputFiles bypasses the input's accept filter; the .txt then fails the
  // API's mimes:pdf,jpg,jpeg,png rule for cac_document.
  await page.locator('#cac-document').setInputFiles({
    name: 'cac.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('not a certificate'),
  });
  await page.getByRole('button', {name: 'Create Club Account'}).click();
  await page.getByRole('button', {name: 'Next Step'}).click();

  await page.getByLabel('First name').fill('Ada');
  await page.getByLabel('Last name').fill('Obi');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Phone number').fill(uniquePhone());
  await page.getByLabel('Password', {exact: true}).fill('password123');
  await page.getByLabel('Confirm password').fill('password123');
  await page.getByRole('button', {name: 'Create Club Account'}).click();

  // 422 → the server's message lands on the upload, and the wizard reopens step one.
  // Scoped to .field-error: the same text also appears in the failure toast.
  await expect(
    page.locator('.field-error', {hasText: 'The CAC certificate must be a PDF, JPG or PNG file.'}),
  ).toBeVisible({timeout: 30_000});
  await expect(page.getByLabel('Club Name')).toBeVisible();
  await page.screenshot({path: 'e2e/screenshots/22-cac-rejected.png', fullPage: true});
});
