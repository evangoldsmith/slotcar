// Browser smoke test: the built game loads without errors, holding Space
// drives the car (the HUD speed rises), C switches the camera, R restarts, and
// the garage opens, recolors a car and starts a test drive on the Proving Ground.

import { expect, test } from '@playwright/test';

test('loads, drives on Space and switches camera on C', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.locator('#intro')).toBeVisible();
  await expect(page.locator('#spd')).toHaveText('0 mph');

  await page.keyboard.down('Space');
  await expect(page.locator('#intro')).toBeHidden();
  await expect
    .poll(async () => parseInt((await page.locator('#spd').textContent()) ?? '0', 10), {
      timeout: 5_000,
    })
    .toBeGreaterThan(20);
  await page.keyboard.up('Space');

  await expect(page.locator('#camName')).toHaveText('Follow cam');
  await page.keyboard.press('KeyC');
  await expect(page.locator('#camName')).toHaveText('Chase cam');
  await page.keyboard.press('KeyC');
  await expect(page.locator('#camName')).toHaveText('Table view');

  expect(errors).toEqual([]);
});

test('R restarts the race and shows the intro again', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.down('Space');
  await expect(page.locator('#intro')).toBeHidden();
  await page.waitForTimeout(500);
  await page.keyboard.up('Space');
  await page.keyboard.press('KeyR');
  await expect(page.locator('#intro')).toBeVisible();
  await expect(page.locator('#cur')).toHaveText('0:00.00');
});

test('garage picks a car and paint, then opens the test track', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto('/');
  await page.keyboard.press('KeyG');
  const garage = page.locator('#garage');
  await expect(garage).toBeVisible();
  await expect(page.locator('#intro')).toBeHidden();

  await page.getByRole('tab', { name: /911/ }).click();
  await expect(garage.getByRole('heading', { name: 'Porsche 911' })).toBeVisible();
  // The 911 is locked until the cups arrive, so it can't race yet.
  await expect(garage.getByRole('button', { name: /Race/ })).toBeDisabled();

  const teal = garage.getByRole('radiogroup', { name: 'Body color' }).getByRole('radio', {
    name: 'Teal',
  });
  await teal.click();
  await expect(teal).toHaveAttribute('aria-checked', 'true');

  await garage.getByRole('button', { name: 'Test track' }).click();
  await expect(garage).toBeHidden();
  await expect(page.locator('#introTest')).toBeVisible();
  await expect(page.locator('#statName')).toHaveText('Porsche 911');
  await expect(page.locator('#rival')).toHaveText('Ghost: drive a lap');

  await page.keyboard.down('Space');
  await expect(page.locator('#intro')).toBeHidden();
  await expect
    .poll(async () => parseInt((await page.locator('#spd').textContent()) ?? '0', 10))
    .toBeGreaterThan(10);
  await page.keyboard.up('Space');

  // Escape leaves the garage without changing anything.
  await page.keyboard.press('KeyG');
  await expect(garage).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(garage).toBeHidden();
  await expect(page.locator('#statName')).toHaveText('Porsche 911');

  expect(errors).toEqual([]);
});
