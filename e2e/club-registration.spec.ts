import {expect, test} from '@playwright/test';

test('club details are required before the review step', async ({page}) => {
  await page.goto('/auth/register-club');

  await page.getByRole('button', {name: 'Continue to review'}).click();

  await expect(page.getByText('Club name is required.')).toBeVisible();
  await expect(page.locator('.summary')).toHaveCount(0);
});

test('club registration walks details, review and account, then hands off to OTP', async ({
  page,
}) => {
  await page.goto('/auth/register-club');
  await expect(page.getByRole('heading', {name: 'Register your club'})).toBeVisible();

  // Step 1 — club details
  await page.getByLabel('Club name').fill('Lekki Badminton Club');
  await page.getByLabel('Club address').fill('1 Admiralty Way, Lekki, Lagos');
  await page.getByLabel("Chairman's full name").fill('Bola Adeyemi');
  await page.getByRole('button', {name: 'Continue to review'}).click();

  // Step 2 — review shows what was entered
  await expect(page.locator('.summary')).toContainText('Lekki Badminton Club');
  await expect(page.locator('.summary')).toContainText('Bola Adeyemi');
  await expect(page.locator('.summary')).toContainText('Not uploaded');
  await page.getByRole('button', {name: 'Looks correct'}).click();

  // Step 3 — account details
  await page.getByLabel('First name').fill('Bola');
  await page.getByLabel('Last name').fill('Adeyemi');
  await page.getByLabel('Email address').fill('chairman@lekki-bc.org');
  await page.getByLabel('Phone number').fill('08030000000');
  await page.getByLabel('Password', {exact: true}).fill('password123');
  await page.getByLabel('Confirm password').fill('password123');
  await page.getByRole('button', {name: 'Create club account'}).click();

  // Hand-off to the M1 OTP page
  await expect(page).toHaveURL(/\/auth\/otp-verify\?userId=\d+/);
});

test('review step can be sent back to the club details form', async ({page}) => {
  await page.goto('/auth/register-club');
  await page.getByLabel('Club name').fill('Ikeja Rackets');
  await page.getByLabel('Club address').fill('2 Allen Avenue, Ikeja');
  await page.getByLabel("Chairman's full name").fill('Ada Obi');
  await page.getByRole('button', {name: 'Continue to review'}).click();

  await page.getByRole('button', {name: 'Edit details'}).click();

  await expect(page.getByLabel('Club name')).toHaveValue('Ikeja Rackets');
});
