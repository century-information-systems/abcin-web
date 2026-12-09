import {expect, test, type Page} from '@playwright/test';

/**
 * M10 Tournaments & Brackets. There are no tournaments, event_registrations,
 * brackets or game_results tables in abcin-api yet, so everything here reads
 * TournamentEndpoint / BracketEndpoint / GameResultEndpoint fixtures (see the
 * TODOs in those files). Each test signs in fresh, which reloads the app and
 * rebuilds the fixture stores:
 *
 *   National Open 2027   published, single elim — 6 approved Men's Singles,
 *                        1 pending Mixed Doubles entry
 *   Lagos Junior Open    published, round robin — 4 approved Men's Singles,
 *                        3 approved / 1 rejected Women's Singles
 *   ABCIN Masters 2027   draft, double elim     — 4 approved Men's Singles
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

/** Content Manager → the tournaments list. */
async function openTournaments(page: Page): Promise<void> {
  await signIn(page, 'contentmanager@abcin.test', /\/content-manager\/rankings/);
  await page
    .getByRole('navigation', {name: 'Content manager'})
    .getByRole('link', {name: 'Tournaments'})
    .click();
  await expect(page).toHaveURL(/\/content-manager\/tournaments$/);
}

/** From the list, open that event's bracket chart. */
async function openChart(page: Page, tournamentId: number): Promise<void> {
  await page.locator(`tr[data-tournament="${tournamentId}"]`).getByRole('link', {name: 'Chart'}).click();
  await expect(page).toHaveURL(new RegExp(`/content-manager/tournaments/${tournamentId}/chart$`));
}

/** The setup panel in front of every empty chart. Manual seeding keeps a draw
 *  predictable: `random` is the default because that is how a real draw works. */
async function generate(page: Page, seeding: 'manual' | 'random' = 'manual'): Promise<void> {
  await page.getByLabel('Seeding').selectOption(seeding);
  await page.getByRole('button', {name: 'Generate draw'}).click();
}

/** Card → result panel → winner + score → save. The panel closes on success. */
async function recordResult(page: Page, card: ReturnType<Page['locator']>, score = '21-18, 21-15'): Promise<void> {
  await card.click();

  const panel = page.locator('.result');
  await expect(panel).toBeVisible();

  await panel.locator('[data-winner]').first().click();
  await panel.locator('[data-input="score"]').fill(score);
  await panel.getByRole('button', {name: 'Save result'}).click();

  await expect(panel).toHaveCount(0, {timeout: 30_000});
}

test('content manager creates an event and publishes it to the public calendar', async ({page}) => {
  test.setTimeout(150_000);

  await openTournaments(page);

  await page.getByRole('button', {name: 'New tournament'}).click();

  const dialog = page.getByRole('dialog', {name: 'New tournament'});
  await expect(dialog).toBeVisible();

  await dialog.getByLabel('Name').fill('Benin Invitational 2027');
  await dialog.getByLabel('Venue').fill('Benin · Samuel Ogbemudia Stadium');
  await dialog.getByLabel('Starts').fill('2027-09-10');
  await dialog.getByLabel('Ends').fill('2027-09-12');
  await dialog.getByLabel('Registration closes').fill('2027-09-01');
  await dialog.getByLabel('Prize pool (₦)').fill('200000');
  await dialog.getByRole('button', {name: 'Create tournament'}).click();

  await expect(
    page.locator('.toast__message', {hasText: 'Benin Invitational 2027 created'}),
  ).toBeVisible({timeout: 30_000});

  const row = page.locator('tr', {hasText: 'Benin Invitational 2027'});
  await expect(row.locator('.pill')).toHaveText('draft');
  await expect(row).toContainText('₦200,000');

  await row.getByRole('button', {name: 'Publish'}).click();
  await expect(
    page.locator('.toast__message', {hasText: 'Benin Invitational 2027 is live'}),
  ).toBeVisible({timeout: 30_000});
  await expect(row.locator('.pill')).toHaveText('published');

  // The public calendar picks it up. Navigation stays in-app because the
  // fixtures live in the endpoints' module scope; a page load would reseed them.
  // The new event is the newest, so the hero carousel leads with it.
  await page.getByRole('link', {name: 'View public site →'}).click();
  await page.getByRole('link', {name: 'View tournament'}).click();
  await expect(page).toHaveURL(/\/tournaments\/benin-invitational-2027$/);
  await expect(page.locator('h1')).toHaveText('Benin Invitational 2027');

  await page.getByRole('link', {name: '← All tournaments'}).click();
  await expect(page.locator('.event', {hasText: 'Benin Invitational 2027'})).toBeVisible({
    timeout: 30_000,
  });
});

test('a draft tournament is invisible on the public site', async ({page}) => {
  test.setTimeout(90_000);

  await page.goto('/tournaments');

  const calendar = page.locator('.list');
  await expect(calendar.locator('.event', {hasText: 'ABCIN National Open 2027'})).toBeVisible({
    timeout: 30_000,
  });
  await expect(calendar.locator('.event', {hasText: 'ABCIN Masters 2027'})).toHaveCount(0);

  // Its own pages do not resolve either — neither the event nor its draw.
  await page.goto('/tournaments/abcin-masters');
  await expect(page.locator('h1')).toHaveText('Tournament not found');

  await page.goto('/tournaments/abcin-masters/chart');
  await expect(page.locator('h1')).toHaveText('Event not found');
});

test('a six-entry single-elimination draw pads with byes and advances each winner', async ({page}) => {
  test.setTimeout(180_000);

  await openTournaments(page);
  await openChart(page, 1);

  // Six approved entries in Men's Singles: the draw is an eight-slot one.
  await expect(page.locator('.setup')).toContainText('6 approved entries in Men\'s Singles');
  await generate(page);

  const rounds = page.locator('.side[data-side="winners"] .round__title');
  await expect(rounds).toHaveText(['Quarter-finals', 'Semi-finals', 'Final'], {timeout: 30_000});

  // Seeds 1 and 2 draw the two empty slots, so two matches are byes and their
  // opponents are already through to the semi-finals.
  const firstRound = page.locator('.side[data-side="winners"] .round[data-round="winners-1"] .match');
  await expect(firstRound).toHaveCount(4);
  await expect(page.locator('.side[data-side="winners"] .match.is-bye')).toHaveCount(2);
  await expect(firstRound.nth(0)).toContainText('Bye');
  await expect(firstRound.nth(2)).toContainText('Bye');

  // Seed 4 v seed 5 is a real match; the winner must appear in the semi-finals
  // without the page being reloaded.
  const played = firstRound.nth(3);
  await expect(played).toContainText('Adeleke Okonkwo');
  await expect(played).toContainText('Emeka Nwankwo');
  await recordResult(page, played);

  const semis = page.locator('.side[data-side="winners"] .round[data-round="winners-2"]');
  await expect(semis.locator('.match')).toHaveCount(2);
  await expect(semis).toContainText('Adeleke Okonkwo');

  // The public draw is the same chart with no editing controls.
  await page.getByRole('link', {name: 'View public site →'}).click();
  await page.getByRole('link', {name: 'View tournament'}).click();
  await page.getByRole('link', {name: 'View bracket →'}).click();

  await expect(page).toHaveURL(/\/tournaments\/national-open\/chart$/);
  await expect(page.locator('h1')).toHaveText('ABCIN National Open 2027');
  await expect(page.locator('.side[data-side="winners"] .match')).toHaveCount(7);
  await expect(page.locator('.side[data-side="winners"]')).toContainText('Adeleke Okonkwo');
  await expect(page.locator('.setup')).toHaveCount(0);
  await expect(page.locator('[data-action="generate-bracket"]')).toHaveCount(0);
});

test('a round-robin group builds its schedule, standings, and seeds a knockout', async ({page}) => {
  test.setTimeout(180_000);

  await openTournaments(page);
  await openChart(page, 2);

  await expect(page.locator('.setup')).toContainText('4 approved entries in Men\'s Singles');
  await generate(page);

  const group = page.locator('.round[data-round="group-A"]');

  // The group opens on its fixtures: every pair of the four entrants plays once,
  // six matches, and the table shares the space behind the toggle rather than
  // being stacked under the same column.
  await expect(group.locator('.match')).toHaveCount(6, {timeout: 30_000});
  await expect(group.locator('.standings')).toHaveCount(0);
  await expect(page.locator('[data-action="show-fixtures"]')).toHaveClass(/is-active/);
  await expect(page.locator('[data-action="show-standings"]')).not.toHaveClass(/is-active/);

  await page.locator('[data-action="show-standings"]').click();
  await expect(group.locator('.standings tbody tr')).toHaveCount(4);
  await expect(group.locator('.standings')).toContainText('Ibrahim Sule');
  await expect(group.locator('.match')).toHaveCount(0);

  await page.locator('[data-action="show-fixtures"]').click();
  await expect(group.locator('.match')).toHaveCount(6);

  // Seed knockout is refused while the group is still being played.
  await page.getByRole('button', {name: 'Seed knockout'}).click();
  await expect(
    page.locator('.toast__message', {hasText: 'Finish every group match'}),
  ).toBeVisible({timeout: 30_000});

  for (let played = 0; played < 6; played += 1) {
    await recordResult(page, group.locator('.match').nth(played), '21-10, 21-10');
  }

  // Every first-listed player won, so the table is decided on points.
  await page.locator('[data-action="show-standings"]').click();
  const standings = group.locator('.standings tbody tr');
  await expect(standings.nth(0)).toContainText('Ibrahim Sule');
  await expect(standings.nth(0).locator('td').last()).toHaveText('9');
  await expect(standings.nth(3)).toContainText('Musa Danjuma');

  await page.getByRole('button', {name: 'Seed knockout'}).click();
  await expect(
    page.locator('.toast__message', {hasText: 'top two of every group'}),
  ).toBeVisible({timeout: 30_000});

  // The top two of the group meet in a single final.
  const knockout = page.locator('.round[data-round="winners-1"]');
  await expect(knockout.locator('.round__title')).toHaveText('Final');
  await expect(knockout.locator('.match')).toHaveCount(1);
  await expect(knockout).toContainText('Ibrahim Sule');
  await expect(knockout).toContainText('Tunde Bakare');
});

test('a recorded result can be corrected and re-entered without stranding the next round', async ({page}) => {
  test.setTimeout(180_000);

  await openTournaments(page);
  await openChart(page, 1);
  await generate(page);

  const firstRound = page.locator('.side[data-side="winners"] .round[data-round="winners-1"] .match');
  const played = firstRound.nth(3);
  const semis = page.locator('.side[data-side="winners"] .round[data-round="winners-2"]');

  await recordResult(page, played);
  await expect(semis).toContainText('Adeleke Okonkwo');

  // Reopening a scored card shows the result that was recorded, not a blank form.
  await played.click();
  const panel = page.locator('.result');
  await expect(panel.locator('[data-recorded-result]')).toBeVisible();
  await expect(panel.locator('[data-input="score"]')).toHaveCount(0);

  await panel.getByRole('button', {name: 'Correct result'}).click();
  await expect(
    page.locator('.toast__message', {hasText: 'Result cleared'}),
  ).toBeVisible({timeout: 30_000});

  // The card is playable again and the old winner has left the semi-final.
  await expect(panel.locator('[data-recorded-result]')).toHaveCount(0);
  await expect(panel.locator('[data-input="score"]')).toBeVisible();
  await expect(played).not.toContainText('21-18');
  await expect(semis).not.toContainText('Adeleke Okonkwo');

  await panel.locator('[data-winner]').first().click();
  await panel.locator('[data-input="score"]').fill('21-9, 21-9');
  await panel.getByRole('button', {name: 'Save result'}).click();
  await expect(panel).toHaveCount(0, {timeout: 30_000});

  await expect(played).toContainText('21-9, 21-9');
  await expect(semis).toContainText('Adeleke Okonkwo');
});

test('a double-elimination draw drops the losing side into the losers bracket', async ({page}) => {
  test.setTimeout(180_000);

  await openTournaments(page);
  await openChart(page, 3);

  // The Masters is a draft, so the editor resolves it but the public page would not.
  await expect(page.locator('h1')).toHaveText('ABCIN Masters 2027');
  await generate(page);

  const winners = page.locator('.side[data-side="winners"]');
  const losers = page.locator('.side[data-side="losers"]');

  await expect(winners.locator('.round__title')).toHaveText(['Semi-finals', 'Final'], {timeout: 30_000});
  await expect(page.locator('.side[data-side="grand_final"]')).toHaveCount(1);

  // Seed 1 v seed 4: the first pick wins, so Uche Nnamdi drops.
  const opener = winners.locator('.round[data-round="winners-1"] .match').first();
  await expect(opener).toContainText('Solomon Idris');
  await expect(opener).toContainText('Uche Nnamdi');
  await recordResult(page, opener);

  await expect(winners.locator('.round[data-round="winners-2"]')).toContainText('Solomon Idris');
  await expect(losers).toContainText('Uche Nnamdi');
});

test('the results log takes a standalone result and lists bracket results too', async ({page}) => {
  test.setTimeout(180_000);

  await signIn(page, 'contentmanager@abcin.test', /\/content-manager\/rankings/);
  const sidebar = page.getByRole('navigation', {name: 'Content manager'});
  await sidebar.getByRole('link', {name: 'Results'}).click();
  await expect(page).toHaveURL(/\/content-manager\/results$/);

  const rows = page.locator('.results tbody tr');
  await expect(rows).toHaveCount(6, {timeout: 30_000});
  await expect(rows.first().locator('.pill')).toHaveText('Standalone');

  // A match played outside a tracked draw. `exact` keeps "Side A" from also
  // matching the winner select, whose options read "Side A" / "Side B".
  await page.getByLabel('Side A', {exact: true}).fill('Peter Eke');
  await page.getByLabel('Side B', {exact: true}).fill('Uche Nnamdi');
  await page.getByLabel('Score', {exact: true}).fill('21-19, 21-13');
  await page.getByRole('button', {name: 'Save result'}).click();

  await expect(
    page.locator('.toast__message', {hasText: 'Peter Eke beat Uche Nnamdi'}),
  ).toBeVisible({timeout: 30_000});
  await expect(rows).toHaveCount(7);
  await expect(rows.first()).toContainText('Peter Eke');
  await expect(rows.first()).toContainText('Uche Nnamdi');

  // Scoring a bracket match logs a row of its own, marked as coming from a draw.
  await sidebar.getByRole('link', {name: 'Tournaments'}).click();
  await openChart(page, 1);
  await generate(page);
  await recordResult(
    page,
    page.locator('.side[data-side="winners"] .round[data-round="winners-1"] .match').nth(1),
  );

  await sidebar.getByRole('link', {name: 'Results'}).click();
  await expect(page.locator('.results .pill[data-source="bracket"]')).toHaveCount(1, {
    timeout: 30_000,
  });
  await expect(rows.first().locator('.pill')).toHaveText(/Bracket #/);
  await expect(rows.first()).toContainText('ABCIN National Open 2027 · Men\'s Singles');
});
