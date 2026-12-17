import {Page, expect, test} from '@playwright/test';
import {SAMPLE_UPLOAD, latestOtpFor, uniqueEmail, uniqueNin, uniquePhone} from './helpers';

const PASSWORD = 'Password123!';

/** M4 — every player registration needs these; NIN must be fresh per call. */
async function fillPlayerRequiredFields(page: Page): Promise<void> {
  await page.fill('input[formcontrolname="dateOfBirth"]', '1998-06-15');
  await page.selectOption('select[formcontrolname="gender"]', 'female');
  await page.fill('input[formcontrolname="nin"]', uniqueNin());
}

/**
 * CR-3 — passwords render through app-password-field, a custom
 * ControlValueAccessor, so formControlName sits on the host element rather
 * than on an <input>. Type into the real input inside it instead. Index 0 is
 * the password, index 1 the confirmation wherever both are on screen.
 */
function passwordBox(page: Page, index = 0) {
  return page.locator('app-password-field input').nth(index);
}

test.describe('Player registration happy path', () => {
  test('register -> otp verify -> login -> onboarding carousel -> player dashboard', async ({page}) => {
    const email = uniqueEmail('e2e.player');

    await page.goto('/auth/register?type=player');
    await expect(page.locator('.auth-tabs')).toHaveCount(0);
    await expect(page.getByRole('heading', {name: 'Create your account'})).toBeVisible();
    await page.screenshot({path: 'e2e/screenshots/01-register-player-empty.png', fullPage: true});

    await page.fill('input[formcontrolname="firstName"]', 'Jane');
    await page.fill('input[formcontrolname="lastName"]', 'Doe');
    await page.fill('input[formcontrolname="email"]', email);
    await page.fill('input[formcontrolname="phone"]', uniquePhone());
    await fillPlayerRequiredFields(page);
    // A passport photo turns the registration into multipart on the API, so
    // this is also the guard that the player's own upload still registers.
    await page.locator('input[aria-label="Upload a passport photo"]').setInputFiles(SAMPLE_UPLOAD);
    await passwordBox(page).fill(PASSWORD);
    await passwordBox(page, 1).fill(PASSWORD);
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
    await passwordBox(page).fill(PASSWORD);
    await page.screenshot({path: 'e2e/screenshots/06-login-filled.png', fullPage: true});

    await page.click('button:has-text("Sign in")');

    // A brand-new player has no club yet, so the portal lands on the FIFA-style
    // onboarding carousel before the dashboard opens.
    await page.waitForURL(/\/player\/select-club/, {timeout: 30_000});
    await expect(page.locator('.hero h1')).toHaveText('Choose your clubs', {timeout: 30_000});
    await expect(page.locator('.carousel')).toBeVisible({timeout: 30_000});
    const center = page.locator('.club-card--center');
    await expect(center).toBeVisible({timeout: 30_000});
    const primaryName = (await center.locator('.club-card__name').innerText()).trim();
    await page.screenshot({path: 'e2e/screenshots/07-player-onboarding-carousel.png', fullPage: true});

    await page.getByRole('button', {name: 'Select as primary club'}).click();
    await expect(page.locator('.picker__head h2')).toHaveText('Select an optional secondary club');
    await page.getByRole('button', {name: 'Skip secondary club'}).click();

    await expect(page.locator('.review')).toBeVisible();
    await expect(page.locator('.review__club strong')).toHaveText(primaryName);
    await expect(page.locator('.review')).toContainText('No secondary club');
    await page.screenshot({path: 'e2e/screenshots/08-player-onboarding-review.png', fullPage: true});

    await page.getByRole('button', {name: 'Continue to dashboard'}).click();
    await page.waitForURL(/\/player$/, {timeout: 30_000});
    // M4: the profile is created together with the account, so sign-in lands on
    // the real dashboard once the primary club request has been sent.
    await expect(page.locator('.hero h1')).toHaveText('Jane Doe', {timeout: 30_000});
    // The passport uploaded on the registration form is served back from the
    // public disk — the end-to-end proof that the upload persisted.
    await expect(page.locator('img.hero__logo')).toHaveAttribute('src', /\/storage\/players\//);
    await page.screenshot({path: 'e2e/screenshots/09-player-dashboard.png', fullPage: true});
  });
});

test.describe('Club registration happy path', () => {
  test('register -> otp verify -> login -> club dashboard', async ({page}) => {
    const email = uniqueEmail('e2e.club');

    // Clubs register on their own page: the API needs the club record and the
    // CAC certificate in the same multipart request as the account.
    await page.goto('/auth/register-club');
    await expect(page.locator('.auth-tabs')).toHaveCount(0);
    await expect(page.getByRole('heading', {name: 'Club Registration'})).toBeVisible();

    await page.getByLabel('Club Name').fill('Lagos Badminton Club');
    await page.getByLabel('Club Address').fill('12 Marina Road, Lagos Island');
    await page.locator('#cac-document').setInputFiles(SAMPLE_UPLOAD);
    // CR-1 — a logo is mandatory, and step one's Next button stays disabled
    // until one is picked.
    await page.locator('#club-logo').setInputFiles(SAMPLE_UPLOAD);
    await page.getByRole('button', {name: 'Next Step'}).click();

    await page.getByLabel('First name').fill('Lagos');
    await page.getByLabel('Last name').fill('Badminton Club');
    await page.getByLabel('Club email address').fill(email);
    await page.getByLabel('Phone number').fill(uniquePhone());
    await passwordBox(page).fill(PASSWORD);
    await passwordBox(page, 1).fill(PASSWORD);
    await page.getByRole('button', {name: 'Review & Finish'}).click();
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
    await passwordBox(page).fill(PASSWORD);
    await page.click('button:has-text("Sign in")');

    await page.waitForURL(/\/club/);
    // The M3 dashboard heads itself with the club that just registered.
    await expect(page.locator('h1')).toHaveText('Lagos Badminton Club', {timeout: 30_000});
    await page.screenshot({path: 'e2e/screenshots/08-club-dashboard.png', fullPage: true});
  });
});

test.describe('Registration pages offer a way back to sign in', () => {
  for (const path of ['/auth/register?type=player', '/auth/register-club']) {
    test(`${path} back arrow returns to login`, async ({page}) => {
      await page.goto(path);
      await page.getByRole('link', {name: 'Back to sign in'}).click();

      await expect(page).toHaveURL(/\/auth\/login/);
    });
  }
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
    await passwordBox(page).fill(PASSWORD);
    await passwordBox(page, 1).fill(PASSWORD);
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
      await passwordBox(page).fill(PASSWORD);
      await passwordBox(page, 1).fill(PASSWORD);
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
    await passwordBox(page).fill(PASSWORD);
    await passwordBox(page, 1).fill(PASSWORD);
    await page.click('button[type="submit"]');

    await page.waitForURL(/\/auth\/otp-verify/);
    const code = latestOtpFor(email);
    for (let i = 0; i < 6; i++) {
      await page.fill(`#otp-${i}`, code[i]);
    }
    await page.click('button:has-text("Verify OTP")');

    await page.waitForURL(/\/auth\/login/);
    await page.fill('input[formcontrolname="identifier"]', email);
    await passwordBox(page).fill('TotallyWrongPassword');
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
    await passwordBox(page).fill(PASSWORD);
    await passwordBox(page, 1).fill('SomethingElse123!');
    await passwordBox(page, 1).blur();

    await expect(page.locator('.field-error')).toHaveText('Passwords do not match.');
    await page.screenshot({path: 'e2e/screenshots/12-password-mismatch-inline.png', fullPage: true});

    // The mismatch should block submission entirely — the submit button stays
    // disabled, so there is no backend round trip.
    await expect(page.locator('button[type="submit"]')).toBeDisabled();
    await expect(page).toHaveURL(/\/auth\/register/);
  });
});
