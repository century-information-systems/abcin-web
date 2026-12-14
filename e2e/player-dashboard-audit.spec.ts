import {expect, test, type Page} from '@playwright/test';

/**
 * Audit pass for the rebuilt player dashboard (top bar, no side nav).
 * Not a feature test — it drives the real page, captures desktop/tablet/mobile
 * screenshots into e2e/screenshots, and fails on layout regressions (sticky
 * bar, quick-link scroll, horizontal overflow, broken images). Console and
 * HTTP problems are collected and always printed, even when an assertion fails.
 */
// demo.player holds a primary and a secondary club; demo.newplayer holds none.
const DEMO = {email: 'demo.player@abcin.test', password: 'password1'};
const NEW_PLAYER = {email: 'demo.newplayer@abcin.test', password: 'password1'};
const OUT = 'e2e/screenshots';

async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/auth/login');
  await page.fill('input[formcontrolname="identifier"]', email);
  // The login form binds formControlName on <app-password-field> (a CVA),
  // so the selector has to reach the input inside it.
  await page.locator('app-password-field input').fill('password1');
  await page.getByRole('button', {name: 'Sign in'}).click();
  await expect(page).toHaveURL(/\/player/, {timeout: 30_000});
}

function collect(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));
  page.on('response', (res) => {
    if (res.status() >= 400) problems.push(`http ${res.status()}: ${res.url()}`);
  });
  page.on('requestfailed', (req) => problems.push(`requestfailed: ${req.url()}`));
  return problems;
}

test('player dashboard layout at 1440, 820 and 390', async ({page}) => {
  test.setTimeout(180_000);
  const problems = collect(page);

  try {
    await page.setViewportSize({width: 1440, height: 900});

    // --- Loading state ---------------------------------------------------
    // Hold the player detail call for a moment so the skeleton is on screen
    // long enough to capture; it must never show zeros or a "Pending" ID.
    await page.route('**/api/v1/players/**', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await signIn(page, DEMO.email);
    await expect(page.locator('.stat--skeleton')).toHaveCount(4);
    await expect(page.locator('.stat__code')).toHaveCount(0);
    // Nothing is actionable until the record lands — no dead buttons.
    await expect(page.locator('.hero__actions button')).toHaveCount(2);
    for (const button of await page.locator('.hero__actions button').all()) {
      await expect(button).toBeDisabled();
    }
    await page.screenshot({path: `${OUT}/pd-00-loading.png`});
    await page.unroute('**/api/v1/players/**');

    // --- Desktop ---------------------------------------------------------
    await expect(page.locator('.stat__code')).toHaveText(/^P-\d{4}-\d+$/, {timeout: 30_000});
    await expect(page.locator('.hero h1')).toHaveText('Chidi Okafor');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(600);
    await page.screenshot({path: `${OUT}/pd-01-desktop.png`, fullPage: true});

    await expect(page.locator('.stats .stat')).toHaveCount(4);
    await expect(page.locator('.topbar__brand img')).toBeVisible();
    await expect(page.locator('.topbar__quick a')).toHaveCount(4); // overview, clubs, dues, tournaments
    await expect(page.locator('.stat__link[href*="/players/"]')).toBeVisible();

    // Both dialogs open and close cleanly — by the close button and by Escape.
    const editButton = page.locator('.hero__actions').getByRole('button', {name: 'Edit details'});
    await editButton.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.screenshot({path: `${OUT}/pd-05-edit-details.png`});
    await page.locator('.modal__close').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await editButton.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Both club slots are taken, so "Request a club" must be disabled with a
    // reason — it used to open a dialog whose only options were dead.
    const requestButtons = page.getByRole('button', {name: 'Request a club'});
    await expect(requestButtons.first()).toBeDisabled();
    await expect(requestButtons.first()).toHaveAttribute('title', /already hold|transfers are closed/);

    // The transfer-window banner must not offer a request the button refuses.
    if ((await page.locator('.card--notice').count()) > 0) {
      await expect(page.locator('.card--notice')).not.toContainText('You can request');
    }

    // The bar is sticky: after scrolling it must still sit at the top.
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(400);
    const bar = await page.locator('.topbar').boundingBox();
    expect(bar, 'top bar should still be on screen after scrolling').not.toBeNull();
    expect(bar!.y).toBeLessThan(4);
    await page.screenshot({path: `${OUT}/pd-02-desktop-scrolled.png`});

    // Quick links reach their sections and clear the sticky bar. A short
    // viewport keeps the page scrolling well past #clubs, otherwise the
    // window clamps at the bottom and the section can never reach the top.
    await page.setViewportSize({width: 1440, height: 500});
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('link', {name: 'My clubs', exact: true}).click();
    await page.waitForTimeout(1200);
    const clubsTop = await page.locator('#clubs').evaluate((el) => el.getBoundingClientRect().top);
    const scrollMargin = await page
      .locator('#clubs')
      .evaluate((el) => getComputedStyle(el).scrollMarginTop);
    expect(scrollMargin, '#clubs must reserve room for the sticky bar').toBe('84px');
    expect(clubsTop, 'quick link should park #clubs just under the bar').toBeGreaterThanOrEqual(0);
    expect(clubsTop).toBeLessThan(140);

    // No horizontal scrollbar anywhere on the page.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, 'page must not scroll horizontally').toBeLessThanOrEqual(1);

    // Every rendered image actually decoded (no broken logo/avatar).
    const broken = await page.evaluate(() =>
      [...document.images]
        .filter((img) => !img.complete || img.naturalWidth === 0)
        .map((img) => img.getAttribute('src')),
    );
    expect(broken, 'images that failed to load').toEqual([]);

    // --- Tablet ----------------------------------------------------------
    await page.setViewportSize({width: 820, height: 1100});
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(500);
    await page.screenshot({path: `${OUT}/pd-03-tablet.png`, fullPage: true});
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(1);

    // --- Mobile ----------------------------------------------------------
    await page.setViewportSize({width: 390, height: 844});
    await page.waitForTimeout(500);
    await page.screenshot({path: `${OUT}/pd-04-mobile.png`, fullPage: true});
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(1);
  } finally {
    console.log('PROBLEMS:', JSON.stringify(problems, null, 2));
  }
});

test('a player with no clubs picks them from the onboarding carousel before the dashboard', async ({page}) => {
  test.setTimeout(120_000);
  const problems = collect(page);

  try {
    await page.setViewportSize({width: 1440, height: 900});
    await signIn(page, NEW_PLAYER.email);

    // A player with no live membership is held on the tree-of-clubs onboarding.
    await expect(page).toHaveURL(/\/player\/select-club$/, {timeout: 30_000});
    await expect(page.locator('.hero h1')).toHaveText('Choose your clubs', {timeout: 30_000});
    await expect(page.locator('.onboarding__step')).toHaveText('Step 1 of 3');

    const carousel = page.locator('.carousel');
    await expect(carousel).toBeVisible({timeout: 30_000});
    const center = page.locator('.club-card--center');
    await expect(center).toBeVisible({timeout: 30_000});

    const countText = (await page.locator('.carousel__count').innerText()).trim();
    const total = Number(countText.split('/')[1]?.trim() ?? '0');
    expect(total, 'onboarding needs at least two active clubs to carousel').toBeGreaterThan(1);
    await expect(page.locator('.carousel__count')).toHaveText(`1 / ${total}`);

    const firstId = await center.getAttribute('data-club-id');
    expect(firstId, 'centre club card must expose its club id').toBeTruthy();
    await page.screenshot({path: `${OUT}/pd-06-onboarding-carousel.png`, fullPage: true});

    // Next/previous arrows rotate the focused logo in the centre slot.
    await page.getByRole('button', {name: 'Next club'}).click();
    await expect(page.locator('.carousel__count')).toHaveText(`2 / ${total}`);
    await expect(center).not.toHaveAttribute('data-club-id', firstId!);
    await page.getByRole('button', {name: 'Previous club'}).click();
    await expect(page.locator('.carousel__count')).toHaveText(`1 / ${total}`);
    await expect(center).toHaveAttribute('data-club-id', firstId!);

    const primaryId = await center.getAttribute('data-club-id');
    const primaryName = (await center.locator('.club-card__name').innerText()).trim();
    await page.getByRole('button', {name: 'Select as primary club'}).click();

    // Step 2 — optional secondary club; the primary club cannot be picked twice.
    await expect(page.locator('.picker__head h2')).toHaveText('Select an optional secondary club');
    await expect(page.locator('.onboarding__step')).toHaveText('Step 2 of 3');
    const primaryCard = page.locator(`.club-card[data-club-id="${primaryId}"]`);
    await expect(primaryCard.locator('.club-card__badge')).toHaveText('Your primary club');
    await primaryCard.click();
    await expect(center).toHaveAttribute('data-club-id', primaryId!);
    await expect(page.getByRole('button', {name: 'Select as secondary club'})).toBeDisabled();
    await page.getByRole('button', {name: 'Next club'}).click();
    await expect(center).not.toHaveAttribute('data-club-id', primaryId!);

    const secondaryId = await center.getAttribute('data-club-id');
    const secondaryName = (await center.locator('.club-card__name').innerText()).trim();
    await page.getByRole('button', {name: 'Select as secondary club'}).click();

    // Step 3 — review shows both choices before anything is sent.
    await expect(page.locator('.review')).toBeVisible();
    await expect(page.locator('.onboarding__step')).toHaveText('Step 3 of 3');
    const reviewed = page.locator('.review__card .review__club strong');
    await expect(reviewed).toHaveCount(2);
    await expect(reviewed.nth(0)).toHaveText(primaryName);
    await expect(reviewed.nth(1)).toHaveText(secondaryName);
    await page.screenshot({path: `${OUT}/pd-06-onboarding-review.png`, fullPage: true});

    // Keep the shared demo player untouched: intercept the two membership POSTs
    // and make the follow-up GET /players/834 report them as pending so the
    // onboarding guard lets the dashboard open.
    const posted: {club_id: number; type: string}[] = [];
    const fakeMemberships = [
      {
        id: 99001,
        type: 'primary',
        status: 'pending',
        approved_at: null,
        rejection_reason: null,
        joined_at: null,
        dues_paid_current_period: false,
        player: {id: 834, name: 'Ada Nwosu'},
        club: {id: Number(primaryId), name: primaryName, club_code: 'CLUB-P', state: 'Lagos', dues_amount_kobo: 0, dues_cadence: 'monthly'},
      },
      {
        id: 99002,
        type: 'secondary',
        status: 'pending',
        approved_at: null,
        rejection_reason: null,
        joined_at: null,
        dues_paid_current_period: false,
        player: {id: 834, name: 'Ada Nwosu'},
        club: {id: Number(secondaryId), name: secondaryName, club_code: 'CLUB-S', state: 'Lagos', dues_amount_kobo: 0, dues_cadence: 'monthly'},
      },
    ];

    await page.route('**/api/v1/players/834/memberships', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue();
        return;
      }
      posted.push(route.request().postDataJSON());
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({message: 'Membership request submitted.', data: {}}),
      });
    });
    await page.route(/\/api\/v1\/players\/834(\?.*)?$/, async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      if (body?.data) {
        body.data.memberships = fakeMemberships;
      }
      await route.fulfill({
        status: response.status(),
        contentType: 'application/json',
        body: JSON.stringify(body),
      });
    });

    await page.getByRole('button', {name: 'Continue to dashboard'}).click();
    await expect(page).toHaveURL(/\/player$/, {timeout: 30_000});
    await expect(page.locator('.hero h1')).toHaveText('Ada Nwosu', {timeout: 30_000});

    // Both requested clubs land on the dashboard roster table.
    const rows = page.locator('.members tbody tr');
    await expect(rows).toHaveCount(2);
    await expect(rows.filter({hasText: primaryName})).toContainText('primary');
    await expect(rows.filter({hasText: secondaryName})).toContainText('secondary');
    expect(posted).toEqual([
      {club_id: Number(primaryId), type: 'primary'},
      {club_id: Number(secondaryId), type: 'secondary'},
    ]);
    await page.screenshot({path: `${OUT}/pd-06-onboarding-dashboard.png`, fullPage: true});
  } finally {
    console.log('PROBLEMS(new player):', JSON.stringify(problems, null, 2));
  }
});

test('a failed load shows a retry that recovers', async ({page}) => {
  test.setTimeout(120_000);
  const problems = collect(page);

  try {
    await page.setViewportSize({width: 1440, height: 900});
    await signIn(page, DEMO.email);
    await expect(page.locator('.hero h1')).toHaveText('Chidi Okafor', {timeout: 30_000});

    // Break only the player record call, then reload: the shell must not fall
    // back to a "Player Dashboard" / "Pending" / four-zeros page.
    await page.route('**/api/v1/players/**', (route) => route.abort('failed'));
    await page.reload();

    const errorCard = page.locator('.card--error');
    await expect(errorCard).toBeVisible({timeout: 30_000});
    await expect(errorCard).toContainText('could not load');
    await expect(page.locator('.stats .stat')).toHaveCount(0);
    await expect(page.locator('.hero h1')).toHaveCount(0);
    await page.screenshot({path: `${OUT}/pd-07-load-error.png`});

    // The retry re-runs the request — once it succeeds the page fills in.
    await page.unroute('**/api/v1/players/**');
    await errorCard.getByRole('button', {name: 'Try again'}).click();
    await expect(page.locator('.hero h1')).toHaveText('Chidi Okafor', {timeout: 30_000});
    await expect(errorCard).toHaveCount(0);
  } finally {
    // The aborted /players request is deliberate, so it isn't a problem.
    const unexpected = problems.filter((p) => !p.includes('/players/'));
    console.log('PROBLEMS(error state):', JSON.stringify(unexpected, null, 2));
  }
});
