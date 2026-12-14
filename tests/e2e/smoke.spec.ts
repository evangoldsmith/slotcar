// Browser smoke test: the built game loads without errors, holding Space
// drives the car (the HUD speed rises) and C switches the camera.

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
