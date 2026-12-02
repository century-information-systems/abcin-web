import {execFileSync} from 'node:child_process';

// Test-only helper: mail is on the `log` driver in local dev (no real
// inbox to read), so we read the OTP straight out of the API's SQLite
// DB instead of trying to parse a log file or add a test-only endpoint
// to production code.
const DB_PATH =
  '/Users/macuser/Documents/Century InformationSystems/ABCIN/abcin-api/database/database.sqlite';

export function latestOtpFor(email: string): string {
  const sql = `SELECT o.code FROM otps o JOIN users u ON u.id = o.user_id WHERE u.email = '${email}' ORDER BY o.id DESC LIMIT 1;`;
  const out = execFileSync('sqlite3', [DB_PATH, sql]).toString().trim();

  if (!out) {
    throw new Error(`No OTP found for ${email} — check the backend created the user and sent one.`);
  }

  return out;
}

export function uniqueEmail(prefix: string): string {
  return `${prefix}.${Date.now()}.${Math.floor(Math.random() * 1000)}@example.com`;
}
