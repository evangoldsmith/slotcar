// Browser smoke test: the built game opens on the title menu without errors;
// a quick race on Pinewood Park starts from the lights and holding Space
// after green drives the car (the HUD speed rises), C switches the camera,
// R restarts, Summit Hill Climb and Harbor Street Circuit can be picked and
// raced, a one-lap race on the demo circuit ends on the results card, a
// two-player race splits the throttle between W and the arrow keys, settings
// survive a reload, the garage opens, recolors a car and starts a test drive
// against your ghost, a time trial runs on one centre slot, saved coins
// buy a car and locked tracks stay locked, and a cup's first race is
// run from the drivers screen to the points table.

import { expect, test, type Locator, type Page } from '@playwright/test';

/** The tracks that open by winning races, for tests that drive them. */
const ALL_TRACKS_OPEN = [
  'summit-hill-climb',
  'harbor-street-circuit',
  'desert-canyon-run',
  'the-living-room',
  'theme-park',
];

/** Starts every page load in this test with this save (see src/save/saveData.ts). */
async function seedSave(
  page: Page,
  save: {
    coins?: number;
    ownedCars?: string[];
    openedTracks?: string[];
    classWins?: Record<string, string[]>;
  },
): Promise<void> {
  const full = {
    version: 4,
    coins: 0,
    ownedCars: ['civic-type-r'],
    openedTracks: [],
    medals: {},
    trialBests: {},
    paints: {},
    parts: {},
    classWins: {},
    ...save,
  };
  await page.addInitScript(
    (json) => localStorage.setItem('flatout.save', json),
    JSON.stringify(full),
  );
}

/** Waits for the loading screen to lift; until then the game ignores keys, as it does for a player. */
async function pastLoading(page: Page): Promise<void> {
  await expect(page.locator('#loading')).toBeHidden({ timeout: 15_000 });
}

/** Steps through the garage with the car card's arrow until this car is on the mat. */
async function showCar(garage: Locator, name: string): Promise<void> {
  const heading = garage.getByRole('heading', { level: 2 });
  for (let i = 0; i < 11 && (await heading.textContent()) !== name; i++) {
    await garage.getByRole('button', { name: 'Next car' }).click();
  }
  await expect(heading).toHaveText(name);
}

/** From the title menu, sets up a quick race and starts it. */
async function startQuickRace(page: Page, twoPlayer = false): Promise<void> {
  await page.getByRole('button', { name: 'Quick race' }).click();
  if (twoPlayer) await page.getByRole('radio', { name: '2 players' }).click();
  await page.getByRole('button', { name: 'Start race' }).click();
  await pastLoading(page);
  await expect(page.locator('#menu')).toBeHidden();
}

/**
 * Taps Space to start the lights and waits for green. `timeout` is how long
 * to wait for the clock, ms: software WebGL runs heavy tracks well behind
 * real time.
 */
async function startFromLights(page: Page, timeout = 45_000): Promise<void> {
  await pastLoading(page);
  await page.keyboard.press('Space');
  await expect(page.locator('#intro')).toBeHidden();
  await expect(page.locator('#lights i.red').first()).toBeVisible({
    timeout: Math.max(5_000, timeout / 3),
  });
  // Green shows only briefly (and software WebGL renders few frames), so wait for the clock instead.
  await expect(page.locator('#cur')).not.toHaveText('0:00.00', { timeout });
}

test('loads, drives on Space and switches camera on C', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  await expect(page.getByRole('heading', { name: /Rail Racers/ })).toBeVisible();
  await startQuickRace(page);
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
  await startQuickRace(page);
  await startFromLights(page);
  await page.keyboard.down('Space');
  await page.waitForTimeout(500);
  await page.keyboard.up('Space');
  await page.keyboard.press('KeyR');
  await expect(page.locator('#intro')).toBeVisible();
  await expect(page.locator('#cur')).toHaveText('0:00.00');
});

test('the pause card changes the camera and the sound', async ({ page }) => {
  await page.goto('/');
  await startQuickRace(page);
  await page.getByRole('button', { name: 'Pause' }).click();
  const pause = page.locator('#pause');
  await expect(pause).toBeVisible();
  await pause.getByRole('button', { name: 'Camera Follow cam' }).click();
  await expect(pause.getByRole('button', { name: 'Camera Chase cam' })).toBeVisible();
  await pause.getByRole('button', { name: 'Sound On' }).click();
  await expect(pause.getByRole('button', { name: 'Sound Off' })).toBeVisible();
  await pause.getByRole('button', { name: 'Resume' }).click();
  await expect(pause).toBeHidden();
});

test('Summit Hill Climb can be picked in the quick race and driven', async ({ page }) => {
  // Software WebGL draws the mountain's fine terrain slowly, so the sim runs well behind real time.
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await seedSave(page, { openedTracks: ALL_TRACKS_OPEN });
  await page.goto('/');
  await page.getByRole('button', { name: 'Quick race' }).click();
  await page.getByRole('radio', { name: /^Summit Hill Climb/ }).click();
  await expect(page.getByRole('radio', { name: /^Summit Hill Climb/ })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await page.getByRole('button', { name: 'Start race' }).click();
  await pastLoading(page);
  await expect(page.locator('#menu')).toBeHidden();
  await expect(page.locator('#lapN')).toHaveText('LAP 1/5');
  await startFromLights(page, 45_000);
  await page.keyboard.down('Space');
  await expect
    .poll(async () => parseInt((await page.locator('#spd').textContent()) ?? '0', 10), {
      timeout: 60_000,
    })
    .toBeGreaterThan(10);
  await page.keyboard.up('Space');
  expect(errors).toEqual([]);
});

test('Harbor Street Circuit can be picked in the quick race and driven', async ({ page }) => {
  // Software WebGL draws the town slowly, so the sim runs well behind real time.
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await seedSave(page, { openedTracks: ALL_TRACKS_OPEN });
  await page.goto('/');
  await page.getByRole('button', { name: 'Quick race' }).click();
  await page.getByRole('radio', { name: /^Harbor Street Circuit/ }).click();
  await expect(page.getByRole('radio', { name: /^Harbor Street Circuit/ })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await page.getByRole('button', { name: 'Start race' }).click();
  await pastLoading(page);
  await expect(page.locator('#menu')).toBeHidden();
  await expect(page.locator('#lapN')).toHaveText('LAP 1/5');
  await startFromLights(page, 45_000);
  await page.keyboard.down('Space');
  await expect
    .poll(async () => parseInt((await page.locator('#spd').textContent()) ?? '0', 10), {
      timeout: 60_000,
    })
    .toBeGreaterThan(10);
  await page.keyboard.up('Space');
  expect(errors).toEqual([]);
});

for (const name of ['Desert Canyon Run', 'The Living Room', 'Theme Park']) {
  test(`${name} can be picked in the quick race and driven`, async ({ page }) => {
    // Software WebGL draws the scenery slowly, so the sim runs well behind real time.
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(String(error)));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await seedSave(page, { openedTracks: ALL_TRACKS_OPEN });
    await page.goto('/');
    await page.getByRole('button', { name: 'Quick race' }).click();
    const radio = page.getByRole('radio', { name: new RegExp(`^${name}`) });
    await radio.click();
    await expect(radio).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('button', { name: 'Start race' }).click();
    await pastLoading(page);
    await expect(page.locator('#menu')).toBeHidden();
    await expect(page.locator('#lapN')).toHaveText('LAP 1/5');
    await startFromLights(page, 45_000);
    await page.keyboard.down('Space');
    await expect
      .poll(async () => parseInt((await page.locator('#spd').textContent()) ?? '0', 10), {
        timeout: 60_000,
      })
      .toBeGreaterThan(10);
    await page.keyboard.up('Space');
    expect(errors).toEqual([]);
  });
}

test('a one-lap race on the demo circuit ends on the results card', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto('/?track=demo-circuit&laps=1');
  await startQuickRace(page);
  await expect(page.locator('#lapN')).toHaveText('LAP 1/1');
  // The garage is reached from the menu, not from a race.
  await expect(page.locator('#bGarage')).toBeHidden();
  await page.keyboard.press('KeyG');
  await expect(page.locator('#garage')).toBeHidden();
  await startFromLights(page);
  const results = page.locator('#results');
  // Hold, lifting now and then for the corners, until the results appear.
  for (let i = 0; i < 80 && !(await results.isVisible()); i++) {
    await pastLoading(page);
    await page.keyboard.down('Space');
    await page.waitForTimeout(600);
    await page.keyboard.up('Space');
    await page.waitForTimeout(200);
  }
  await expect(results).toBeVisible();
  await expect(page.locator('.results-row')).toHaveCount(2);
  await expect(page.locator('#resultsTitle')).toHaveText(/You win!|So close!/);
  await expect(page.locator('#resultsBalance')).toContainText('coins');

  await page.getByRole('button', { name: 'Race again' }).click();
  await expect(results).toBeHidden();
  await expect(page.locator('#intro')).toBeVisible();
  expect(errors).toEqual([]);
});

test('two players drive with W and the arrow keys on a split screen', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto('/');
  await startQuickRace(page, true);
  await expect(page.locator('#introDuo')).toBeVisible();
  await expect(page.locator('#duoP1')).toBeVisible();
  await expect(page.locator('#duoP2')).toContainText('LAP 1/5');

  // Software WebGL draws the split screen slowly, so race on the table view.
  await page.keyboard.press('KeyC');
  await expect(page.locator('#toast')).toHaveText('Table view');

  // Player 2 arms the lights; wait for the clock, then each throttle lights only its own GO button.
  await page.keyboard.press('ArrowUp');
  await expect(page.locator('#duoP1 .duo-time')).not.toHaveText('0:00.00', { timeout: 45_000 });
  await page.keyboard.down('ArrowUp');
  await expect(page.locator('#go2')).toHaveClass(/on/);
  await expect(page.locator('#go1')).not.toHaveClass(/on/);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.down('KeyW');
  await expect(page.locator('#go1')).toHaveClass(/on/);
  await expect(page.locator('#go2')).not.toHaveClass(/on/);
  await page.keyboard.up('KeyW');

  await page.keyboard.press('KeyC');
  await expect(page.locator('#toast')).toHaveText('Split screen');

  // Esc pauses: the clock stands still until Resume; Menu goes back to the title.
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  const frozen = await page.locator('.duo-time').first().textContent();
  await page.waitForTimeout(500);
  await expect(page.locator('.duo-time').first()).toHaveText(frozen ?? '');
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(page.locator('#pause')).toBeHidden();
  await page.keyboard.press('Escape');
  await page.locator('#pause').getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('button', { name: 'Quick race' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('four cars race on any track, against rivals or between four people', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto('/?track=harbor-street-circuit');
  await page.getByRole('button', { name: 'Quick race' }).click();
  await page.getByRole('radio', { name: '4 cars' }).click();
  await page.getByRole('radiogroup', { name: 'Lane' }).getByRole('radio', { name: '3' }).click();
  await page.getByRole('button', { name: 'Start race' }).click();
  await pastLoading(page);
  // Lane 3 starts between two rivals, so both gaps show.
  await expect(page.locator('#rivalGaps .rival-gap')).toHaveCount(2);
  await expect(page.locator('#groupBoard')).toBeHidden();
  await expect(page.locator('#groupGo')).toBeHidden();
  await startFromLights(page);

  // Four people: each key lights only its own GO button.
  await page.keyboard.press('Escape');
  await page.locator('#pause').getByRole('button', { name: 'Menu' }).click();
  await expect(page.locator('#groupBoard')).toBeHidden();
  await page.getByRole('button', { name: 'Quick race' }).click();
  await page.getByRole('radio', { name: '4 people' }).click();
  await page.getByRole('button', { name: 'Start race' }).click();
  await pastLoading(page);
  await expect(page.locator('#introFour')).toBeVisible();
  await expect(page.locator('#groupBoard .group-row')).toHaveCount(4);
  await expect(page.locator('#dial')).toBeHidden();
  const buttons = page.locator('#groupGo .group-go-btn');
  for (const [i, key] of ['KeyW', 'KeyV', 'KeyP', 'ArrowUp'].entries()) {
    await page.keyboard.down(key);
    await expect(buttons.nth(i)).toHaveClass(/on/);
    await expect(page.locator('#groupGo .on')).toHaveCount(1);
    await page.keyboard.up(key);
  }
  expect(errors).toEqual([]);
});

test('settings keep sound, camera and graphics across a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('radio', { name: 'Off' }).click();
  await page.getByRole('radio', { name: 'Table view' }).click();
  // Changing the graphics reloads the page, back to Settings.
  const reloaded = page.waitForEvent('load');
  await page.getByRole('radio', { name: 'Performance' }).click();
  await reloaded;
  await expect(page.getByRole('radio', { name: 'Off' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('radio', { name: 'Table view' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(page.getByRole('radio', { name: 'Performance' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await page.getByRole('button', { name: 'Back' }).click();
  await startQuickRace(page);
  await expect(page.locator('#camName')).toHaveText('Table view');
});

test('settings lead to a problem report and the credits, and no other site is asked for anything', async ({
  page,
  baseURL,
}) => {
  const elsewhere: string[] = [];
  page.on('request', (request) => {
    const { protocol, origin } = new URL(request.url());
    if (protocol.startsWith('http') && origin !== new URL(baseURL ?? '').origin) {
      elsewhere.push(request.url());
    }
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('link', { name: 'Report a problem' })).toHaveAttribute(
    'href',
    /body=.*Version/,
  );
  await page.getByRole('button', { name: 'Credits and privacy' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy' })).toBeVisible();
  const licenses = await page.request.get('/licenses.txt');
  expect(await licenses.text()).toContain('SIL Open Font License');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('button', { name: 'Reset saved data' })).toBeVisible();
  expect(elsewhere).toEqual([]);
});

test('the debug menu is only there with ?testing', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Debug' })).toHaveCount(0);
  await page.keyboard.press('Backquote');
  await expect(page.locator('.debug-stats')).toBeHidden();
});

test('debug menu: counter, coins, unlocks and a graphics override', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto('/?testing');
  await page.getByRole('button', { name: 'Debug' }).click();
  await page.getByRole('button', { name: '+1000 coins' }).click();
  await expect(page.getByText(/You have 1,?\d{3} coins/)).toBeVisible();
  await page.getByRole('button', { name: 'Unlock all cars and tracks' }).click();
  await page.getByRole('button', { name: 'Open all cup levels' }).click();
  const counter = page.getByRole('radiogroup', { name: 'Frame rate counter' });
  await counter.getByRole('radio', { name: 'On' }).click();
  await expect(page.locator('.debug-stats')).toContainText('fps');

  // A graphics change reloads the game back to this menu, with everything kept.
  const shadows = page.getByRole('radiogroup', { name: 'Shadows' });
  const reloaded = page.waitForEvent('load');
  await shadows.getByRole('radio', { name: 'Drawn once' }).click();
  await reloaded;
  await expect(shadows.getByRole('radio', { name: 'Drawn once' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(page.locator('.debug-stats')).toContainText('overrides');
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByText(/Cars (\d+)\/\1/)).toBeVisible();
  expect(errors).toEqual([]);
});

test('debug menu: driving physics sliders over a race', async ({ page }) => {
  await page.goto('/?testing');
  await page.getByRole('button', { name: 'Debug' }).click();
  const toggle = page.getByRole('radiogroup', { name: 'Driving physics' });
  await toggle.getByRole('radio', { name: 'On' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  const panel = page.locator('.debug-driving');
  await expect(panel).toHaveCount(0);

  await startQuickRace(page);
  const drag = panel.getByRole('slider', { name: 'Sliding slows the car' });
  await expect(drag).toHaveValue('1');
  await drag.fill('2');
  await expect(panel.locator('.is-changed')).toHaveText(/200%/);
  // Presses on the panel are not the gas: the start lights still wait for one.
  await expect(page.locator('#intro')).toBeVisible();
  await panel.getByRole('button', { name: 'Reset' }).click();
  await expect(panel.locator('.is-changed')).toHaveCount(0);
});

test('garage picks a car and paint, then opens the test track', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto('/');
  await pastLoading(page);
  await page.keyboard.press('KeyG');
  const garage = page.locator('#garage');
  await expect(garage).toBeVisible();
  await expect(page.locator('#intro')).toBeHidden();

  await showCar(garage, 'Porsche 911');
  // A new player can't get the 911 yet: instead of Race it says what it takes.
  await expect(garage.getByRole('button', { name: 'Race' })).toHaveCount(0);
  await expect(garage.getByRole('button', { name: 'Win class A' })).toBeDisabled();

  await garage.getByRole('tab', { name: 'Paint' }).click();
  const teal = garage.getByRole('radiogroup', { name: 'Body color' }).getByRole('radio', {
    name: 'Teal',
  });
  await teal.click();
  await expect(teal).toHaveAttribute('aria-checked', 'true');

  await garage.getByRole('button', { name: 'Test drive' }).click();
  await expect(garage).toBeHidden();
  await expect(page.locator('#introTest')).toBeVisible();
  await expect(page.locator('#statName')).toHaveText('Porsche 911');
  await expect(page.locator('#rival')).toHaveText('Ghost: drive a lap');

  await pastLoading(page);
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

test('garage switches between Parts and Paint, and swaps cars with the shelf', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto('/');
  await pastLoading(page);
  await page.keyboard.press('KeyG');
  const garage = page.locator('#garage');
  const engine = garage.getByRole('tab', { name: 'Engine: stock' });
  const pots = garage.getByRole('radiogroup', { name: 'Body color' });
  await expect(engine).toBeVisible();
  await expect(pots).toHaveCount(0);

  await garage.getByRole('tab', { name: 'Paint' }).click();
  await expect(engine).toHaveCount(0);
  await expect(pots.getByRole('radio')).toHaveCount(12);

  // The shelf's car comes to the mat and the Civic takes its place.
  await garage.getByRole('button', { name: 'Volkswagen Bus, 800 coins' }).click();
  await expect(garage.getByRole('heading', { name: 'Volkswagen Bus' })).toBeVisible();
  await expect(garage.getByRole('button', { name: /^Honda Civic.*class B/ })).toBeVisible();
  await garage.getByRole('button', { name: 'More cars' }).click();
  await expect(garage.getByRole('button', { name: /^Ferrari F40/ })).toBeVisible();

  // The number's buttons take the pots' place.
  await garage.getByRole('tab', { name: 'Number' }).click();
  await expect(garage.locator('.garage-pots')).toBeHidden();
  await garage.getByRole('button', { name: 'Higher race number' }).click();
  await expect(garage.locator('.garage-number-value')).toHaveText('64');

  await garage.getByRole('tab', { name: 'Parts' }).click();
  await expect(engine).toBeVisible();
  await expect(garage.getByRole('radio', { name: /Street tune/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('parts are bought, fitted and kept per car', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await seedSave(page, { coins: 2000 });
  await page.goto('/');
  await pastLoading(page);
  await page.keyboard.press('KeyG');
  const garage = page.locator('#garage');
  await expect(garage).toBeVisible();

  // The Civic opens on the Parts tab with the engine slot picked.
  const speed = garage.getByRole('meter', { name: /^Speed/ });
  await expect(speed).toHaveAttribute('aria-label', 'Speed 3 of 10');
  await garage.getByRole('radio', { name: /Street tune/ }).click();
  // The preview shows the change before anything is bought.
  await expect(speed).toHaveAttribute('aria-label', 'Speed 4 of 10');
  await expect(garage.locator('.garage-upgrades')).toHaveText('0 → 1 of 3 upgrades');
  await garage.getByRole('button', { name: 'Buy and fit · 600' }).click();
  await expect(garage.locator('.coin-badge')).toContainText('1,400');
  await expect(garage.getByRole('button', { name: 'Fitted', exact: true })).toBeDisabled();
  await expect(garage.getByRole('tab', { name: 'Engine: Street tune' })).toBeVisible();

  // A locked car can't take parts yet.
  await showCar(garage, 'BMW M3');
  await garage.getByRole('radio', { name: /Street tune/ }).click();
  await expect(garage.getByRole('button', { name: 'Buy the car first' })).toBeDisabled();

  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('flatout.save') ?? '{}'));
  expect(saved.version).toBe(8);
  expect(saved.parts['civic-type-r']).toEqual({
    owned: ['street-tune'],
    fitted: { engine: 'street-tune' },
  });
  expect(errors).toEqual([]);
});

test('the loading screen covers startup and the building of a race', async ({ page }) => {
  // Hold the game's code back, as a slow connection would.
  let release = () => {};
  const held = new Promise<void>((done) => (release = done));
  await page.route('**/assets/*.js', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  const loading = page.locator('#loading');
  await expect(loading).toBeVisible();
  release();
  await expect(loading).toBeHidden();

  await page.getByRole('button', { name: 'Quick race' }).click();
  await page.getByRole('button', { name: 'Start race' }).click();
  await expect(page.locator('#loadingNote')).toHaveText('Pinewood Park');
  await expect(loading).toBeHidden();
  await expect(page.locator('#introRace')).toBeVisible();
});

test('a time trial runs on the centre slot and shows the medal times', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/');
  await page.getByRole('button', { name: 'Time trial' }).click();
  await expect(page.locator('.medal-targets')).toContainText('0:19.70');
  await page.getByRole('button', { name: 'Start time trial' }).click();
  await expect(page.locator('#introTrial')).toBeVisible();
  await expect(page.locator('#introTrialTargets')).toContainText('0:23.00');
  await expect(page.locator('#rival')).toHaveText('Bronze 0:23.00');

  await pastLoading(page);
  await page.keyboard.down('Space');
  await expect(page.locator('#intro')).toBeHidden();
  await expect
    .poll(async () => parseInt((await page.locator('#spd').textContent()) ?? '0', 10))
    .toBeGreaterThan(10);
  await page.keyboard.up('Space');

  // Esc pauses, and Esc again resumes; Menu on the pause card leaves.
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeHidden();
  await page.keyboard.press('Escape');
  await page.locator('#pause').getByRole('button', { name: 'Menu' }).click();
  await expect(page.getByRole('button', { name: 'Time trial' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('a new player has locked tracks and cars, and a won class B stage opens the M3', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Quick race' }).click();
  const start = page.locator('.start-btn');
  await expect(start).toBeEnabled();
  // Locked tracks and cars can be picked to look at, but Start says why it is blocked.
  await page.getByRole('radio', { name: /^Summit Hill Climb/ }).click();
  await expect(start).toBeDisabled();
  await expect(start).toHaveText('Track locked');
  await page.getByRole('radio', { name: /^Pinewood Park/ }).click();
  await page.getByRole('radio', { name: /M3/ }).click();
  await expect(start).toHaveText('Buy this car first');
  await page.getByRole('button', { name: 'Back' }).click();

  // Coins alone don't buy a class A car: the class B stage comes first.
  await seedSave(page, { coins: 2500 });
  await page.reload();
  await pastLoading(page);
  await expect(page.locator('.coin-badge').first()).toContainText('2,500');
  await page.keyboard.press('KeyG');
  const garage = page.locator('#garage');
  await showCar(garage, 'BMW M3');
  await expect(garage.getByRole('button', { name: 'Win class B' })).toBeDisabled();
  await expect(garage.locator('.garage-stage-note')).toContainText('0 of 3 won');
  await page.keyboard.press('Escape');

  await seedSave(page, {
    coins: 2500,
    classWins: { B: ['pinewood-park', 'summit-hill-climb', 'harbor-street-circuit'] },
  });
  await page.reload();
  await pastLoading(page);
  await page.keyboard.press('KeyG');
  await showCar(garage, 'BMW M3');
  await expect(garage.getByRole('button', { name: 'Race' })).toHaveCount(0);
  await garage.getByRole('button', { name: 'Buy for 2,000 coins' }).click();
  await expect(garage.getByRole('button', { name: /^Race/ })).toBeEnabled();
  await expect(garage.locator('.coin-badge')).toContainText('500');

  // Race opens quick race setup with the M3 already picked.
  await garage.getByRole('button', { name: /^Race/ }).click();
  await expect(garage).toBeHidden();
  await expect(page.getByRole('radio', { name: /M3/ })).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('.start-btn')).toBeEnabled();
});

test('text on screen cannot be selected by a long press or drag', async ({ page }) => {
  await page.goto('/');
  await startQuickRace(page);
  // Triple-click the intro text and drag across the lap card: nothing stays selected.
  // (The intro lets touches through to the game, so click by position.)
  const text = await page.locator('#introRace p').first().boundingBox();
  if (text) await page.mouse.click(text.x + 20, text.y + text.height / 2, { clickCount: 3 });
  expect(await page.evaluate(() => document.getSelection()?.toString() ?? '')).toBe('');
  const box = await page.locator('#clock').boundingBox();
  if (box) {
    await page.mouse.move(box.x + 4, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 4, box.y + box.height - 10, { steps: 5 });
    await page.mouse.up();
  }
  expect(await page.evaluate(() => document.getSelection()?.toString() ?? '')).toBe('');
  // Even a selection made by script is cleared by the next touch.
  await page.evaluate(() => {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector('#introRace h1') as Node);
    document.getSelection()?.addRange(range);
  });
  await page.mouse.click(5, 5);
  expect(await page.evaluate(() => document.getSelection()?.toString() ?? '')).toBe('');
});

test('a cup is entered from the title, its first race run and the points shown', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  // One lap of the short demo circuit keeps the race quick.
  await page.goto('/?track=demo-circuit&laps=1');
  await page.getByRole('button', { name: /^Cups/ }).click();
  // Only Pinecone Cup class B is open to a new player in the class B starter.
  await expect(page.locator('.cup-poster.carousel')).toContainText('to open');
  await page.getByRole('button', { name: 'Choose your car' }).click();
  await page.getByRole('button', { name: 'Meet the drivers' }).click();
  await expect(page.locator('.cup-driver')).toHaveCount(4);
  await page.getByRole('button', { name: 'Start race 1' }).click();
  await expect(page.locator('#menu')).toBeHidden();
  // A cup race has to be raced to the end.
  await pastLoading(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  await expect(page.locator('#pRestart')).toBeHidden();
  await page.keyboard.press('Escape');
  await startFromLights(page);
  const menu = page.locator('#menu');
  for (let i = 0; i < 90 && !(await menu.isVisible()); i++) {
    await pastLoading(page);
    await page.keyboard.down('Space');
    await page.waitForTimeout(600);
    await page.keyboard.up('Space');
    await page.waitForTimeout(200);
  }
  await expect(menu).toBeVisible({ timeout: 20_000 });
  // First this race's result, then the points table, then on to race two.
  await expect(page.locator('.cup-result')).toHaveCount(4);
  await page.getByRole('button', { name: 'Cup standings' }).click();
  await expect(page.locator('.cup-standing')).toHaveCount(4);
  await expect(page.getByRole('button', { name: 'Next race' })).toBeVisible();
  await expect(page.locator('#results')).toBeHidden();
  expect(errors).toEqual([]);
});

for (const [width, height] of [
  [1280, 720],
  [390, 664],
  [844, 390],
]) {
  test(`race setup fits a ${width} by ${height} window and only its lists scroll`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    await expect(page.locator('#loading')).toBeHidden({ timeout: 30_000 });
    const overflow = () =>
      page.locator('.menu').evaluate((menu) => menu.scrollHeight - menu.clientHeight);
    const cars = page.locator('.car-cards');
    const scrolled = () => cars.evaluate((list) => list.scrollLeft + list.scrollTop);

    await page.getByRole('button', { name: /^Quick race/ }).click();
    expect(await overflow()).toBeLessThanOrEqual(0);
    await expect(page.locator('.start-btn')).toBeInViewport({ ratio: 1 });

    // The last car is reached by scrolling the list, which stays there after a choice.
    await cars.getByRole('radio').last().click();
    const position = await scrolled();
    expect(position).toBeGreaterThan(0);
    await page.getByRole('radio', { name: '10', exact: true }).click();
    expect(await scrolled()).toBe(position);

    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^Time trial/ }).click();
    expect(await overflow()).toBeLessThanOrEqual(0);
    await expect(cars.locator('[aria-checked="true"]')).toBeInViewport({ ratio: 0.9 });
  });
}
