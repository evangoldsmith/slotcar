// Browser smoke test: the built game loads Pinewood Park without errors, a
// tap starts the lights and holding Space after green drives the car (the HUD
// speed rises), C switches the camera, R restarts, a one-lap race on the demo
// circuit ends on the results card, and the garage opens, recolors a car and
// starts a test drive against your ghost.

import { expect, test, type Page } from '@playwright/test';

/** Taps Space to start the lights and waits for green. */
async function startFromLights(page: Page): Promise<void> {
  await page.keyboard.press('Space');
  await expect(page.locator('#intro')).toBeHidden();
  await expect(page.locator('#lights i.red').first()).toBeVisible({ timeout: 5_000 });
  // Green shows only briefly (and software WebGL renders few frames), so wait for the clock instead.
  await expect(page.locator('#cur')).not.toHaveText('0:00.00', { timeout: 8_000 });
}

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
  await expect(page.locator('#lapN')).toHaveText('LAP 1/5');

  await startFromLights(page);
  await page.keyboard.down('Space');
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
  await startFromLights(page);
  await page.keyboard.down('Space');
  await page.waitForTimeout(500);
  await page.keyboard.up('Space');
  await page.keyboard.press('KeyR');
  await expect(page.locator('#intro')).toBeVisible();
  await expect(page.locator('#cur')).toHaveText('0:00.00');
});

test('a one-lap race on the demo circuit ends on the results card', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto('/?track=demo-circuit&laps=1');
  await expect(page.locator('#lapN')).toHaveText('LAP 1/1');
  await startFromLights(page);
  const results = page.locator('#results');
  // Hold, lifting now and then for the corners, until the results appear.
  for (let i = 0; i < 80 && !(await results.isVisible()); i++) {
    await page.keyboard.down('Space');
    await page.waitForTimeout(600);
    await page.keyboard.up('Space');
    await page.waitForTimeout(200);
  }
  await expect(results).toBeVisible();
  await expect(page.locator('.results-row')).toHaveCount(2);
  await expect(page.locator('#resultsTitle')).toHaveText(/You win!|2nd place/);

  await page.getByRole('button', { name: 'Race again' }).click();
  await expect(results).toBeHidden();
  await expect(page.locator('#intro')).toBeVisible();
  expect(errors).toEqual([]);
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
