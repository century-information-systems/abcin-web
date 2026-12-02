import {expect, test} from '@playwright/test';
import {latestOtpFor, uniqueEmail} from './helpers';

const PASSWORD = 'Password123!';

test.describe('Player registration happy path', () => {
  test('register -> otp verify -> login -> player dashboard', async ({page}) => {
    const email = uniqueEmail('e2e.player');

    await page.goto('/auth/register?type=player');
    await expect(page.locator('.auth-tabs__item.active')).toHaveText('Player Registration');
    await page.screenshot({path: 'e2e/screenshots/01-register-player-empty.png', fullPage: true});

    await page.fill('input[formcontrolname="firstName"]', 'Jane');
    await page.fill('input[formcontrolname="lastName"]', 'Doe');
    await page.fill('input[formcontrolname="email"]', email);
    await page.fill('input[formcontrolname="phone"]', '+2348012345678');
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
    await expect(page.locator('h1')).toHaveText('Player Portal');
    await page.screenshot({path: 'e2e/screenshots/07-player-dashboard.png', fullPage: true});
  });
});

test.describe('Club registration happy path', () => {
  test('register -> otp verify -> login -> club dashboard', async ({page}) => {
    const email = uniqueEmail('e2e.club');

    await page.goto('/auth/register?type=club');
    await expect(page.locator('.auth-tabs__item.active')).toHaveText('Club Registration');

    await page.fill('input[formcontrolname="firstName"]', 'Lagos');
    await page.fill('input[formcontrolname="lastName"]', 'Badminton Club');
    await page.fill('input[formcontrolname="email"]', email);
    await page.fill('input[formcontrolname="phone"]', '+2348012345679');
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
    await page.fill('input[formcontrolname="password"]', PASSWORD);
    await page.click('button:has-text("Sign in")');

    await page.waitForURL(/\/club/);
    await expect(page.locator('h1')).toHaveText('Club Portal');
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
    await page.fill('input[formcontrolname="phone"]', '+2348012345680');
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

    const registerOnce = async () => {
      await page.goto('/auth/register?type=player');
      await page.fill('input[formcontrolname="firstName"]', 'Jane');
      await page.fill('input[formcontrolname="lastName"]', 'Doe');
      await page.fill('input[formcontrolname="email"]', email);
      await page.fill('input[formcontrolname="phone"]', '+2348012345681');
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
    await page.fill('input[formcontrolname="phone"]', '+2348012345682');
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
    await page.fill('input[formcontrolname="phone"]', '+2348012345683');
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
