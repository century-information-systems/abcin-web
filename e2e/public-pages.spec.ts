import {expect, test} from '@playwright/test';

test('public pages render without authentication at desktop and mobile widths', async ({page}) => {
  const routes = [
    {path: '/', heading: 'Where champions'},
    {path: '/news', heading: 'All News'},
    {path: '/news/all-stars-mixed-doubles-veterans', heading: 'ALL STARS MIXED DOUBLES VETERANS ABUJA'},
    {path: '/tournaments/lagos-junior-open', heading: 'Lagos Junior Open'},
  ];

  for (const viewport of [{width: 1365, height: 900}, {width: 390, height: 844}]) {
    await page.setViewportSize(viewport);

    for (const route of routes) {
      const response = await page.goto(route.path);
      expect(response?.status()).toBe(200);
      await expect(page.locator('main h1').first()).toContainText(route.heading);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
        ),
      ).toBe(true);
    }
  }
});

test('landing and all-news cards load the Figma story photos', async ({page}) => {
  for (const path of ['/', '/news']) {
    await page.goto(path);
    const images = page.locator('.news-grid img');
    await expect(images).toHaveCount(4);
    await expect(images.first()).toHaveAttribute('src', /\/images\/news\//);
    await images.last().scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        images.evaluateAll((elements) =>
          elements.every(
            (element) => element instanceof HTMLImageElement && element.naturalWidth > 0,
          ),
        ),
      )
      .toBe(true);
  }
});

test('mobile navigation opens and links to public pages and sign-in', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/');

  const toggle = page.getByRole('button', {name: 'Open navigation menu'});
  await toggle.click();

  const mobileMenu = page.getByRole('navigation', {name: 'Mobile navigation'});
  await expect(mobileMenu).toBeVisible();
  await expect(mobileMenu.getByRole('link', {name: 'Sign in'})).toHaveAttribute(
    'href',
    '/auth/login',
  );
  await mobileMenu.getByRole('link', {name: 'All news'}).click();

  await expect(page).toHaveURL(/\/news$/);
  await expect(page.locator('main h1')).toHaveText('All News');
  await expect(page.getByRole('button', {name: 'Open navigation menu'})).toHaveAttribute(
    'aria-expanded',
    'false',
  );
});

test('landing page includes a working tournament carousel and ABCIN TV section', async ({page}) => {
  await page.goto('/');

  const featuredTournament = page.getByRole('group', {name: 'Featured tournament'});
  await expect(featuredTournament).toContainText('ABCIN National Open 2026');
  await page.getByRole('button', {name: 'Next tournament'}).click();
  await expect(featuredTournament).toContainText('Lagos Junior Open');
  await expect(page.getByRole('heading', {name: 'ABCIN TV'})).toBeVisible();
  await expect(page.getByText('Video programming is in preparation')).toBeVisible();
});
