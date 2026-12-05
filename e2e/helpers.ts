import {readFileSync} from 'node:fs';
import {join} from 'node:path';

/**
 * Test-only helper.
 *
 * Mail is on the `log` driver in local dev (there is no real inbox to read), so
 * the OTP is written into the API's log. The database is no use here either:
 * otps.code stores a bcrypt hash, not the six digits a user types.
 *
 * The log path is resolved from the repo root so it works on any machine, and
 * there is no dependency on the sqlite3 CLI.
 */
const LOG_FILE = join(__dirname, '..', '..', 'abcin-api', 'storage', 'logs', 'laravel.log');

function escapeForRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function sleepSync(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

export function latestOtpFor(email: string): string {
  // resources/views/emails/otp.blade.php renders the code inside a
  // `mail::panel` <div style="font-size: 28px; ..."> — not an <h1> (that tag
  // is just the email's static "Verify your ABCIN account" heading). Match
  // on the panel's distinctive font-size instead.
  const pattern = new RegExp(
    `To: ${escapeForRegex(email)}\\s*\\r?\\nSubject: Your ABCIN verification code[\\s\\S]{0,20000}?font-size: 28px[\\s\\S]{0,200}?(\\d{6})`,
    'g',
  );

  // OtpMail is queued (App\Mail\OtpMail implements ShouldQueue), so there's
  // a real gap between the register/login call returning and the mail
  // actually landing in the log — a queue worker has to pick the job up
  // first. Poll instead of reading once, up to 5s total.
  for (let attempt = 0; attempt < 20; attempt++) {
    const log = readFileSync(LOG_FILE, 'utf8');
    const matches = [...log.matchAll(pattern)];

    if (matches.length > 0) {
      return matches[matches.length - 1][1];
    }

    sleepSync(250);
  }

  throw new Error(
    `No OTP found for ${email} after waiting 5s — check the backend created the user, sent one, and a queue worker (php artisan queue:work) is running.`,
  );
}

/**
 * A real JPEG from public/ to stand in for a CAC certificate in upload tests:
 * the API validates uploads with `mimes:`, so the bytes have to be genuine.
 */
export const SAMPLE_UPLOAD = join(
  __dirname,
  '..',
  'public',
  'images',
  'news',
  'africa-para-badminton-championship-2025.jpg',
);

export function uniqueEmail(prefix: string): string {
  return `${prefix}.${Date.now()}.${Math.floor(Math.random() * 1000)}@example.com`;
}

/**
 * users.phone is unique in the real API, so a hard-coded number can only ever be
 * registered by the first run of a test. Each call returns a fresh, plausible
 * Nigerian mobile number.
 */
export function uniquePhone(): string {
  return `+23480${`${Date.now()}${Math.floor(Math.random() * 100)}`.slice(-8)}`;
}

/**
 * players.nin is unique in the real API (M4), so a hard-coded number can only
 * ever be registered by the first run of a test. Each call returns a fresh
 * 11-digit number.
 */
export function uniqueNin(): string {
  return `${Date.now()}${Math.floor(Math.random() * 100)}`.slice(-11).padStart(11, '0');
}
