import {expect, test, type Page} from '@playwright/test';

/**
 * M4 Players & dual-club membership. abcin-api has no players table yet, so the
 * profile, memberships and stats come from PlayerEndpoint's fixture (see the
 * TODO there). What is *not* simulated is the cross-module wiring: the rank and
 * points tiles read the same M9 board as /ranking, and the match counts come
 * from the M10c result book.
 *
 * The demo player is deliberately unranked on every board (see rankings.spec),
 * so his Rank tile must read "Unranked" here too — if it ever shows a number,
 * these two modules have drifted apart.
 *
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

test('the player dashboard shows the profile, the result book and the same unranked board state', async ({page}) => {
  test.setTimeout(120_000);

  await signIn(page, 'player@abcin.test', /\/player/);

  await expect(page.locator('[data-profile] h1')).toHaveText('Chidi Okafor', {timeout: 30_000});
  await expect(page.locator('[data-profile] .tag')).toHaveText('P-2026-016');
  await expect(page.locator('[data-profile] .pill[data-status]')).toHaveText('active');

  // Two results in the M10c book name him, and he won both.
  await expect(page.locator('[data-tile="matches"] strong')).toHaveText('2');
  await expect(page.locator('[data-tile="wins"] strong')).toHaveText('2');

  // M9 leaves the demo player unranked in every category, so no zeros allowed.
  await expect(page.locator('[data-tile="rank"] strong')).toHaveText('Unranked');
  await expect(page.locator('[data-tile="points"] strong')).toHaveText('—');
  await expect(page.locator('.boards__row')).toHaveCount(3);
  await expect(page.locator('.boards__row .muted')).toHaveCount(3);

  // Club affiliations: primary approved, no second club on file.
  const primary = page.locator('[data-affiliation="primary"]');
  await expect(primary).toContainText('Lagos Badminton Club');
  await expect(primary.locator('.pill')).toHaveText('approved');
  await expect(page.locator('[data-affiliation="none"]')).toContainText('No second club');

  await expect(page.locator('.events li')).not.toHaveCount(0);

  await page.screenshot({path: 'e2e/screenshots/29-player-dashboard.png', fullPage: true});
});

test('the wizard refuses the same club twice, then saves a second club as pending', async ({page}) => {
  test.setTimeout(180_000);

  await signIn(page, 'player@abcin.test', /\/player/);
  await page.goto('/player/register');

  // Step 1 arrives pre-filled from the existing player record.
  await expect(page.locator('[data-input="name"]')).toHaveValue('Chidi Okafor', {timeout: 30_000});
  await page.getByRole('button', {name: 'Continue'}).click();

  // Step 2 — the dual club step.
  await expect(page.locator('[data-dual-club-explainer]')).toBeVisible();
  const primarySelect = page.locator('[data-input="primary_club_id"]');
  const secondarySelect = page.locator('[data-input="secondary_club_id"]');
  await expect(primarySelect.locator('option')).not.toHaveCount(1);

  const primaryIndex = await primarySelect.evaluate((el: HTMLSelectElement) => el.selectedIndex);
  expect(primaryIndex).toBeGreaterThan(0);

  // Pick the very same club and the step refuses to advance.
  await secondarySelect.selectOption({index: primaryIndex});
  await expect(page.locator('[data-dual-club-error]')).toBeVisible();
  await page.getByRole('button', {name: 'Continue'}).click();
  await expect(page.locator('[data-dual-club-explainer]')).toBeVisible();

  // A genuinely different club clears it.
  await secondarySelect.selectOption({index: primaryIndex === 1 ? 2 : 1});
  await expect(page.locator('[data-dual-club-error]')).toHaveCount(0);
  await page.getByRole('button', {name: 'Continue'}).click();

  // Step 3 — category.
  await page.locator('[data-input="active"]').check();
  await page.getByRole('button', {name: 'Continue'}).click();

  // Step 4 — events (optional, but the chips come from the published draws).
  const chips = page.locator('.chip[data-event]');
  if ((await chips.count()) > 0) {
    await chips.first().click();
  }
  await page.getByRole('button', {name: 'Continue'}).click();

  // Step 5 — additional.
  await page.locator('[data-input="emergency_contact"]').fill('+2348020000000');
  await page.getByRole('button', {name: 'Continue'}).click();

  // Step 6 — review, then submit.
  await expect(page.locator('[data-review-primary]')).toHaveText('Lagos Badminton Club');
  await page.locator('[data-action="submit"]').click();

  await expect(page).toHaveURL(/\/player$/, {timeout: 30_000});
  await expect(
    page.locator('.toast__message', {hasText: 'Registration submitted'}),
  ).toBeVisible();

  // Both memberships come back pending, which is the module's DoD sentence.
  const primary = page.locator('[data-affiliation="primary"]');
  await expect(primary).toContainText('Lagos Badminton Club');
  await expect(primary.locator('.pill')).toHaveText('pending');
  await expect(page.locator('[data-affiliation="secondary"] .pill')).toHaveText('pending');
});

test('the admin player list filters, pages and opens the same record as a drawer', async ({page}) => {
  test.setTimeout(120_000);

  await signIn(page, 'superadmin@abcin.test', /\/admin\/clubs/);
  await page
    .getByRole('navigation', {name: 'Administration'})
    .getByRole('link', {name: 'Players', exact: true})
    .click();

  await expect(page.locator('h1')).toHaveText('Players');
  await expect(page.locator('[data-total]')).toHaveText('16 players', {timeout: 30_000});
  await expect(page.locator('[data-player]')).toHaveCount(12);
  await expect(page.locator('.pager')).toContainText('Page 1 of 2');

  await page.fill('input[aria-label="Search players"]', 'Chidi');
  await page.getByRole('button', {name: 'Apply filters'}).click();
  await expect(page.locator('[data-player]')).toHaveCount(1);
  await expect(page.locator('[data-player]')).toContainText('Chidi Okafor');

  await page.getByRole('button', {name: 'Reset'}).click();
  await expect(page.locator('[data-player]')).toHaveCount(12);

  await page.selectOption('select[aria-label="Filter by status"]', 'pending');
  await page.getByRole('button', {name: 'Apply filters'}).click();
  await expect(page.locator('[data-player]')).toHaveCount(3);
  await expect(page.locator('[data-total]')).toHaveText('3 players');

  // Emeka Nwankwo (id 4) is 4th on the Men's Singles board, so the drawer has to
  // show that row rather than an empty rankings list.
  await page.locator('[data-action="view-4"]').click();
  const drawer = page.locator('[data-player-detail]');
  await expect(drawer).toBeVisible();
  await expect(drawer.locator('h2')).toHaveText('Emeka Nwankwo');
  await expect(drawer.locator('[data-membership="primary"]')).toContainText('Abuja Racquets');
  await expect(drawer.locator('[data-board="1"]')).toContainText('4th · 2210 pts');

  // The NIN is masked everywhere it leaves the API.
  await expect(drawer.locator('.detail .mono')).toContainText('•');

  await page.screenshot({path: 'e2e/screenshots/30-admin-players.png', fullPage: true});
});
