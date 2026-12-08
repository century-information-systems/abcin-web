import {expect, test, type Page} from '@playwright/test';

/**
 * M9 Rankings. There is no rankings table in abcin-api yet, so both the portal
 * and the public page read RankingEndpoint's in-memory store (see the TODO
 * there). Every test starts from the seeded boards because a page reload
 * rebuilds that store:
 *
 *   Men's Singles   — Adeleke Okonkwo 2840, Taiwo Musa 2610, Chinedu Ibe 2455,
 *                     Emeka Nwankwo 2210, Samuel Adeyemi 1980
 *   Women's Doubles — Fatima Nwosu 2790, Aiseli Sheu 2650, Meriem Ennes Bolaji
 *                     2510, Ngozi Eze 2340, Halima Bello 2120
 *   Para-Badminton  — Ifeanyi Obi 1840, Blessing Otu 1705, Musa Danjuma 1590
 *
 * Chidi Okafor (the demo player account) is deliberately unranked everywhere.
 * Demo accounts come from DemoSeeder: `{role}@abcin.test` / `password1`.
 */
const PASSWORD = 'password1';

async function signIn(page: Page, email: string, home: RegExp): Promise<void> {
  await page.goto('/auth/login');
  await page.fill('input[formcontrolname="identifier"]', email);
  await page.fill('input[formcontrolname="password"]', PASSWORD);
  await page.getByRole('button', {name: 'Sign in'}).click();
  await expect(page).toHaveURL(home, {timeout: 30_000});
}

test('content manager re-ranks a category and the public leaderboards follow', async ({page}) => {
  test.setTimeout(120_000);

  await signIn(page, 'contentmanager@abcin.test', /\/content-manager\/rankings/);

  // The portal shell replaced M8's single placeholder page.
  const sidebar = page.getByRole('navigation', {name: 'Content manager'});
  await expect(sidebar.getByRole('link', {name: 'Rankings'})).toHaveClass(/is-active/);
  await expect(sidebar.getByRole('link', {name: 'Tournaments'})).toBeVisible();

  await expect(page.locator('h1')).toHaveText('Rankings');
  const rows = page.locator('.rankings tbody tr');
  await expect(rows).toHaveCount(5, {timeout: 30_000});

  // Second place moves up and gains points.
  await page.getByRole('button', {name: 'Move Taiwo Musa up'}).click();
  await page.getByLabel('Points for Taiwo Musa').fill('2900');
  await page.getByRole('button', {name: 'Save rankings'}).click();

  await expect(
    page.locator('.toast__message', {hasText: "Men's Singles saved"}),
  ).toBeVisible({timeout: 30_000});
  await expect(page.locator('.dirty')).toHaveCount(0);

  // The public leaderboards show the new order, points and movement. Navigation
  // is in-app on purpose: these fixtures live in the endpoint's module scope, so
  // a full page load would reseed them (the real API would not).
  await page.getByRole('link', {name: 'View public site →'}).click();
  await expect(page).toHaveURL(/\/$/);

  const card = page.locator('.rank-card', {hasText: "Men's Singles"});
  await expect(card).toContainText('Taiwo Musa');
  await expect(card).toContainText('2,900');

  await page
    .getByRole('navigation', {name: 'Primary navigation'})
    .getByRole('link', {name: 'Ranking'})
    .click();

  const head = page.locator('.board tbody tr').first();
  await expect(head).toContainText('Taiwo Musa');
  await expect(head.locator('.rank')).toHaveText('1st');
  await expect(head.locator('.points')).toHaveText('2,900');
  await expect(head.locator('.change')).toHaveText('+290');

  // Adeleke drops to second.
  await expect(page.locator('.board tbody tr').nth(1)).toContainText('Adeleke Okonkwo');
});

test('an unranked player shows as Unranked, then can be added to the table', async ({page}) => {
  test.setTimeout(120_000);

  // Public side first: the demo player has no row, so he is listed as unranked
  // rather than missing or rendered as rank 0.
  await page.goto('/ranking');
  const unranked = page.locator('.unranked__list li', {hasText: 'Chidi Okafor'});
  await expect(unranked).toBeVisible({timeout: 30_000});
  await expect(unranked.locator('.badge')).toHaveText('Unranked');

  // The Content Manager sees the same gap and can fill it.
  await signIn(page, 'contentmanager@abcin.test', /\/content-manager\/rankings/);

  const panel = page.locator('.unranked');
  await expect(panel).toContainText('Chidi Okafor');
  await panel
    .locator('li', {hasText: 'Chidi Okafor'})
    .getByRole('button', {name: 'Add to rankings'})
    .click();

  await expect(page.locator('.rankings tbody tr')).toHaveCount(6);
  await page.getByRole('button', {name: 'Save rankings'}).click();
  await expect(page.locator('.toast__message', {hasText: "Men's Singles saved"})).toBeVisible({
    timeout: 30_000,
  });

  // Last place, zero points — and no longer in the unranked list. In-app
  // navigation again, so the saved fixture survives.
  await page.getByRole('link', {name: 'View public site →'}).click();
  await page
    .getByRole('navigation', {name: 'Primary navigation'})
    .getByRole('link', {name: 'Ranking'})
    .click();

  const added = page.locator('.board tbody tr', {hasText: 'Chidi Okafor'});
  await expect(added.locator('.rank')).toHaveText('6th');
  await expect(added.locator('.points')).toHaveText('0');
  await expect(page.locator('.unranked__list li', {hasText: 'Chidi Okafor'})).toHaveCount(0);
});

test('another category is closed to a non content-manager role', async ({page}) => {
  test.setTimeout(120_000);

  await signIn(page, 'financialsecretary@abcin.test', /\/finance/);
  await page.goto('/content-manager/rankings');
  await expect(page).toHaveURL(/\/finance/, {timeout: 30_000});
});
