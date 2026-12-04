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

export function latestOtpFor(email: string): string {
  const log = readFileSync(LOG_FILE, 'utf8');
  // The M3 mail is a Markdown template, so allow a generous window between the
  // To:/Subject: headers and the code itself.
  const pattern = new RegExp(
    `To: ${escapeForRegex(email)}\\s*\\r?\\nSubject: Your ABCIN verification code[\\s\\S]{0,3000}?<h1>(\\d{6})</h1>`,
    'g',
  );
  const matches = [...log.matchAll(pattern)];

  if (matches.length === 0) {
    throw new Error(`No OTP found for ${email} — check the backend created the user and sent one.`);
  }

  return matches[matches.length - 1][1];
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
