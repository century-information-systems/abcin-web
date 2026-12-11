import {expect, test} from '@playwright/test';

/** Integration journey against the real API and the DemoSeeder Super Admin. */
test('Super Admin publishes a tournament and it appears publicly', async ({page}) => {
  const name = `ABCIN Test Open ${Date.now()}`;
  const start = new Date();
  start.setFullYear(start.getFullYear() + 1);
  const startDay = start.toISOString().slice(0, 10);
  const end = new Date(start);
  end.setDate(end.getDate() + 2);
  const endDay = end.toISOString().slice(0, 10);
  const opens = new Date();
  opens.setDate(opens.getDate() - 1);
  const closes = new Date(start);
  closes.setDate(closes.getDate() - 1);
  const localMinute = (date: Date) => `${date.toISOString().slice(0, 10)}T10:00`;

  await page.goto('/auth/login');
  await page.fill('input[formcontrolname="identifier"]', 'superadmin@abcin.test');
  await page.fill('input[formcontrolname="password"]', 'password1');
  await page.getByRole('button', {name: 'Sign in'}).click();
  await expect(page).toHaveURL(/\/admin\//, {timeout: 30_000});
  await page.goto('/admin/tournaments');
  await page.getByRole('button', {name: 'New tournament'}).click();
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Venue').fill('National Stadium');
  await page.getByLabel('State').fill('Lagos');
  await page.getByLabel('Start date').fill(startDay);
  await page.getByLabel('End date').fill(endDay);
  await page.getByLabel('Registration opens').fill(localMinute(opens));
  await page.getByLabel('Registration closes').fill(localMinute(closes));
  await page.getByRole('button', {name: 'Continue to events'}).click();
  await page.getByLabel('Men’s Singles').check();
  await page.getByRole('button', {name: 'Preview'}).click();
  await expect(page.getByRole('heading', {name})).toBeVisible();
  await page.getByRole('button', {name: 'Save draft'}).click();
  await expect(page.getByText('Draft saved.')).toBeVisible();
  await page.getByRole('button', {name: 'Publish tournament'}).click();
  await expect(page.getByText('Tournament published.')).toBeVisible();

  await page.goto('/tournaments');
  await expect(page.getByRole('heading', {name})).toBeVisible();
  await page.getByRole('article').filter({hasText: name}).getByRole('link', {name: 'View tournament'}).click();
  await expect(page.getByRole('heading', {name})).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Men’s Singles'})).toBeVisible();
});
