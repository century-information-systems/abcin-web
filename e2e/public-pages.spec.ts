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
    // Covers are served by the API off its public disk (DemoSeeder copies the
    // four story photos there), not from the SPA's own assets.
    await expect(images.first()).toHaveAttribute('src', /\/storage\/news\//);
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

test('slide-in menu opens, exposes sign-in, and closes on navigation', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/');

  await page.getByRole('button', {name: 'Open menu'}).click();

  const menu = page.getByRole('complementary', {name: 'Site menu'});
  await expect(menu).toBeVisible();
  await expect(menu.getByRole('link', {name: 'Sign in'})).toHaveAttribute('href', '/auth/login');
  await menu.getByRole('link', {name: 'Players'}).click();

  await expect(page).toHaveURL(/\/players$/);
  await expect(page.locator('main h1')).toHaveText('Players');
  await expect(page.getByRole('button', {name: 'Open menu'})).toHaveAttribute(
    'aria-expanded',
    'false',
  );
});

test('header renders the three bands from the Figma design', async ({page}) => {
  await page.goto('/');

  const primary = page.getByRole('navigation', {name: 'Primary navigation'});
  for (const label of ['Home', 'Registration', 'Players', 'Ranking', 'Calendar', 'Match Centre']) {
    await expect(primary.getByRole('link', {name: label, exact: true})).toBeVisible();
  }
  await expect(primary.getByRole('link', {name: 'Home', exact: true})).toHaveClass(/is-active/);

  await expect(page.getByRole('navigation', {name: 'Featured tournaments'})).toContainText(
    'ABCIN Fan Zone',
  );
  await expect(
    page.getByRole('list', {name: 'ABCIN on social media'}).getByRole('link'),
  ).toHaveCount(5);

  const ticker = page.locator('.ticker');
  await expect(ticker).toContainText('Super 300');
  await expect(ticker).toContainText('ABCIN FESTIVAL Championship 2025');
});

test('landing page includes a working tournament carousel', async ({page}) => {
  await page.goto('/');

  const featuredTournament = page.getByRole('group', {name: 'Featured tournament'});
  await expect(featuredTournament).toContainText('ABCIN National Open 2026');
  await page.getByRole('button', {name: 'Next tournament'}).click();
  await expect(featuredTournament).toContainText('Lagos Junior Open');
});

test('live score tabs filter the match cards', async ({page}) => {
  await page.goto('/');

  const matches = page.locator('.match-grid .match-card');
  await expect(page.getByRole('button', {name: 'Live matches'})).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(matches).toHaveCount(2);
  await expect(matches.first()).toContainText('Live - Men');

  await page.getByRole('button', {name: 'Last matches'}).click();
  await expect(matches).toHaveCount(2);
  await expect(matches.first()).toContainText('Final - Men');
});

test('ranking discipline tabs swap the player cards', async ({page}) => {
  await page.goto('/');

  const cards = page.locator('.rank-grid .rank-card');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('Aiseli Sheu');

  await page.getByRole('button', {name: 'Para badminton'}).click();
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('Chinwe Okafor');
});

test('video highlights band and footer legal links are present', async ({page}) => {
  await page.goto('/');

  await expect(page.getByRole('heading', {name: 'All Video Highlights'})).toBeVisible();

  const footer = page.locator('.footer');
  await expect(footer.getByRole('navigation', {name: 'Legal'})).toContainText('Privacy policy');
  await expect(footer.locator('.footer__legal a')).toHaveCount(3);
});
