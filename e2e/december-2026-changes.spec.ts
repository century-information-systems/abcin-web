import {expect, test, type Page} from '@playwright/test';

/**
 * Verification pass for the second December 2026 batch:
 * - white full-screen post-login loader (no gradient background),
 * - the shared dark portal header on every authenticated page, carrying that
 *   page's title, details and action buttons,
 * - the tournaments list embedded in the player portal (/player/tournaments),
 * - club members page: no sideways scroll, no Back-to-dashboard button and a
 *   full-width lede,
 * - club dashboard paid-certificate tile layout.
 */
const PASSWORD = 'password1';
const OUT = 'e2e/screenshots';
const CLUB = 'club@abcin.test';
const PLAYER = 'demo.player@abcin.test';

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

interface PageCheck {
  path: string;
  title: string | RegExp;
  /** Visible text inside the header's action slot (button, link or label). */
  actions?: string[];
  /** Extra selectors expected inside the header's action slot. */
  selectors?: string[];
  /** Selector expected inside the header's meta slot. */
  meta?: string;
  /** Whether the header renders its white details grid. */
  details?: boolean;
}

async function checkPortalPage(page: Page, check: PageCheck): Promise<void> {
  await page.goto(check.path);
  const header = page.locator('app-portal-header');
  await expect(header, `${check.path}: portal header`).toBeVisible({timeout: 25_000});

  const heading = header.locator('.hero h1');
  if (typeof check.title === 'string') {
    await expect(heading, `${check.path}: title`).toContainText(check.title, {timeout: 25_000});
  } else {
    await expect(heading, `${check.path}: title`).toHaveText(check.title, {timeout: 25_000});
  }

  // The old page-local header must be gone from every portal page.
  await expect(page.locator('header.page-header'), `${check.path}: legacy page header`).toHaveCount(0);

  if (check.actions?.length) {
    const actions = header.locator('.hero__actions');
    await expect(actions, `${check.path}: action slot`).toBeVisible();
    for (const label of check.actions) {
      await expect(
        actions.getByText(label, {exact: false}).first(),
        `${check.path}: action "${label}" in header`,
      ).toBeVisible({timeout: 20_000});
    }
  }

  for (const selector of check.selectors ?? []) {
    await expect(
      header.locator('.hero__actions').locator(selector),
      `${check.path}: ${selector} in header actions`,
    ).toBeVisible({timeout: 20_000});
  }

  if (check.meta) {
    await expect(
      header.locator(`.hero__meta ${check.meta}`),
      `${check.path}: ${check.meta} in header meta`,
    ).toBeVisible({timeout: 20_000});
  }

  if (check.details) {
    const info = header.locator('.info');
    await expect(info, `${check.path}: header details`).toBeVisible();
    expect(await info.locator('dt').count(), `${check.path}: detail pairs`).toBeGreaterThan(0);
  }
}

test('post-login full-screen loader has a pure white background, not a gradient', async ({page}) => {
  test.setTimeout(90_000);
  const problems = collect(page);
  await page.setViewportSize({width: 1440, height: 900});

  await page.goto('/auth/login');
  await page.locator('input[formcontrolname="identifier"]').fill('superadmin@abcin.test');
  await page.locator('app-password-field input').fill(PASSWORD);
  await page.getByRole('button', {name: 'Sign in'}).click();

  const loader = page.locator('.login-loader');
  await expect(loader).toBeVisible({timeout: 15_000});
  // The old bottom progress-line bar is gone; only the ringed logo stage remains.
  await expect(loader.locator('.login-loader__bar')).toHaveCount(0);
  await expect(loader.locator('.login-loader__ring')).toHaveCount(2);

  const surface = await loader.evaluate((el) => {
    const style = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    return {
      background: style.backgroundColor,
      backgroundImage: style.backgroundImage,
      position: style.position,
      width: box.width,
      height: box.height,
    };
  });
  expect(surface.background, 'loader background colour').toBe('rgb(255, 255, 255)');
  expect(surface.backgroundImage, 'loader must not paint a gradient').toBe('none');
  expect(surface.position).toBe('fixed');
  expect(Math.round(surface.width)).toBe(1440);
  expect(Math.round(surface.height)).toBe(900);
  await page.screenshot({path: `${OUT}/dec-01-white-loader.png`});

  await expect(loader).toBeHidden({timeout: 30_000});
  await expect(page).toHaveURL(/\/admin/, {timeout: 30_000});
  expect(problems).toEqual([]);
});

test('player Tournaments link opens the embedded tournaments list inside the player portal', async ({page}) => {
  test.setTimeout(120_000);
  const problems = collect(page);
  await page.setViewportSize({width: 1440, height: 900});

  await signIn(page, PLAYER, /\/player$/);

  await page.locator('.topbar__quick').getByRole('link', {name: 'Tournaments', exact: true}).click();
  await expect(page).toHaveURL(/\/player\/tournaments$/, {timeout: 20_000});

  const header = page.locator('app-portal-header');
  await expect(header.locator('.hero h1')).toHaveText('Tournaments', {timeout: 20_000});
  await expect(header.locator('.hero__lede')).toContainText('Every published ABCIN tournament');

  const info = header.locator('.info');
  await expect(info).toBeVisible();
  for (const label of ['Player ID', 'Primary club', 'Secondary club', 'Status']) {
    await expect(info.locator('dt', {hasText: label})).toBeVisible();
  }
  await expect(info).toContainText('Lagos Badminton Club');

  const actions = header.locator('.hero__actions');
  await expect(actions.getByRole('link', {name: 'Back to dashboard'})).toBeVisible();

  // The real tournaments list component is rendered inline, in embedded mode,
  // and the calendar component is not mounted on this page.
  const embedded = page.locator('.player-tour__list app-tournaments-v2-list .list--embedded');
  await expect(embedded).toBeVisible({timeout: 20_000});
  await expect(page.locator('.player-tour__list')).not.toContainText('ABCIN calendar');
  await expect(page.locator('.player-tour__list .cards article').first()).toBeVisible({timeout: 20_000});
  await expect(page.locator('app-tournament-calendar')).toHaveCount(0);
  await expect(page.locator('.topbar__quick a[href="/player/tournaments"]')).toHaveClass(/is-active/);
  await page.screenshot({path: `${OUT}/dec-02-player-tournaments.png`, fullPage: true});

  await actions.getByRole('link', {name: 'Back to dashboard'}).click();
  await expect(page).toHaveURL(/\/player$/, {timeout: 20_000});
  await expect(page.locator('.topbar__quick')).toBeVisible();

  expect(problems).toEqual([]);
});

test('shared portal header carries each page context, details and actions across the portals', async ({page}) => {
  test.setTimeout(240_000);
  const problems = collect(page);
  await page.setViewportSize({width: 1440, height: 900});

  // --- Super Admin ---------------------------------------------------------
  await signIn(page, 'superadmin@abcin.test', /\/admin/);
  const adminPages: PageCheck[] = [
    {path: '/admin/dashboard', title: /Good to see you, /, actions: ['Refresh overview']},
    {path: '/admin/clubs', title: 'Clubs Management', actions: ['Export CSV'], details: true},
    {path: '/admin/players', title: 'Players Management', actions: ['Export CSV', 'Download sample'], details: true},
    {path: '/admin/approvals', title: 'Approvals', selectors: ['select[aria-label="Queue"]'], details: true},
    {path: '/admin/payments', title: 'Payments & Transactions', actions: ['Export CSV'], details: true},
    {path: '/admin/tournaments', title: 'Tournaments', actions: ['New tournament']},
    {path: '/admin/tournament-results', title: 'Results', actions: ['Add result'], details: true},
    {path: '/admin/transfer-windows', title: 'Transfer Windows', actions: ['New window'], details: true},
    {path: '/admin/coordinators', title: 'Coordinators & Zonal Reps', actions: ['Add coordinator'], meta: '.count'},
    {path: '/admin/reports', title: 'Reports & Analytics', selectors: ['.periods'], details: true},
    {path: '/admin/audit-logs', title: 'Audit Logs', meta: '.count'},
    {path: '/admin/settings', title: 'Platform Settings', actions: ['Discard', 'Save changes']},
    {path: '/admin/users', title: 'Users & Access', meta: '.count'},
  ];
  for (const check of adminPages) {
    await checkPortalPage(page, check);
  }
  await page.goto('/admin/reports');
  await expect(page.locator('app-portal-header .hero__actions .periods')).toBeVisible();
  await page.screenshot({path: `${OUT}/dec-03-admin-reports-header.png`, fullPage: true});

  // --- Club ----------------------------------------------------------------
  await page.evaluate(() => localStorage.clear());
  await signIn(page, CLUB, /\/club/);
  const clubPages: PageCheck[] = [
    {path: '/club', title: 'Lagos Badminton Club', actions: ['Edit details'], details: true},
    {path: '/club/members', title: 'Members', actions: ['Download sample', 'Import roster', 'Add member'], details: true},
    {path: '/club/officials', title: 'Officials', actions: ['Add official'], details: true},
    {path: '/club/reports', title: 'Reports', actions: ['View payments'], details: true},
    {path: '/club/payments', title: 'Payments & Transactions', actions: ['Export CSV'], details: true},
    {path: '/club/approvals', title: 'Approvals', selectors: ['select[aria-label="Queue"]'], details: true},
  ];
  for (const check of clubPages) {
    await checkPortalPage(page, check);
  }

  // --- Coordinator ---------------------------------------------------------
  await page.evaluate(() => localStorage.clear());
  await signIn(page, 'coordinator@abcin.test', /\/coordinator/);
  await checkPortalPage(page, {path: '/coordinator/report', title: 'Zonal Report', details: true});

  // --- Technical -----------------------------------------------------------
  await page.evaluate(() => localStorage.clear());
  await signIn(page, 'technical@abcin.test', /\/technical/);
  await checkPortalPage(page, {
    path: '/technical/rankings',
    title: 'Ranking Points',
    actions: ['Record result'],
    details: true,
  });

  // --- Content Manager -----------------------------------------------------
  await page.evaluate(() => localStorage.clear());
  await signIn(page, 'contentmanager@abcin.test', /\/content-manager/);
  const contentPages: PageCheck[] = [
    {path: '/content-manager/news', title: 'News', actions: ['New Article'], details: true},
    {path: '/content-manager/gallery', title: 'Gallery', actions: ['Upload photos'], details: true},
    {path: '/content-manager/leaders', title: 'Leadership', actions: ['Add Leader'], details: true},
  ];
  for (const check of contentPages) {
    await checkPortalPage(page, check);
  }
  await page.screenshot({path: `${OUT}/dec-03-content-manager-header.png`, fullPage: true});

  expect(problems).toEqual([]);
});

test('club members page has no sideways scroll, no Back button and a wide lede', async ({page}) => {
  test.setTimeout(120_000);
  const problems = collect(page);
  await page.setViewportSize({width: 1440, height: 900});

  await signIn(page, CLUB, /\/club/);
  await page.goto('/club/members');

  const header = page.locator('app-portal-header');
  await expect(header.locator('.hero h1')).toContainText('Members', {timeout: 20_000});
  await expect(page.locator('.members tbody tr').first()).toBeVisible({timeout: 20_000});

  // The three roster actions live in the dark top container.
  const actions = header.locator('.hero__actions');
  for (const label of ['Download sample', 'Import roster', 'Add member']) {
    await expect(actions.getByText(label, {exact: false}).first(), `members action "${label}"`).toBeVisible();
  }

  // The old Back to dashboard button above the table is gone.
  await expect(page.getByRole('button', {name: /back to dashboard/i})).toHaveCount(0);
  await expect(page.getByRole('link', {name: /back to dashboard/i})).toHaveCount(0);
  await expect(page.getByText(/back to dashboard/i)).toHaveCount(0);

  // The lede spans the header at full width instead of being capped at 60ch.
  const lede = header.locator('.hero__lede');
  const ledeStyle = await lede.evaluate((el) => ({
    maxWidth: getComputedStyle(el).maxWidth,
    width: el.getBoundingClientRect().width,
  }));
  expect(ledeStyle.maxWidth, 'lede max-width').toBe('none');
  expect(ledeStyle.width, 'lede rendered width').toBeGreaterThan(800);
  const heroBox = await header.locator('.hero').boundingBox();
  const ledeBox = await lede.boundingBox();
  expect(ledeBox!.width, 'lede should fill the hero content width').toBeGreaterThan(heroBox!.width - 70);

  for (const viewport of [
    {width: 1440, height: 900},
    {width: 1024, height: 800},
    {width: 820, height: 1000},
    {width: 390, height: 844},
  ]) {
    await page.setViewportSize(viewport);
    await page.waitForTimeout(250);
    const overflow = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth - window.innerWidth,
      body: document.body.scrollWidth - window.innerWidth,
      cards: [...document.querySelectorAll('main.page .card')]
        .map((el) => Math.round(el.getBoundingClientRect().right - window.innerWidth))
        .filter((diff) => diff > 1),
    }));
    expect(overflow.document, `document sideways scroll at ${viewport.width}px`).toBeLessThanOrEqual(1);
    expect(overflow.body, `body sideways scroll at ${viewport.width}px`).toBeLessThanOrEqual(1);
    expect(overflow.cards, `cards overflowing at ${viewport.width}px`).toEqual([]);
    await page.screenshot({path: `${OUT}/dec-04-club-members-${viewport.width}.png`, fullPage: true});
  }

  expect(problems).toEqual([]);
});

test('paid certificate tile lays out its action as a clean button without overlapping', async ({page}) => {
  test.setTimeout(120_000);
  const problems = collect(page);
  await page.setViewportSize({width: 1440, height: 900});

  await signIn(page, CLUB, /\/club/);

  // Force the paid-certificate branch (the shared demo club is inside its
  // renewal grace window) without touching the database.
  await page.route(/\/api\/v1\/clubs\/1(\?.*)?$/, async (route) => {
    if (route.request().method() !== 'GET') {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    const body = await response.json();
    if (body?.data) {
      Object.assign(body.data, {
        registration_fee_paid: true,
        fee_grace_active: false,
        renewal_due_at: null,
        certificate_payment_id: 1,
        in_good_standing: true,
        standing_reason: null,
      });
    }
    await route.fulfill({
      status: response.status(),
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });

  await page.goto('/club');

  const tile = page.locator('.stats .stat').filter({has: page.locator('.stat__label', {hasText: 'Certificate'})});
  await expect(tile).toHaveCount(1, {timeout: 30_000});
  await expect(tile.locator('strong')).toHaveText('Up to date');

  const button = tile.getByRole('button', {name: 'View / download'});
  await expect(button).toBeVisible();

  const layout = await tile.evaluate((el) => {
    const btn = el.querySelector('button.stat__action') as HTMLElement;
    const strong = el.querySelector('strong') as HTMLElement;
    const tileBox = el.getBoundingClientRect();
    const buttonBox = btn.getBoundingClientRect();
    const strongBox = strong.getBoundingClientRect();
    const style = getComputedStyle(btn);
    const tileStyle = getComputedStyle(el);
    return {
      tile: {
        x: tileBox.x,
        y: tileBox.y,
        width: tileBox.width,
        height: tileBox.height,
        paddingLeft: parseFloat(tileStyle.paddingLeft),
        paddingRight: parseFloat(tileStyle.paddingRight),
      },
      button: {x: buttonBox.x, y: buttonBox.y, width: buttonBox.width, height: buttonBox.height},
      strong: {y: strongBox.y, height: strongBox.height, bottom: strongBox.bottom},
      style: {
        display: style.display,
        paddingLeft: parseFloat(style.paddingLeft),
        paddingTop: parseFloat(style.paddingTop),
        borderTopWidth: parseFloat(style.borderTopWidth),
        borderRadius: parseFloat(style.borderTopLeftRadius),
        fontWeight: parseInt(style.fontWeight, 10),
        fontSize: parseFloat(style.fontSize),
        color: style.color,
        background: style.backgroundColor,
        textDecoration: style.textDecorationLine,
      },
    };
  });

  expect(layout.style.display, 'action display').toMatch(/^(inline-)?flex$/);
  expect(layout.style.paddingLeft, 'action padding').toBeGreaterThanOrEqual(10);
  expect(layout.style.paddingTop, 'action padding').toBeGreaterThanOrEqual(6);
  expect(layout.style.borderTopWidth, 'action border').toBeGreaterThan(0);
  expect(layout.style.borderRadius, 'action radius').toBeGreaterThan(0);
  expect(layout.style.fontWeight, 'action weight').toBeGreaterThanOrEqual(700);
  expect(layout.style.textDecoration, 'action should not be an underlined link').not.toContain('underline');
  expect(layout.style.background, 'action background').not.toBe('rgba(0, 0, 0, 0)');

  expect(layout.button.height, 'action click height').toBeGreaterThanOrEqual(28);
  expect(layout.button.y, 'action sits below the value').toBeGreaterThanOrEqual(layout.strong.bottom - 1);
  expect(layout.button.x, 'action starts inside the tile padding').toBeGreaterThanOrEqual(
    layout.tile.x + layout.tile.paddingLeft - 1,
  );
  expect(layout.button.x + layout.button.width, 'action does not spill right').toBeLessThanOrEqual(
    layout.tile.x + layout.tile.width - layout.tile.paddingRight + 1,
  );
  expect(layout.button.y + layout.button.height, 'action does not spill below the tile').toBeLessThanOrEqual(
    layout.tile.y + layout.tile.height + 1,
  );

  await page.screenshot({path: `${OUT}/dec-05-certificate-paid.png`, fullPage: true});
  await page.locator('.stats').screenshot({path: `${OUT}/dec-05-certificate-stats.png`});

  expect(problems).toEqual([]);
});
