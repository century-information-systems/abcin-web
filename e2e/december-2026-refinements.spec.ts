import {expect, test, type Page} from '@playwright/test';

/**
 * Verification pass for the December 2026 refinement batch:
 * - optional photo upload when a club adds/edits an exco,
 * - KPI card grids laid out as square grids (2x2) or a single horizontal row,
 * - portal headers without circular initials avatars,
 * - Super Admin payment trend chart rendered from live API data,
 * - player portal tournament detail view,
 * - redesigned landing page leadership section.
 */
const PASSWORD = 'password1';
const CLUB = 'club@abcin.test';
const PLAYER = 'demo.player@abcin.test';
const ADMIN = 'superadmin@abcin.test';

function collect(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));
  page.on('response', (res) => {
    if (res.status() >= 400 && res.url().includes('/api/v1/')) {
      problems.push(`http ${res.status()}: ${res.url()}`);
    }
  });
  return problems;
}

async function signIn(page: Page, email: string, waitFor: RegExp): Promise<void> {
  await page.goto('/auth/login');
  await page.locator('input[formcontrolname="identifier"]').fill(email);
  await page.locator('app-password-field input').fill(PASSWORD);
  await page.getByRole('button', {name: 'Sign in'}).click();
  await expect(page.locator('.login-loader')).toBeVisible({timeout: 15_000});
  await expect(page.locator('.login-loader')).toBeHidden({timeout: 30_000});
  await expect(page).toHaveURL(waitFor, {timeout: 30_000});
}

async function gridColumnCount(locator: ReturnType<Page['locator']>): Promise<number> {
  return locator.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length);
}

test('landing leadership section presents grouped leadership cards and a clear CTA', async ({page}) => {
  test.setTimeout(90_000);
  const problems = collect(page);
  await page.setViewportSize({width: 1440, height: 900});

  await page.goto('/');

  const section = page.locator('section.leadership');
  await expect(section).toBeVisible({timeout: 20_000});
  await expect(section.locator('#leadership-title')).toHaveText('Our Leadership');
  await expect(section.locator('.leadership__lede')).toContainText('Executive Committee');
  await expect(section.locator('.leadership__all')).toHaveAttribute('href', '/leadership');

  // Clean light section with a high-contrast heading (no dark-on-dark text).
  const palette = await section.evaluate((el) => ({
    background: getComputedStyle(el).backgroundColor,
    heading: getComputedStyle(el.querySelector('#leadership-title') as Element).color,
  }));
  expect(palette.background, 'leadership section background').toBe('rgb(255, 255, 255)');
  expect(palette.heading, 'leadership heading colour').toBe('rgb(17, 24, 39)');

  // Leaders are split into labelled Executive Committee / Board of Trustees grids.
  const groups = section.locator('.leadership__group');
  await expect(groups.first()).toBeVisible({timeout: 25_000});
  expect(await groups.count()).toBeGreaterThanOrEqual(1);
  await expect(section.locator('.leadership__group-head h3', {hasText: 'Executive Committee'})).toBeVisible();
  await expect(section.locator('.leadership__group-head h3', {hasText: 'Board of Trustees'})).toBeVisible();

  // Leader cards render a square photo (or pending mark), name and role in a 4-column grid.
  const cards = section.locator('.leader-card');
  await expect(cards.first()).toBeVisible({timeout: 25_000});
  expect(await cards.count()).toBeGreaterThan(0);
  await expect(cards.first().locator('.leader-card__photo')).toBeVisible();
  await expect(cards.first().locator('.leader-card__name')).not.toBeEmpty();
  await expect(cards.first().locator('.leader-card__role')).not.toBeEmpty();
  const photoBox = await cards.first().locator('.leader-card__photo').boundingBox();
  expect(Math.abs((photoBox?.width ?? 0) - (photoBox?.height ?? 0)), 'square photo frame').toBeLessThanOrEqual(2);
  expect(await gridColumnCount(section.locator('.leadership__grid').first()), 'desktop grid columns').toBe(4);

  // The old horizontal rail and its arrows are gone.
  await expect(section.locator('.leadership__nav')).toHaveCount(0);
  await expect(section.locator('.leadership__track')).toHaveCount(0);

  // The CTA opens the public leadership page.
  await section.locator('.leadership__all').click();
  await expect(page).toHaveURL(/\/leadership$/, {timeout: 30_000});

  expect(problems).toEqual([]);
});

test('super admin dashboard shows live payment trend and a 2x2 metric grid', async ({page}) => {
  test.setTimeout(120_000);
  const problems = collect(page);
  await page.setViewportSize({width: 1440, height: 900});

  await signIn(page, ADMIN, /\/admin/);

  const responsePromise = page.waitForResponse(
    (res) => res.url().includes('/api/v1/admin/dashboard') && res.status() === 200,
  );
  await page.goto('/admin/dashboard');
  const payload = await (await responsePromise).json();

  const trend = page.locator('.panel.trend .chart');
  await expect(trend).toBeVisible({timeout: 25_000});

  const points = payload.data.payment_trend as {period: string; label: string; total: number}[];
  expect(points).toHaveLength(6);
  for (const point of points) {
    expect(point.period).toMatch(/^\d{4}-\d{2}$/);
    expect(point.label.length).toBeGreaterThan(0);
    expect(typeof point.total).toBe('number');
  }

  const columns = trend.locator('.chart-column');
  await expect(columns).toHaveCount(6);
  for (let i = 0; i < points.length; i++) {
    await expect(columns.nth(i).locator('small').last()).toHaveText(points[i].label);
  }

  const total = points.reduce((sum, point) => sum + point.total, 0);
  const expectedTotal = `₦${(total / 100).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  await expect(page.locator('.panel.trend .chart-total strong')).toHaveText(expectedTotal);

  if (total > 0) {
    const heights = await columns.locator('.chart-bar').evaluateAll((els) =>
      els.map((el) => parseFloat((el as HTMLElement).style.height || '0')),
    );
    expect(heights.some((height) => height > 0)).toBe(true);
  }

  // KPI cards: four metrics in a 2x2 square grid.
  const metrics = page.locator('.metrics');
  await expect(metrics).toBeVisible();
  expect(await gridColumnCount(metrics)).toBe(2);
  const boxes = await page.locator('.metrics .metric').evaluateAll((els) =>
    els.map((el) => {
      const rect = el.getBoundingClientRect();
      return {x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width)};
    }),
  );
  expect(boxes).toHaveLength(4);
  expect(boxes[0].y).toBe(boxes[1].y);
  expect(boxes[2].y).toBeGreaterThan(boxes[0].y);
  expect(Math.abs(boxes[0].width - boxes[1].width)).toBeLessThanOrEqual(1);

  // The header no longer carries a circular initials badge.
  const header = page.locator('app-portal-header');
  await expect(header).toBeVisible();
  await expect(header.locator('.hero__logo--empty')).toHaveCount(0);
  await expect(header.locator('.hero__logo')).toHaveCount(0);

  expect(problems).toEqual([]);
});

test('payment KPIs and dashboard stats follow the square-or-horizontal grid rule', async ({page}) => {
  test.setTimeout(180_000);
  const problems = collect(page);
  await page.setViewportSize({width: 1440, height: 900});

  await signIn(page, ADMIN, /\/admin/);

  // Payments page: six KPI details cannot form a square, so they lay out as one horizontal row.
  await page.goto('/admin/payments');
  const header = page.locator('app-portal-header');
  const info = header.locator('.info');
  await expect(info).toBeVisible({timeout: 25_000});
  await expect(info).toHaveClass(/info--row/);
  await expect(info.locator('dt')).toHaveCount(6);
  const infoLayout = await info.evaluate((el) => ({
    columns: getComputedStyle(el).gridTemplateColumns.split(' ').filter(Boolean).length,
    flow: getComputedStyle(el).gridAutoFlow,
  }));
  expect(infoLayout.columns).toBe(6);
  expect(infoLayout.flow).toContain('column');
  const infoTops = await info.locator('dt').evaluateAll((els) =>
    els.map((el) => Math.round(el.getBoundingClientRect().top)),
  );
  expect(Math.max(...infoTops) - Math.min(...infoTops)).toBeLessThanOrEqual(2);
  await expect(header.locator('.hero__logo--empty')).toHaveCount(0);
  await expect(header.locator('.hero__logo')).toHaveCount(0);

  // Admin reports: four action tiles form a 2x2 square; three membership tiles sit in one row.
  await page.goto('/admin/reports');
  const actions = page.locator('.tiles--actions');
  await expect(actions).toBeVisible({timeout: 25_000});
  expect(await gridColumnCount(actions)).toBe(2);
  const membership = page.locator('.tiles--membership');
  await expect(membership).toBeVisible();
  expect(await gridColumnCount(membership)).toBe(3);
  const membershipTops = await membership.locator('.tile').evaluateAll((els) =>
    els.map((el) => Math.round(el.getBoundingClientRect().top)),
  );
  expect(new Set(membershipTops).size).toBe(1);

  // Club dashboard: four header details form a 2x2 grid and the four stat cards form a 2x2 grid.
  await page.evaluate(() => localStorage.clear());
  await signIn(page, CLUB, /\/club/);
  const clubHeader = page.locator('app-portal-header');
  const clubInfo = clubHeader.locator('.info');
  await expect(clubInfo).toBeVisible({timeout: 25_000});
  await expect(clubInfo.locator('dt')).toHaveCount(4);
  await expect(clubInfo).toHaveClass(/info--2x2/);
  expect(await gridColumnCount(clubInfo)).toBe(2);
  await expect(clubHeader.locator('.hero__logo--empty')).toHaveCount(0);

  const stats = page.locator('.stats');
  await expect(stats).toBeVisible({timeout: 25_000});
  expect(await gridColumnCount(stats)).toBe(2);
  const statBoxes = await stats.locator('.stat').evaluateAll((els) =>
    els.map((el) => {
      const rect = el.getBoundingClientRect();
      return {x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width)};
    }),
  );
  expect(statBoxes.length).toBeGreaterThanOrEqual(4);
  expect(statBoxes[0].y).toBe(statBoxes[1].y);
  expect(statBoxes[2].y).toBeGreaterThan(statBoxes[0].y);
  expect(Math.abs(statBoxes[0].width - statBoxes[1].width)).toBeLessThanOrEqual(1);

  expect(problems).toEqual([]);
});

test('club exco form offers an optional photo upload with preview and remove', async ({page}) => {
  test.setTimeout(120_000);
  const problems = collect(page);
  await page.setViewportSize({width: 1440, height: 900});

  await signIn(page, CLUB, /\/club/);
  await page.goto('/club/officials');

  const header = page.locator('app-portal-header');
  await expect(header.locator('.hero h1')).toContainText('Officials', {timeout: 25_000});
  await expect(header.locator('.hero__logo--empty')).toHaveCount(0);

  await header.locator('.hero__actions').getByRole('button', {name: 'Add official'}).click();
  const dialog = page.locator('.modal__panel[role="dialog"]');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('#official-dialog-title')).toHaveText('Add official');

  const photoField = dialog.locator('.photo-field');
  await expect(photoField).toBeVisible();
  await expect(photoField.locator('.photo-field__label')).toContainText('optional');
  const photoInput = photoField.locator('input[type="file"]');
  await expect(photoInput).toHaveAttribute('accept', /image\/png/);

  await dialog.locator('input[formControlName="name"]').fill('Playwright Exco');
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+3M9GAAAAAElFTkSuQmCC',
    'base64',
  );
  await photoInput.setInputFiles({name: 'exco.png', mimeType: 'image/png', buffer: png});

  await expect(photoField.locator('.photo-preview img')).toBeVisible();
  await expect(photoField.getByRole('button', {name: 'Remove photo'})).toBeVisible();

  await photoField.getByRole('button', {name: 'Remove photo'}).click();
  await expect(photoField.locator('.photo-preview img')).toHaveCount(0);
  await expect(photoField.getByRole('button', {name: 'Remove photo'})).toHaveCount(0);

  await dialog.getByRole('button', {name: 'Cancel'}).click();
  await expect(dialog).toBeHidden();

  expect(problems).toEqual([]);
});

test('player portal opens a tournament detail view with embedded public content', async ({page}) => {
  test.setTimeout(150_000);
  const problems = collect(page);
  await page.setViewportSize({width: 1440, height: 900});

  await signIn(page, PLAYER, /\/player$/);

  await page.locator('.topbar__quick').getByRole('link', {name: 'Tournaments', exact: true}).click();
  await expect(page).toHaveURL(/\/player\/tournaments$/, {timeout: 20_000});

  const firstCard = page.locator('.player-tour__list .cards article').first();
  await expect(firstCard).toBeVisible({timeout: 25_000});
  const tournamentName = (await firstCard.locator('h2').innerText()).trim();
  await firstCard.getByRole('link', {name: 'View tournament'}).click();

  await expect(page).toHaveURL(/\/player\/tournaments\/[^/]+$/, {timeout: 20_000});

  const header = page.locator('app-portal-header');
  await expect(header.locator('.hero h1')).toHaveText(tournamentName, {timeout: 25_000});
  await expect(header.locator('.eyebrow')).toContainText('Player portal');
  await expect(header.locator('.info')).toHaveClass(/info--2x2/);
  for (const label of ['Dates', 'Venue', 'Events', 'Entry']) {
    await expect(header.locator('.info dt', {hasText: label})).toBeVisible();
  }
  const back = header.locator('.hero__actions').getByRole('link', {name: 'Back to tournaments'});
  await expect(back).toBeVisible();

  const embedded = page.locator('.player-tour__list app-tournament-v2-page .page--embedded');
  await expect(embedded).toBeVisible({timeout: 25_000});
  await expect(embedded).toContainText('Choose your events');
  await expect(embedded.locator('.back')).toHaveCount(0);
  await expect(embedded.locator('.hero')).toHaveCount(0);
  await expect(page.locator('.topbar__quick a[href="/player/tournaments"]')).toHaveClass(/is-active/);
  await expect(page.locator('header.page-header')).toHaveCount(0);

  await back.click();
  await expect(page).toHaveURL(/\/player\/tournaments$/, {timeout: 20_000});

  expect(problems).toEqual([]);
});
