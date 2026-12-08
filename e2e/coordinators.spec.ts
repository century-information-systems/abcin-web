import {expect, test, type Page} from '@playwright/test';

/**
 * M6 Coordinators & Zonal Reps — a Super Admin only screen.
 *
 * abcin-api has no coordinators table yet, so CoordinatorEndpoint still serves
 * an in-memory fixture of six coordinators (see the TODO there). The store is
 * module scope, which means it survives route changes but resets on a reload —
 * exactly the behaviour the DoD is about: every change below has to show up in
 * the list with no reload.
 */
const PASSWORD = 'password1';

async function signInAsSuperAdmin(page: Page): Promise<void> {
  await page.goto('/auth/login');
  await page.fill('input[formcontrolname="identifier"]', 'superadmin@abcin.test');
  await page.fill('input[formcontrolname="password"]', PASSWORD);
  await page.getByRole('button', {name: 'Sign in'}).click();
  // The store redirects by role: super_admin lands on /admin/clubs.
  await expect(page).toHaveURL(/\/admin\/clubs/, {timeout: 30_000});
}

async function openDirectory(page: Page): Promise<void> {
  await page.goto('/admin/coordinators');
  await expect(page.locator('h1')).toHaveText('Coordinators & Zonal Reps');
  await expect(page.locator('.coordinator').first()).toBeVisible({timeout: 30_000});
}

test('super admin adds, edits, messages and removes a coordinator without a reload', async ({
  page,
}) => {
  test.setTimeout(120_000);

  await signInAsSuperAdmin(page);
  await openDirectory(page);

  const cards = page.locator('.coordinator');
  const initialCount = await cards.count();
  expect(initialCount).toBeGreaterThan(0);
  await expect(page.locator('.count')).toHaveText(`${initialCount} listed`);
  await page.screenshot({path: 'e2e/screenshots/23-coordinators.png', fullPage: true});

  // A value on window only survives if nothing reloads the document — this is
  // the stand-in for "the list reflects it without a page reload".
  await page.evaluate(() => {
    (window as unknown as Record<string, unknown>)['m6Marker'] = 'no-reload';
  });

  // ---------- Add ----------
  await page.getByRole('button', {name: 'Add coordinator'}).click();
  const form = page.getByRole('dialog', {name: 'Add coordinator'});
  await expect(form).toBeVisible();

  await form.getByLabel('Full name').fill('Ngozi Adeyemi');
  // Selected by control name: the Role label's own option text ("State
  // Coordinator") otherwise makes getByLabel('State') ambiguous.
  await form.locator('select[formcontrolname="role"]').selectOption('State Coordinator');
  await form.locator('select[formcontrolname="zone"]').selectOption('South East');
  await form.locator('select[formcontrolname="state"]').selectOption('Anambra');
  await form.getByLabel('Email').fill('ngozi.adeyemi@abcin.org');
  await form.getByLabel('Phone').fill('+2348051234567');
  await form.getByLabel('Bio').fill('Runs the Anambra school league.');
  await form.getByRole('button', {name: 'Save coordinator'}).click();

  await expect(page.getByRole('dialog')).toHaveCount(0);
  const added = page.locator('.coordinator', {hasText: 'Ngozi Adeyemi'});
  await expect(added).toBeVisible();
  await expect(cards).toHaveCount(initialCount + 1);
  await expect(page.locator('.count')).toHaveText(`${initialCount + 1} listed`);
  await expect(page.locator('.toast__message', {hasText: 'Ngozi Adeyemi added.'})).toBeVisible();

  // ---------- Edit ----------
  await added.getByRole('button', {name: 'Edit'}).click();
  const editForm = page.getByRole('dialog', {name: 'Edit coordinator'});
  await expect(editForm).toBeVisible();
  await expect(editForm.getByLabel('Full name')).toHaveValue('Ngozi Adeyemi');
  await expect(editForm.locator('select[formcontrolname="state"]')).toHaveValue('Anambra');

  await editForm.getByLabel('Full name').fill('Ngozi Adeyemi-Obi');
  await editForm.getByRole('button', {name: 'Save coordinator'}).click();

  const renamed = page.locator('.coordinator', {hasText: 'Ngozi Adeyemi-Obi'});
  await expect(renamed).toBeVisible();
  await expect(renamed.getByRole('heading', {name: 'Ngozi Adeyemi-Obi'})).toBeVisible();
  await expect(cards).toHaveCount(initialCount + 1);
  await expect(
    page.locator('.toast__message', {hasText: 'Ngozi Adeyemi-Obi updated.'}),
  ).toBeVisible();

  // ---------- Contact ----------
  await renamed.getByRole('button', {name: 'Contact'}).click();
  const contactForm = page.getByRole('dialog', {name: 'Message Ngozi Adeyemi-Obi'});
  await expect(contactForm).toBeVisible();
  await expect(contactForm).toContainText('Sent to ngozi.adeyemi@abcin.org.');

  await contactForm.getByLabel('Subject').fill('Zone meeting');
  await contactForm
    .getByLabel('Message')
    .fill('Please confirm the South East cluster meeting for 12 December.');
  await contactForm.getByRole('button', {name: 'Send message'}).click();

  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(
    page.locator('.toast__message', {hasText: 'Message queued to Ngozi Adeyemi-Obi.'}),
  ).toBeVisible();

  // ---------- Delete ----------
  await renamed.getByRole('button', {name: 'Delete'}).click();
  const confirm = page.getByRole('dialog', {name: 'Remove Ngozi Adeyemi-Obi?'});
  await expect(confirm).toBeVisible();
  await expect(confirm).toContainText('State Coordinator for Anambra');
  await confirm.getByRole('button', {name: 'Remove coordinator'}).click();

  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(cards).toHaveCount(initialCount);
  await expect(page.locator('.count')).toHaveText(`${initialCount} listed`);
  await expect(page.locator('.coordinator', {hasText: 'Ngozi Adeyemi-Obi'})).toHaveCount(0);
  await expect(
    page.locator('.toast__message', {hasText: 'Ngozi Adeyemi-Obi removed.'}),
  ).toBeVisible();

  expect(
    await page.evaluate(() => (window as unknown as Record<string, unknown>)['m6Marker']),
  ).toBe('no-reload');
});

test('the zone filter and the search box narrow the directory', async ({page}) => {
  test.setTimeout(120_000);

  await signInAsSuperAdmin(page);
  await openDirectory(page);

  const cards = page.locator('.coordinator');

  await page.getByLabel('Filter by zone').selectOption('South West');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Funmi Adebayo');
  await expect(page.locator('.count')).toHaveText('1 listed');

  await page.getByRole('button', {name: 'Reset'}).click();
  await expect(cards).toHaveCount(6);

  await page.getByLabel('Search coordinators').fill('Kaduna');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Amina Yusuf');
  await page.screenshot({path: 'e2e/screenshots/24-coordinators-search.png', fullPage: true});
});

test('the directory stays closed to other roles', async ({page}) => {
  test.setTimeout(120_000);

  await page.goto('/auth/login');
  await page.fill('input[formcontrolname="identifier"]', 'secretary@abcin.test');
  await page.fill('input[formcontrolname="password"]', PASSWORD);
  await page.getByRole('button', {name: 'Sign in'}).click();
  await expect(page).toHaveURL(/\/secretary\/clubs/, {timeout: 30_000});

  // superAdminRouteGuard sends the wrong role to its own home rather than
  // rendering the directory or bouncing it to the login screen.
  await page.goto('/admin/coordinators');
  await expect(page).toHaveURL(/\/secretary\/clubs/, {timeout: 30_000});
  await expect(page.locator('h1')).toHaveText('Clubs Management');
  await expect(page.locator('.coordinator')).toHaveCount(0);
});

test('a coordinator the directory does not hold is rejected on the form, not as a toast', async ({
  page,
}) => {
  test.setTimeout(120_000);

  await signInAsSuperAdmin(page);
  await openDirectory(page);

  await page.getByRole('button', {name: 'Add coordinator'}).click();
  const form = page.getByRole('dialog', {name: 'Add coordinator'});

  // Email is already Amina Yusuf's, so the fixture store refuses the save.
  // (abcin-api's M6 branch does not enforce uniqueness yet — see the TODO in
  // CoordinatorEndpoint — so this guard is the frontend's own.)
  await form.getByLabel('Full name').fill('Amina Yusuf');
  await form.locator('select[formcontrolname="role"]').selectOption('Zonal Rep');
  await form.locator('select[formcontrolname="zone"]').selectOption('North West');
  await form.locator('select[formcontrolname="state"]').selectOption('Kaduna');
  await form.getByLabel('Email').fill('amina.yusuf@abcin.org');
  await form.getByLabel('Phone').fill('+2348031234567');
  await form.getByRole('button', {name: 'Save coordinator'}).click();

  await expect(form.getByRole('alert')).toHaveText(
    'Another coordinator already uses that email address.',
  );
  await expect(form).toBeVisible();
  await expect(page.locator('.coordinator')).toHaveCount(6);
});
