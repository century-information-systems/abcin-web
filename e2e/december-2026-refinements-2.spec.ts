import {expect, test, type Page} from '@playwright/test';

/**
 * Verification pass for the third December 2026 batch:
 * - detailed landing affiliations (BFN, BWF, BCA) with outbound links,
 * - landing hero primary CTA without the arrow icon plus a Join ABCIN button,
 * - restructured landing leadership section (light, grouped grids),
 * - About Us affiliation cards linking to each governing body's website,
 * - auth pages without the top login/club/player tab switcher,
 * - Content Manager gallery multi-file upload with previews and removal.
 */
const PASSWORD = 'password1';
const CONTENT_MANAGER = 'contentmanager@abcin.test';

const AFFILIATIONS = [
  {short: 'BFN', host: 'badmintonnigeria.org', name: 'Badminton Federation of Nigeria', logo: 'bfn.jpg'},
  {short: 'BWF', host: 'bwfbadminton.com', name: 'Badminton World Federation', logo: 'bwf.svg'},
  {short: 'BCA', host: 'badmintonafrica.com', name: 'Badminton Confederation of Africa', logo: 'bca.svg'},
];

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+3M9GAAAAAElFTkSuQmCC',
  'base64',
);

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

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

test('landing hero shows a clean View tournament CTA and a Join ABCIN button', async ({page}) => {
  test.setTimeout(90_000);
  const problems = collect(page);
  await page.setViewportSize({width: 1440, height: 900});

  await page.goto('/');

  const actions = page.locator('.hero-actions');
  await expect(actions).toBeVisible({timeout: 20_000});

  // Primary CTA keeps its label but no longer carries an arrow/icon.
  const primary = actions.locator('.primary-action');
  await expect(primary).toBeVisible();
  await expect(primary).toHaveText(/View tournament|Read the latest news/);
  await expect(primary.locator('svg, img')).toHaveCount(0);
  const arrow = await primary.evaluate((el) => {
    const style = getComputedStyle(el, '::after');
    return {content: style.content, backgroundImage: style.backgroundImage};
  });
  expect(['none', 'normal', '""', "''"]).toContain(arrow.content);
  expect(arrow.backgroundImage).toBe('none');

  // The new Join ABCIN button sits beside it and opens registration.
  const join = actions.locator('.secondary-action');
  await expect(join).toHaveText('Join ABCIN');
  await expect(join).toHaveAttribute('href', '/auth/register');

  await join.click();
  await expect(page).toHaveURL(/\/auth\/register/, {timeout: 20_000});

  expect(problems).toEqual([]);
});

test('landing affiliations describe BFN, BWF and BCA with outbound links', async ({page}) => {
  test.setTimeout(90_000);
  const problems = collect(page);
  await page.setViewportSize({width: 1440, height: 900});

  await page.goto('/');

  const section = page.locator('section.affiliations');
  await expect(section).toBeVisible({timeout: 20_000});
  await expect(section.locator('#affiliations-title')).toHaveText('Our Affiliations');
  await expect(section.locator('.affiliations__lede')).toContainText('national, continental and world');

  const items = section.locator('.affiliations__item');
  await expect(items).toHaveCount(AFFILIATIONS.length);

  for (const [index, affiliation] of AFFILIATIONS.entries()) {
    const item = items.nth(index);
    await expect(item.locator('.affiliations__mark')).toHaveCount(0);
    const logo = item.locator('.affiliations__logo img');
    await expect(logo).toBeVisible();
    await expect(logo).toHaveAttribute('src', `/images/affiliations/${affiliation.logo}`);
    await expect(logo).toHaveAttribute('alt', `${affiliation.name} logo`);
    await expect
      .poll(() => logo.evaluate((el) => (el as HTMLImageElement).naturalWidth), {timeout: 10_000})
      .toBeGreaterThan(0);
    await expect(item.locator('.affiliations__role')).not.toBeEmpty();
    await expect(item.locator('.affiliations__name')).toHaveText(affiliation.name);
    const detail = (await item.locator('.affiliations__detail').innerText()).trim();
    expect(detail.length, `${affiliation.short} description`).toBeGreaterThan(80);

    const link = item.locator('.affiliations__link');
    await expect(link).toContainText('Visit website');
    await expect(link).toHaveAttribute('href', new RegExp(escapeRegExp(affiliation.host)));
    await expect(link).toHaveAttribute('target', '_blank');
  }

  expect(problems).toEqual([]);
});

test('About Us affiliation cards link to each governing body website', async ({page}) => {
  test.setTimeout(90_000);
  const problems = collect(page);
  await page.setViewportSize({width: 1440, height: 900});

  await page.goto('/about');

  const section = page.locator('section.section--affiliations');
  await expect(section).toBeVisible({timeout: 20_000});
  await expect(section.locator('#about-affiliations-title')).toHaveText('Connected to the game worldwide');

  const cards = section.locator('.affiliation-card');
  await expect(cards).toHaveCount(AFFILIATIONS.length);

  for (const [index, affiliation] of AFFILIATIONS.entries()) {
    const card = cards.nth(index);
    await expect(card.locator('.affiliation-card__mark')).toHaveCount(0);
    const logo = card.locator('.affiliation-card__logo img');
    await expect(logo).toBeVisible();
    await expect(logo).toHaveAttribute('src', `/images/affiliations/${affiliation.logo}`);
    await expect(logo).toHaveAttribute('alt', `${affiliation.name} logo`);
    await expect
      .poll(() => logo.evaluate((el) => (el as HTMLImageElement).naturalWidth), {timeout: 10_000})
      .toBeGreaterThan(0);
    await expect(card.locator('h3')).toHaveText(affiliation.name);
    const detail = (await card.locator('p').first().innerText()).trim();
    expect(detail.length, `${affiliation.short} description`).toBeGreaterThan(80);

    const link = card.locator('.affiliation-card__link');
    await expect(link).toContainText('Visit website');
    await expect(link).toHaveAttribute('href', new RegExp(escapeRegExp(affiliation.host)));
    await expect(link).toHaveAttribute('target', '_blank');
  }

  expect(problems).toEqual([]);
});

test('auth pages have no top login/club/player tab switcher', async ({page}) => {
  test.setTimeout(90_000);
  const problems = collect(page);

  const entries = [
    {path: '/auth/login', heading: 'Welcome Back'},
    {path: '/auth/register?type=player', heading: 'Create your account'},
    {path: '/auth/register-club', heading: 'Club Registration'},
  ];

  for (const entry of entries) {
    await page.goto(entry.path);
    await expect(page.locator('.auth-tabs')).toHaveCount(0);
    await expect(page.locator('.auth-tabs__item')).toHaveCount(0);
    await expect(page.getByRole('heading', {name: entry.heading})).toBeVisible();
  }

  // Login still offers the bottom entry points for both registration flows.
  await page.goto('/auth/login');
  await expect(page.locator('a[href="/auth/register-club"]')).toContainText('Register Club');
  await expect(page.locator('a[href="/auth/register"]')).toContainText('Register Player');

  expect(problems).toEqual([]);
});

test('content manager gallery uploads several photos in one batch', async ({page}) => {
  test.setTimeout(150_000);
  const problems = collect(page);
  await page.setViewportSize({width: 1440, height: 900});

  const batches: {alt: string; caption: string | null}[][] = [];
  let singleUploads = 0;
  page.on('request', (req) => {
    if (req.url().endsWith('/api/v1/admin/gallery') && req.method() === 'POST') {
      singleUploads++;
    }
  });
  page.on('response', (res) => {
    if (res.url().endsWith('/api/v1/admin/gallery/batch') && res.request().method() === 'POST') {
      res
        .json()
        .then((body) =>
          batches.push(
            (body?.data ?? []).map((item: {alt: string; caption: string | null}) => ({
              alt: item.alt,
              caption: item.caption,
            })),
          ),
        )
        .catch(() => undefined);
    }
  });

  await signIn(page, CONTENT_MANAGER, /\/content-manager/);
  await page.goto('/content-manager/gallery');

  const header = page.locator('app-portal-header');
  await expect(header.locator('.hero h1')).toContainText('Gallery', {timeout: 25_000});
  await header.locator('.hero__actions').getByRole('button', {name: 'Upload photos'}).click();

  await expect(page.locator('header.page-header--editor h1')).toHaveText('Upload photos');

  const fileInput = page.locator('form.photo-form input[type="file"]');
  await expect(fileInput).toHaveAttribute('multiple', '');

  await fileInput.setInputFiles([
    {name: 'alpha-shot.png', mimeType: 'image/png', buffer: PNG},
    {name: 'beta-shot.png', mimeType: 'image/png', buffer: PNG},
  ]);

  const previews = page.locator('.selected-photos .selected-photo');
  await expect(previews).toHaveCount(2);
  await expect(previews.nth(0).locator('.photo-form__preview')).toBeVisible();
  await expect(previews.nth(1).locator('.selected-photo__name')).toHaveText('beta-shot.png');
  await expect(page.locator('form.photo-form button[type="submit"]')).toHaveText('Upload 2 photos');

  // Alt is optional for a batch; the shared placeholder says filename fallback is used.
  const altField = page.locator('form.photo-form label.field', {hasText: 'Alt text'});
  await expect(altField.locator('.optional')).toHaveText('Optional');
  await expect(altField.locator('input[formControlName="alt"]')).toHaveAttribute(
    'placeholder',
    /defaults to each file name/,
  );

  // Adding a third file appends to the queue; removing one drops it again.
  await fileInput.setInputFiles([{name: 'gamma-shot.png', mimeType: 'image/png', buffer: PNG}]);
  await expect(previews).toHaveCount(3);
  await expect(page.locator('form.photo-form button[type="submit"]')).toHaveText('Upload 3 photos');
  await previews.nth(2).getByRole('button', {name: 'Remove'}).click();
  await expect(previews).toHaveCount(2);
  await expect(page.locator('form.photo-form button[type="submit"]')).toHaveText('Upload 2 photos');

  const caption = `E2E batch ${Date.now().toString().slice(-6)}`;
  await page.locator('form.photo-form input[formControlName="caption"]').fill(caption);
  await page.locator('form.photo-form button[type="submit"]').click();

  const rows = page.locator('.photo-row', {hasText: caption});
  await expect(rows).toHaveCount(2, {timeout: 30_000});
  await expect(page.locator('form.photo-form')).toHaveCount(0);

  // All files travelled in one batch request; alt text fell back to file names.
  await expect.poll(() => batches.length, {timeout: 15_000}).toBe(1);
  expect(singleUploads).toBe(0);
  expect(batches[0].map((upload) => upload.alt)).toEqual(['Alpha shot', 'Beta shot']);
  for (const upload of batches[0]) {
    expect(upload.caption).toBe(caption);
  }

  // Clean up the two uploaded drafts so the shared database stays tidy.
  for (const remaining of [2, 1]) {
    const row = rows.first();
    await row.getByRole('button', {name: 'Delete', exact: true}).click();
    await row.getByRole('button', {name: 'Yes, delete'}).click();
    await expect(rows).toHaveCount(remaining - 1, {timeout: 20_000});
  }

  expect(problems).toEqual([]);
});
