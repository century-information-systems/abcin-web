import {expect, test} from '@playwright/test';

test('public pages render without authentication at desktop and mobile widths', async ({page}) => {
  const routes = [ 
    {path: '/', heading: 'Where champions'},
    {path: '/gallery', heading: 'Gallery'},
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
  for (const label of ['Home', 'Gallery', 'Players', 'Ranking', 'Calendar', 'Match Centre']) {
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
  await expect(featuredTournament).toContainText('ABCIN National Open 2027');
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

  // M9: the cards are the Content Manager's leaderboards, so the names come
  // from the ranking fixtures rather than the old M2 sample data.
  const cards = page.locator('.rank-grid .rank-card');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('Adeleke Okonkwo');

  await page.getByRole('button', {name: 'Para badminton'}).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Ifeanyi Obi');
});

test('gallery nav slot opens the photo gallery, filters and lightbox', async ({page}) => {
  await page.goto('/');

  // The header carried Registration here until the gallery replaced it.
  const primary = page.getByRole('navigation', {name: 'Primary navigation'});
  await expect(primary.getByRole('link', {name: 'Registration'})).toHaveCount(0);
  await primary.getByRole('link', {name: 'Gallery', exact: true}).click();

  await expect(page).toHaveURL(/\/gallery$/);
  await expect(page.locator('main h1')).toHaveText('Gallery');

  const shots = page.locator('.gallery__grid .shot');
  await expect(shots).toHaveCount(4);

  await page.getByRole('button', {name: 'Para badminton'}).click();
  await expect(shots).toHaveCount(1);

  await page.getByRole('button', {name: 'All photos'}).click();
  await expect(shots).toHaveCount(4);

  await shots.first().getByRole('button', {name: /^Open photo:/}).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.lightbox__counter')).toHaveText('1 / 4');

  await page.getByRole('button', {name: 'Next photo'}).click();
  await expect(dialog.locator('.lightbox__counter')).toHaveText('2 / 4');

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('video highlights band and footer legal links are present', async ({page}) => {
  await page.goto('/');

  await expect(page.getByRole('heading', {name: 'All Video Highlights'})).toBeVisible();

  const footer = page.locator('.footer');
  await expect(footer.getByRole('navigation', {name: 'Legal'})).toContainText('Privacy policy');
  await expect(footer.locator('.footer__legal a')).toHaveCount(3);
});
