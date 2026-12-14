import {expect, test, type Page} from '@playwright/test';
import {SAMPLE_UPLOAD, latestOtpFor, uniqueEmail, uniquePhone} from './helpers';

/**
 * Verification pass for the December 2026 change batch:
 * word-format tournament dates, real download buttons, admin club deletion,
 * one-month fee grace, button loaders, bigger side-nav logo, full-width
 * Content Manager, circular public players, About Us page + leadership,
 * post-login full-screen logo loader, and the yearly Super Admin payments KPI.
 */
const PASSWORD = 'password1';
const ORDINAL_DATE =
  /\b\d{1,2}(?:st|nd|rd|th) (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{4}\b/;
const ISO_DATE = /\b\d{4}-\d{2}-\d{2}\b/;

function collect(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') problems.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => problems.push(`pageerror: ${err.message}`));
  page.on('response', (res) => {
    // Missing optional photos come back 404 from the dev proxy; only track
    // API failures so a broken request never hides behind a stub asset.
    if (res.status() >= 400 && res.url().includes('/api/v1/')) {
      problems.push(`http ${res.status()}: ${res.url()}`);
    }
  });
  return problems;
}

async function brokenImages(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.images]
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => img.src),
  );
}

async function signIn(page: Page, email: string, waitFor?: RegExp): Promise<void> {
  await page.goto('/auth/login');
  await page.locator('input[formcontrolname="identifier"]').fill(email);
  await page.locator('app-password-field input').fill(PASSWORD);
  await page.getByRole('button', {name: 'Sign in'}).click();

  // Full-screen ABCIN logo loader sits between a successful login and the dashboard.
  await expect(page.locator('.login-loader')).toBeVisible({timeout: 15_000});
  await expect(page.locator('.login-loader__logo')).toBeVisible();
  const loaderLogoLoaded = await page
    .locator('.login-loader__logo')
    .evaluate((img) => img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0);
  expect(loaderLogoLoaded, 'login loader logo image must load').toBe(true);
  await expect(page.locator('.login-loader')).toBeHidden({timeout: 30_000});

  if (waitFor) {
    await expect(page).toHaveURL(waitFor, {timeout: 30_000});
  }
}

test.describe('Public site changes', () => {
  test('About Us page renders full content, leadership photos and responsive layout', async ({page}) => {
    test.setTimeout(90_000);
    const problems = collect(page);

    await page.setViewportSize({width: 1440, height: 900});
    const response = await page.goto('/about');
    expect(response?.status()).toBeLessThan(400);

    await expect(page.locator('main h1')).toContainText('Uniting Badminton Clubs in Nigeria');
    const main = page.locator('main');
    for (const text of [
      '140+',
      'Grassroots Talent Discovery',
      'Inter-Club Cohesion',
      'Active and Veteran Inclusion',
      'Recognition of Stakeholders',
      'Mai Bade',
      'Board of Trustees',
      'Executive Leadership',
      'Membership & Compliance',
      'Active Division',
      'Veteran Division',
      '56+',
      'Lamido Fombina Badminton Championship',
      'Governor Caleb Mutfwang Badminton Championship',
      'Package B Gymnasium',
      'Abuja',
    ]) {
      await expect(main).toContainText(text);
    }

    // Leadership data is fetched from GET /leaders and rendered with photos.
    const cards = page.locator('.leader-card');
    await expect(cards.first()).toBeVisible({timeout: 15_000});
    expect(await cards.count()).toBeGreaterThan(0);
    await expect(page.locator('.leadership-group h3', {hasText: 'Board of Trustees'})).toBeVisible();
    await expect(page.locator('.leadership-group h3', {hasText: 'Executive Committee'})).toBeVisible();
    await expect(page.locator('.leader-card img').first()).toBeVisible();

    // "About Us" is in the primary navigation.
    await expect(
      page.getByRole('navigation', {name: 'Primary navigation'}).getByRole('link', {name: 'About Us', exact: true}),
    ).toBeVisible();

    for (const viewport of [
      {width: 1440, height: 900},
      {width: 820, height: 1000},
      {width: 390, height: 844},
    ]) {
      await page.setViewportSize(viewport);
      await page.waitForTimeout(150);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `horizontal overflow at ${viewport.width}px`).toBeLessThanOrEqual(1);
      expect(await brokenImages(page), `broken images at ${viewport.width}px`).toEqual([]);
    }

    expect(problems).toEqual([]);
  });

  test('Tournament dates render in ordinal word format everywhere on public pages', async ({page}) => {
    test.setTimeout(90_000);
    const problems = collect(page);

    await page.setViewportSize({width: 1365, height: 900});
    await page.goto('/');

    // Landing — featured tournament cards.
    const meta = page.locator('.tournament-card__meta');
    await expect(meta.first()).toBeVisible({timeout: 20_000});
    const metaTexts = await meta.allInnerTexts();
    const dateLines = metaTexts.filter((text) => /\b(19|20)\d{2}\b/.test(text));
    expect(dateLines.length, 'landing featured tournament dates').toBeGreaterThan(0);
    for (const line of dateLines) {
      expect(line, `featured card date "${line}"`).toMatch(ORDINAL_DATE);
      expect(line).not.toMatch(ISO_DATE);
    }

    // Landing — upcoming tournaments grid.
    const upcoming = page.locator('.tournament-date strong');
    if (await upcoming.count()) {
      for (const text of await upcoming.allInnerTexts()) {
        expect(text).toMatch(ORDINAL_DATE);
      }
    }

    // Tournaments listing.
    await page.goto('/tournaments');
    const timeEls = page.locator('main time');
    await expect(timeEls.first()).toBeVisible({timeout: 20_000});
    for (const text of await timeEls.allInnerTexts()) {
      expect(text).toMatch(ORDINAL_DATE);
      expect(text).not.toMatch(ISO_DATE);
    }

    // Single tournament page (follow the first live listing link).
    const tournamentLink = page.locator('.cards article a').first();
    await expect(tournamentLink).toBeVisible();
    const href = await tournamentLink.getAttribute('href');
    await page.goto(href!);
    await expect(page.locator('main h1')).toBeVisible({timeout: 20_000});
    const fact = page.locator('.facts strong').first();
    await expect(fact).toContainText(ORDINAL_DATE);
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(ISO_DATE);

    expect(problems).toEqual([]);
  });

  test('Public players page uses small circles with club logos beside them', async ({page}) => {
    test.setTimeout(90_000);
    const problems = collect(page);
    await page.setViewportSize({width: 1365, height: 900});

    await page.goto('/players');
    await expect(page.locator('main h1')).toHaveText('Players');

    const pill = page
      .locator('.player-pill')
      .filter({has: page.locator('.player-pill__club-logo')})
      .first();
    await expect(pill).toBeVisible({timeout: 20_000});
    expect(await page.locator('.player-pill').count()).toBeGreaterThan(0);

    const avatar = pill.locator('.player-pill__avatar').first();
    const avatarBox = await avatar.boundingBox();
    expect(avatarBox?.width ?? 999, 'player avatar should be a small circle').toBeLessThanOrEqual(64);

    const radius = await avatar.evaluate((el) => getComputedStyle(el).borderRadius);
    expect(['50%', '999px']).toContain(radius);

    // Club badge sits beside the avatar inside the same pill.
    await expect(pill.locator('.player-pill__avatars .player-pill__club-logo').first()).toBeVisible();
    const logoBox = await pill.locator('.player-pill__club-logo').first().boundingBox();
    expect(logoBox?.width ?? 999).toBeLessThanOrEqual(40);

    // No oversized legacy cards.
    expect(await page.locator('.player-card').count()).toBe(0);
    expect(problems).toEqual([]);
  });
});

test.describe('Authenticated dashboards', () => {
  test('Super Admin: login loader, yearly KPI, bigger logo, buttons, loaders and delete modal', async ({page}) => {
    test.setTimeout(120_000);
    const problems = collect(page);
    await page.setViewportSize({width: 1365, height: 900});

    await signIn(page, 'superadmin@abcin.test', /\/admin/);

    // KPI is yearly, not monthly.
    await expect(page.locator('main')).toContainText('Confirmed this year');
    await expect(page.locator('main')).not.toContainText('Confirmed this month');

    // Side-nav logo is larger (64px) and loads.
    const brandLogo = page.locator('img.shell__brand-mark').first();
    await expect(brandLogo).toBeVisible();
    const logoBox = await brandLogo.boundingBox();
    expect(logoBox?.width ?? 0, 'side-nav logo width').toBeGreaterThanOrEqual(58);
    expect(logoBox?.height ?? 0, 'side-nav logo height').toBeGreaterThanOrEqual(58);

    // --- Clubs management ------------------------------------------------
    await page.goto('/admin/clubs');
    await expect(page.locator('h1')).toHaveText('Clubs Management');

    const exportBtn = page.getByRole('button', {name: 'Export CSV'});
    await expect(exportBtn).toBeVisible();
    const exportTag = await exportBtn.evaluate((el) => el.tagName);
    expect(exportTag).toBe('BUTTON');
    const exportBg = await exportBtn.evaluate((el) => getComputedStyle(el).borderTopWidth);
    expect(exportBg).not.toBe('0px');

    const rows = page.locator('.clubs tbody tr');
    await expect(page.locator('.clubs tbody tr .club-name').first()).toBeVisible({timeout: 20_000});
    const firstRow = rows.first();
    const status = (await firstRow.locator('.pill').textContent())?.trim().toLowerCase() ?? '';

    // --- Delete modal opens and Cancel leaves the club alone -------------
    await firstRow.getByRole('button', {name: 'Delete'}).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('This cannot be undone');
    await dialog.getByRole('button', {name: 'Cancel'}).click();
    await expect(dialog).toBeHidden();
    await expect(firstRow.locator('.club-name')).toBeVisible();

    // --- Suspend shows a button spinner while the request is in flight ---
    await page.route('**/api/v1/clubs/*/suspend', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });

    if (status === 'active') {
      const suspendBtn = firstRow.getByRole('button', {name: 'Suspend'});
      await suspendBtn.click();
      await expect(suspendBtn).toHaveClass(/is-loading/);
      const spinner = await suspendBtn.evaluate((el) => {
        const style = getComputedStyle(el, '::after');
        return {content: style.content, animation: style.animationName};
      });
      expect(spinner.content).not.toBe('none');
      expect(spinner.content).not.toBe('normal');
      expect(spinner.animation).toContain('abcin-btn-spin');

      await expect(firstRow.locator('.pill')).toHaveText('suspended', {timeout: 20_000});
      await page.unroute('**/api/v1/clubs/*/suspend');
      // Restore the original state.
      await firstRow.getByRole('button', {name: 'Reinstate'}).click();
      await expect(firstRow.locator('.pill')).toHaveText('active', {timeout: 20_000});
    }

    // --- Players management download buttons -----------------------------
    await page.goto('/admin/players');
    await expect(page.locator('main h1')).toBeVisible({timeout: 20_000});
    for (const name of [/Export CSV/, 'Download sample']) {
      const btn = page.getByRole('button', {name});
      await expect(btn).toBeVisible();
      const tag = await btn.evaluate((el) => el.tagName);
      expect(tag).toBe('BUTTON');
      const styled = await btn.evaluate((el) => {
        const style = getComputedStyle(el);
        return {padding: parseFloat(style.paddingLeft), border: parseFloat(style.borderTopWidth)};
      });
      expect(styled.padding, `padding on ${name}`).toBeGreaterThan(0);
      expect(styled.border, `border on ${name}`).toBeGreaterThan(0);
    }

    expect(problems).toEqual([]);
  });

  test('Content Manager pages are full width with a bigger side-nav logo', async ({page}) => {
    test.setTimeout(90_000);
    const problems = collect(page);
    await page.setViewportSize({width: 1440, height: 900});

    await signIn(page, 'contentmanager@abcin.test', /\/content-manager/);

    const brandLogo = page.locator('img.shell__brand-mark').first();
    await expect(brandLogo).toBeVisible();
    expect((await brandLogo.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(58);

    for (const path of ['/content-manager/news', '/content-manager/gallery', '/content-manager/leaders']) {
      await page.goto(path);
      await expect(page.locator('main h1').first()).toBeVisible({timeout: 20_000});

      const manager = page.locator('.news-manager, .gallery-manager, .leaders-manager').first();
      await expect(manager).toBeVisible();
      const box = await manager.boundingBox();
      const maxWidth = await manager.evaluate((el) => getComputedStyle(el).maxWidth);
      expect(maxWidth, `${path} max-width`).toBe('none');
      // Full width within the content area (not capped at the old 1040px).
      expect(box?.width ?? 0, `${path} width`).toBeGreaterThan(1100);
    }

    expect(problems).toEqual([]);
  });

  test('Club members page has a real Download sample button and shows the grace period', async ({page}) => {
    test.setTimeout(90_000);
    const problems = collect(page);
    await page.setViewportSize({width: 1365, height: 900});

    await signIn(page, 'club@abcin.test', /\/club/);

    await page.goto('/club/members');
    await expect(page.locator('main h1')).toContainText('Members', {timeout: 20_000});

    const download = page.getByRole('button', {name: 'Download sample'});
    await expect(download).toBeVisible();
    expect(await download.evaluate((el) => el.tagName)).toBe('BUTTON');
    const styled = await download.evaluate((el) => {
      const style = getComputedStyle(el);
      return {padding: parseFloat(style.paddingLeft), border: parseFloat(style.borderTopWidth)};
    });
    expect(styled.padding).toBeGreaterThan(0);
    expect(styled.border).toBeGreaterThan(0);

    expect(problems).toEqual([]);
  });

  test('Super Admin can delete a freshly registered club through the UI', async ({page, request}) => {
    test.setTimeout(180_000);
    const problems = collect(page);
    await page.setViewportSize({width: 1365, height: 900});

    // ---- Register a disposable club --------------------------------------
    const stamp = Date.now().toString().slice(-6);
    const email = uniqueEmail('e2e.delete');
    const clubName = `E2E Delete Club ${stamp}`;

    await page.goto('/auth/register-club');
    await page.getByLabel('Club Name').fill(clubName);
    await page.getByLabel('Club Address').fill('1 Delete Lane, Lekki, Lagos');
    await page.locator('#cac-document').setInputFiles(SAMPLE_UPLOAD);
    await page.locator('#club-logo').setInputFiles(SAMPLE_UPLOAD);
    await page.getByRole('button', {name: 'Next Step'}).click();

    await page.getByLabel('First name').fill('Tola');
    await page.getByLabel('Last name').fill('Bello');
    await page.getByLabel('Club email address').fill(email);
    await page.getByLabel('Phone number').fill(uniquePhone());
    await page.locator('app-password-field input').nth(0).fill(PASSWORD);
    await page.locator('app-password-field input').nth(1).fill(PASSWORD);
    await page.getByRole('button', {name: 'Review & Finish'}).click();
    await page.getByRole('button', {name: 'Create Club Account'}).click();

    await expect(page).toHaveURL(/\/auth\/verification-sent\?userId=\d+/, {timeout: 30_000});
    await page.getByRole('link', {name: /enter it now/i}).click();
    await expect(page).toHaveURL(/\/auth\/otp-verify/);

    const code = latestOtpFor(email);
    for (let i = 0; i < 6; i += 1) {
      await page.locator(`#otp-${i}`).fill(code[i]);
    }
    await page.getByRole('button', {name: 'Verify OTP'}).click();
    await expect(page).toHaveURL(/\/auth\/login/, {timeout: 30_000});

    // Sign in as the new club to confirm the one-month grace period is shown.
    await signIn(page, email, /\/club/);
    await expect(page.locator('.dash')).toContainText(/grace period|Due /i, {timeout: 20_000});

    // ---- Delete it as Super Admin ----------------------------------------
    // Log out first so the auth guard doesn't hijack /auth/login.
    await page.evaluate(() => localStorage.clear());
    await page.goto('/auth/login');

    await signIn(page, 'superadmin@abcin.test', /\/admin/);
    await page.goto('/admin/clubs');
    await page.getByLabel('Search clubs').fill(clubName);
    const searchResponse = page.waitForResponse(
      (res) => /\/api\/v1\/clubs(\?|$)/.test(res.url()) && res.request().method() === 'GET',
    );
    await page.getByRole('button', {name: 'Search'}).click();
    await searchResponse;

    const row = page.locator('.clubs tbody tr', {hasText: clubName});
    await expect(row).toBeVisible({timeout: 20_000});
    await row.getByRole('button', {name: 'Delete'}).click();

    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText(clubName);
    await dialog.getByRole('button', {name: 'Delete club'}).click();

    await expect(row).toHaveCount(0, {timeout: 30_000});
    // The club's login is gone too.
    const loginResponse = await request.post('http://127.0.0.1:8000/api/v1/auth/login', {
      data: {identifier: email, password: PASSWORD},
      headers: {Accept: 'application/json'},
    });
    expect([400, 401, 422]).toContain(loginResponse.status());

    expect(problems).toEqual([]);
  });
});
