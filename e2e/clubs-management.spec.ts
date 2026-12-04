import {expect, test, type Page} from '@playwright/test';

const PASSWORD = 'password1';

/**
 * Clubs Management is the Super Admin / Secretary queue behind GET /clubs.
 * These accounts come from DemoSeeder (`php artisan db:seed`), the same dev
 * fixtures the project documents for local work — they are not creatable
 * through the public API.
 */
async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/auth/login');
  await page.fill('input[formcontrolname="identifier"]', email);
  await page.fill('input[formcontrolname="password"]', PASSWORD);
  await page.getByRole('button', {name: 'Sign in'}).click();
}

/** Runs a server-side search and waits for the GET /clubs response it triggers. */
async function search(page: Page, term: string): Promise<void> {
  await page.getByLabel('Search clubs').fill(term);
  const response = page.waitForResponse(
    (res) => /\/api\/v1\/clubs(\?|$)/.test(res.url()) && res.request().method() === 'GET',
  );
  await page.getByRole('button', {name: 'Search'}).click();
  await response;
}

test('super admin lists every club, can search them and change a status', async ({page}) => {
  test.setTimeout(120_000);

  await signIn(page, 'superadmin@abcin.test');
  await expect(page).toHaveURL(/\/admin\/clubs/, {timeout: 30_000});
  await expect(page.locator('h1')).toHaveText('Clubs Management');

  const rows = page.locator('.clubs tbody tr');
  // The loading placeholder is also a <tr>, so wait for a real club cell.
  await expect(page.locator('.clubs tbody tr .club-name').first()).toBeVisible({timeout: 30_000});
  expect(await rows.count()).toBeGreaterThan(0);
  await page.screenshot({path: 'e2e/screenshots/19-clubs-management.png', fullPage: true});

  // Status is the only mutation a Super Admin can make here; leave the club in
  // the state the test found it (suspend → reinstate) when it is active.
  const firstRow = rows.first();
  const clubName = (await firstRow.locator('.club-name').textContent())?.trim() ?? '';
  // textContent, not innerText: the pill is uppercased by CSS.
  const status = (await firstRow.locator('.pill').textContent())?.trim().toLowerCase() ?? '';

  if (status === 'active') {
    await firstRow.getByRole('button', {name: 'Suspend'}).click();
    await expect(firstRow.locator('.pill')).toHaveText('suspended');
    await page.screenshot({path: 'e2e/screenshots/20-club-suspended.png', fullPage: true});

    await firstRow.getByRole('button', {name: 'Reinstate'}).click();
    await expect(firstRow.locator('.pill')).toHaveText('active');
  } else {
    await firstRow.getByRole('button', {name: /Approve|Reinstate/}).click();
    await expect(firstRow.locator('.pill')).toHaveText('active');
  }

  // Search is server-side (GET /clubs?search=…), so every row it returns has to
  // match the club name used as the term.
  await search(page, clubName);
  await expect
    .poll(
      async () => {
        const texts = await rows.allInnerTexts();

        return texts.length > 0 && texts.every((text) => text.includes(clubName));
      },
      {timeout: 30_000},
    )
    .toBe(true);
});

test('secretary sees the club queue read-only', async ({page}) => {
  test.setTimeout(120_000);

  await signIn(page, 'secretary@abcin.test');
  await expect(page).toHaveURL(/\/secretary\/clubs/, {timeout: 30_000});
  await expect(page.locator('h1')).toHaveText('Clubs Management');

  await expect(page.locator('.clubs tbody tr .club-name').first()).toBeVisible({timeout: 30_000});
  await expect(page.getByRole('button', {name: 'View'}).first()).toBeVisible();
  await expect(page.getByRole('button', {name: /Suspend|Approve|Reinstate/})).toHaveCount(0);
});

test('super admin can open a club, its officials and its certificate', async ({page}) => {
  test.setTimeout(120_000);

  await signIn(page, 'superadmin@abcin.test');
  await expect(page).toHaveURL(/\/admin\/clubs/, {timeout: 30_000});
  await expect(page.locator('.clubs tbody tr .club-name').first()).toBeVisible({timeout: 30_000});

  const firstRow = page.locator('.clubs tbody tr').first();
  const clubName = (await firstRow.locator('.club-name').textContent())?.trim() ?? '';
  await firstRow.getByRole('button', {name: 'View'}).click();

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('h2')).toHaveText(clubName);
  await expect(dialog.locator('.detail')).toContainText('Address');

  // GET /clubs/{club} is what adds the officials, so wait for a real row.
  await expect(dialog.locator('.officials tbody tr').first()).toBeVisible({timeout: 30_000});

  const certificate = dialog.locator('.detail div', {hasText: 'CAC certificate'}).locator('dd');
  await expect(certificate).toHaveText(/On file|Not uploaded/);

  if ((await certificate.textContent())?.trim() === 'On file') {
    await dialog.getByRole('button', {name: 'View CAC certificate'}).click();
    // Images render inline; a PDF is offered as a download link instead.
    await expect(dialog.locator('.detail__cac, a[download]').first()).toBeVisible({timeout: 30_000});
  }

  await page.screenshot({path: 'e2e/screenshots/21-club-detail.png', fullPage: true});

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});
