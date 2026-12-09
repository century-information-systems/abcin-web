import {Page, expect, test} from '@playwright/test';
import {SAMPLE_UPLOAD, latestOtpFor, uniqueEmail, uniqueNin, uniquePhone} from './helpers';

const PASSWORD = 'Password123!';

/** M4 — every player registration needs these; NIN must be fresh per call. */
async function fillPlayerRequiredFields(page: Page): Promise<void> {
  await page.fill('input[formcontrolname="dateOfBirth"]', '1998-06-15');
  await page.selectOption('select[formcontrolname="gender"]', 'female');
  await page.fill('input[formcontrolname="nin"]', uniqueNin());
}

test.describe('Player registration happy path', () => {
  test('register -> otp verify -> login -> player dashboard', async ({page}) => {
    const email = uniqueEmail('e2e.player');

    await page.goto('/auth/register?type=player');
    await expect(page.locator('.auth-tabs__item.active')).toHaveText('Player Registration');
    await page.screenshot({path: 'e2e/screenshots/01-register-player-empty.png', fullPage: true});

    await page.fill('input[formcontrolname="firstName"]', 'Jane');
    await page.fill('input[formcontrolname="lastName"]', 'Doe');
    await page.fill('input[formcontrolname="email"]', email);
    await page.fill('input[formcontrolname="phone"]', uniquePhone());
    await fillPlayerRequiredFields(page);
    await page.fill('input[formcontrolname="password"]', PASSWORD);
    await page.fill('input[formcontrolname="password_confirmation"]', PASSWORD);
    await page.screenshot({path: 'e2e/screenshots/02-register-player-filled.png', fullPage: true});

    await page.click('button[type="submit"]');

    await page.waitForURL(/\/auth\/otp-verify/);
    await page.screenshot({path: 'e2e/screenshots/03-otp-verify-empty.png', fullPage: true});

    const code = latestOtpFor(email);
    for (let i = 0; i < 6; i++) {
      await page.fill(`#otp-${i}`, code[i]);
    }
    await page.screenshot({path: 'e2e/screenshots/04-otp-verify-filled.png', fullPage: true});

    await page.click('button:has-text("Verify OTP")');

    await page.waitForURL(/\/auth\/login/);
    await page.screenshot({path: 'e2e/screenshots/05-login-after-verify.png', fullPage: true});

    await page.fill('input[formcontrolname="identifier"]', email);
    await page.fill('input[formcontrolname="password"]', PASSWORD);
    await page.screenshot({path: 'e2e/screenshots/06-login-filled.png', fullPage: true});

    await page.click('button:has-text("Sign in")');

    await page.waitForURL(/\/player/);
    // M4: the account exists but no player profile has been submitted yet, so
    // the portal opens on the registration call to action rather than a
    // dashboard full of dashes.
    await expect(page.locator('[data-empty-state] h1')).toHaveText('Finish your registration', {
      timeout: 30_000,
    });
    await expect(page.locator('[data-action="start-registration"]')).toBeVisible();
    await page.screenshot({path: 'e2e/screenshots/07-player-dashboard.png', fullPage: true});
  });
});

test.describe('Club registration happy path', () => {
  test('register -> otp verify -> login -> club dashboard', async ({page}) => {
    const email = uniqueEmail('e2e.club');

    // Clubs register on their own page: the API needs the club record and the
    // CAC certificate in the same multipart request as the account.
    await page.goto('/auth/register-club');
    await expect(page.locator('.auth-tabs__item.active')).toHaveText('Club Registration');

    await page.getByLabel('Club Name').fill('Lagos Badminton Club');
    await page.getByLabel('Club Address').fill('12 Marina Road, Lagos Island');
    await page.locator('#cac-document').setInputFiles(SAMPLE_UPLOAD);
    await page.getByRole('button', {name: 'Create Club Account'}).click();
    await page.getByRole('button', {name: 'Next Step'}).click();

    await page.getByLabel('First name').fill('Lagos');
    await page.getByLabel('Last name').fill('Badminton Club');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Phone number').fill(uniquePhone());
    await page.getByLabel('Password', {exact: true}).fill(PASSWORD);
    await page.getByLabel('Confirm password').fill(PASSWORD);
    await page.getByRole('button', {name: 'Create Club Account'}).click();

    // Verification screen, then the code entry form behind it.
    await page.waitForURL(/\/auth\/verification-sent/);
    await page.getByRole('link', {name: /enter it now/i}).click();
    await page.waitForURL(/\/auth\/otp-verify/);

    const code = latestOtpFor(email);
    for (let i = 0; i < 6; i++) {
      await page.fill(`#otp-${i}`, code[i]);
    }
    await page.click('button:has-text("Verify OTP")');

    await page.waitForURL(/\/auth\/login/);
    await page.fill('input[formcontrolname="identifier"]', email);
    await page.fill('input[formcontrolname="password"]', PASSWORD);
    await page.click('button:has-text("Sign in")');

    await page.waitForURL(/\/club/);
    // The M3 dashboard heads itself with the club that just registered.
    await expect(page.locator('h1')).toHaveText('Lagos Badminton Club', {timeout: 30_000});
    await page.screenshot({path: 'e2e/screenshots/08-club-dashboard.png', fullPage: true});
  });
});

test.describe('Error paths surface a visible toast', () => {
  test('wrong OTP code shows an error toast', async ({page}) => {
    const email = uniqueEmail('e2e.wrongotp');

    await page.goto('/auth/register?type=player');
    await page.fill('input[formcontrolname="firstName"]', 'Jane');
    await page.fill('input[formcontrolname="lastName"]', 'Doe');
    await page.fill('input[formcontrolname="email"]', email);
    await page.fill('input[formcontrolname="phone"]', uniquePhone());
    await fillPlayerRequiredFields(page);
    await page.fill('input[formcontrolname="password"]', PASSWORD);
    await page.fill('input[formcontrolname="password_confirmation"]', PASSWORD);
    await page.click('button[type="submit"]');

    await page.waitForURL(/\/auth\/otp-verify/);
    for (let i = 0; i < 6; i++) {
      await page.fill(`#otp-${i}`, '9');
    }
    await page.click('button:has-text("Verify OTP")');

    await expect(page.locator('.toast--error')).toBeVisible();
    await page.screenshot({path: 'e2e/screenshots/09-wrong-otp-toast.png', fullPage: true});
  });

  test('duplicate email on register shows an error toast', async ({page}) => {
    const email = uniqueEmail('e2e.dupe');
    // Both attempts submit identical details, so this has to stay stable across
    // the two calls — the API should reject the second on the duplicate email.
    const phone = uniquePhone();

    const registerOnce = async () => {
      await page.goto('/auth/register?type=player');
      await page.fill('input[formcontrolname="firstName"]', 'Jane');
      await page.fill('input[formcontrolname="lastName"]', 'Doe');
      await page.fill('input[formcontrolname="email"]', email);
      await page.fill('input[formcontrolname="phone"]', phone);
      await fillPlayerRequiredFields(page);
      await page.fill('input[formcontrolname="password"]', PASSWORD);
      await page.fill('input[formcontrolname="password_confirmation"]', PASSWORD);
      await page.click('button[type="submit"]');
    };

    await registerOnce();
    await page.waitForURL(/\/auth\/otp-verify/);

    await registerOnce();

    await expect(page.locator('.toast--error')).toBeVisible();
    await page.screenshot({path: 'e2e/screenshots/10-duplicate-email-toast.png', fullPage: true});
  });

  test('wrong password on login shows an error toast', async ({page}) => {
    const email = uniqueEmail('e2e.wrongpw');

    await page.goto('/auth/register?type=player');
    await page.fill('input[formcontrolname="firstName"]', 'Jane');
    await page.fill('input[formcontrolname="lastName"]', 'Doe');
    await page.fill('input[formcontrolname="email"]', email);
    await page.fill('input[formcontrolname="phone"]', uniquePhone());
    await fillPlayerRequiredFields(page);
    await page.fill('input[formcontrolname="password"]', PASSWORD);
    await page.fill('input[formcontrolname="password_confirmation"]', PASSWORD);
    await page.click('button[type="submit"]');

    await page.waitForURL(/\/auth\/otp-verify/);
    const code = latestOtpFor(email);
    for (let i = 0; i < 6; i++) {
      await page.fill(`#otp-${i}`, code[i]);
    }
    await page.click('button:has-text("Verify OTP")');

    await page.waitForURL(/\/auth\/login/);
    await page.fill('input[formcontrolname="identifier"]', email);
    await page.fill('input[formcontrolname="password"]', 'TotallyWrongPassword');
    await page.click('button:has-text("Sign in")');

    await expect(page.locator('.toast--error')).toBeVisible();
    await page.screenshot({path: 'e2e/screenshots/11-wrong-login-toast.png', fullPage: true});
  });

  test('mismatched confirm-password shows an inline validation error, not a submit', async ({page}) => {
    await page.goto('/auth/register?type=player');
    await page.fill('input[formcontrolname="firstName"]', 'Jane');
    await page.fill('input[formcontrolname="lastName"]', 'Doe');
    await page.fill('input[formcontrolname="email"]', uniqueEmail('e2e.mismatch'));
    await page.fill('input[formcontrolname="phone"]', uniquePhone());
    await fillPlayerRequiredFields(page);
    await page.fill('input[formcontrolname="password"]', PASSWORD);
    await page.fill('input[formcontrolname="password_confirmation"]', 'SomethingElse123!');
    await page.locator('input[formcontrolname="password_confirmation"]').blur();

    await expect(page.locator('.field-error')).toHaveText('Passwords do not match.');
    await page.screenshot({path: 'e2e/screenshots/12-password-mismatch-inline.png', fullPage: true});

    // The mismatch should block submission entirely — no backend round trip.
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/auth\/register/);
  });
});
