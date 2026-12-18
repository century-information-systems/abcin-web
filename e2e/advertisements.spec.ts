import {expect, test, type Page} from '@playwright/test';
import {solidPng} from './helpers';

/**
 * The advertisement module end to end, against the real API:
 * a Content Manager creates a homepage banner, it shows on the public
 * landing page, they pause it and it disappears; plus the upload checks that
 * stop a wrong-shaped image before it is saved.
 *
 * Every advert this spec makes has a title starting "E2E advert"; the
 * afterAll hook deletes any that a failed run leaves behind.
 */
const PASSWORD = 'password1';
const CONTENT_MANAGER = 'contentmanager@abcin.test';
const API_URL = process.env['PW_API_URL'] ?? 'http://127.0.0.1:8000/api/v1';
const RUN = Date.now();

const DESKTOP = {name: 'banner.png', mimeType: 'image/png', buffer: solidPng(1200, 300, [20, 110, 60])};
const MOBILE = {name: 'banner-mobile.png', mimeType: 'image/png', buffer: solidPng(800, 400, [20, 60, 110])};
const SQUARE = {name: 'square.png', mimeType: 'image/png', buffer: solidPng(1000, 1000, [150, 40, 40])};

/** A YYYY-MM-DD day, `offset` days from now in UTC (wide margins keep this safe in any time zone). */
function day(offset: number): string {
  return new Date(Date.now() + offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function signIn(page: Page): Promise<void> {
  await page.goto('/auth/login');
  await page.locator('input[formcontrolname="identifier"]').fill(CONTENT_MANAGER);
  await page.locator('app-password-field input').fill(PASSWORD);
  await page.getByRole('button', {name: 'Sign in'}).click();
  await expect(page).toHaveURL(/\/content-manager/, {timeout: 30_000});
}

/** Loads the landing page and resolves once the page has asked for, and received, the live adverts. */
async function openLanding(page: Page): Promise<void> {
  const adverts = page.waitForResponse((res) => res.url().endsWith('/api/v1/advertisements') && res.ok());
  await page.goto('/');
  await adverts;
}

test.afterAll(async ({playwright}) => {
  const api = await playwright.request.newContext({extraHTTPHeaders: {Accept: 'application/json'}});

  try {
    const login = await api.post(`${API_URL}/auth/login`, {data: {identifier: CONTENT_MANAGER, password: PASSWORD}});
    const token = (await login.json()).data?.token as string | undefined;

    if (!token) {
      return;
    }

    const headers = {Authorization: `Bearer ${token}`};
    const list = await api.get(`${API_URL}/admin/advertisements?search=E2E%20advert&per_page=100`, {headers});

    for (const advert of ((await list.json()).data ?? []) as {id: number}[]) {
      await api.delete(`${API_URL}/admin/advertisements/${advert.id}`, {headers});
    }
  } finally {
    await api.dispose();
  }
});

test('a wrong-shaped image is rejected the moment it is picked', async ({page}) => {
  await signIn(page);
  await page.goto('/content-manager/advertisements');
  await page.getByRole('button', {name: 'New advert'}).click();

  const desktopSlot = page.locator('.slot').nth(0);
  await expect(desktopSlot).toContainText('1200 × 300 px');

  await desktopSlot.locator('input[type="file"]').setInputFiles(SQUARE);
  await expect(desktopSlot.locator('.error')).toContainText('Must be 4:1');
  await expect(desktopSlot.locator('.slot__frame img')).toHaveCount(0);

  // A correct image clears the message and fills the preview.
  await desktopSlot.locator('input[type="file"]').setInputFiles(DESKTOP);
  await expect(desktopSlot.locator('.error')).toHaveCount(0);
  await expect(desktopSlot.locator('.slot__frame img')).toBeVisible();

  // Saving without the mobile image the banner needs is stopped before any request is sent.
  await page.locator('input[formcontrolname="title"]').fill(`E2E advert incomplete ${RUN}`);
  await page.locator('input[formcontrolname="advertiser"]').fill('E2E Sports');
  await page.locator('input[formcontrolname="alt_text"]').fill(`E2E incomplete ${RUN}`);
  await page.getByRole('button', {name: 'Create advert'}).click();
  await expect(page.locator('.slot').nth(1).locator('.error')).toContainText('needs a mobile image');
});

test('an advert goes live on the landing page and disappears when paused', async ({page}) => {
  test.setTimeout(240_000);

  const title = `E2E advert ${RUN}`;
  const alt = `E2E banner alt ${RUN}`;
  const link = 'https://e2e-advertiser.example.com/';

  // 1. The Content Manager creates a homepage banner.
  await signIn(page);
  await page.goto('/content-manager/advertisements');
  await page.getByRole('button', {name: 'New advert'}).click();

  await page.locator('.slot').nth(0).locator('input[type="file"]').setInputFiles(DESKTOP);
  await page.locator('.slot').nth(1).locator('input[type="file"]').setInputFiles(MOBILE);
  await page.locator('input[formcontrolname="title"]').fill(title);
  await page.locator('input[formcontrolname="advertiser"]').fill('E2E Sports');
  await page.locator('input[formcontrolname="alt_text"]').fill(alt);
  await page.locator('input[formcontrolname="link_url"]').fill(link);
  await page.locator('input[formcontrolname="starts_on"]').fill(day(-2));
  await page.locator('input[formcontrolname="ends_on"]').fill(day(30));
  await page.locator('input[formcontrolname="priority"]').fill('100'); // first in the carousel, whatever else is live
  await page.getByRole('button', {name: 'Create advert'}).click();

  const row = page.locator('.photo-row', {hasText: title});
  await expect(row).toBeVisible();
  await expect(row.locator('.status-pill')).toHaveText('live');

  // 2. The public landing page shows it, labelled, linked and opening in a new tab.
  await openLanding(page);
  const banner = page.locator('app-ad-banner-carousel');
  await expect(banner).toContainText('Advertisement');
  await expect(banner.locator(`img[alt="${alt}"]`)).toHaveCount(1);

  const advertLink = banner.locator('a.ad-link', {has: page.locator(`img[alt="${alt}"]`)});
  await expect(advertLink).toHaveAttribute('href', link);
  await expect(advertLink).toHaveAttribute('target', '_blank');
  await expect(advertLink).toHaveAttribute('rel', /sponsored/);

  // 3. The admin pauses it ...
  await page.goto('/content-manager/advertisements');
  const pausedRow = page.locator('.photo-row', {hasText: title});
  await pausedRow.getByRole('button', {name: 'Pause'}).click();
  await expect(pausedRow.locator('.status-pill')).toHaveText('paused');

  // 4. ... and it is gone from the landing page straight away.
  await openLanding(page);
  await expect(page.locator(`app-ad-banner-carousel img[alt="${alt}"]`)).toHaveCount(0);

  // 5. Resuming brings it back; deleting removes it for good.
  await page.goto('/content-manager/advertisements');
  const resumedRow = page.locator('.photo-row', {hasText: title});
  await resumedRow.getByRole('button', {name: 'Resume'}).click();
  await expect(resumedRow.locator('.status-pill')).toHaveText('live');

  await resumedRow.getByRole('button', {name: 'Delete'}).click();
  await resumedRow.getByRole('button', {name: 'Yes, delete'}).click();
  await expect(page.locator('.photo-row', {hasText: title})).toHaveCount(0);

  await openLanding(page);
  await expect(page.locator(`app-ad-banner-carousel img[alt="${alt}"]`)).toHaveCount(0);
});
