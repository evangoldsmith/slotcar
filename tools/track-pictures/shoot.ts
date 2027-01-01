// Takes the menu picture of every race track and the link preview image (the
// title screen), and writes them over the old ones:
//   npm run track-pictures            all of them
//   npm run track-pictures desert     only tracks whose id contains "desert"
// Run it after changing how the tracks or cars look. The spots are in shots.ts.

import { chromium, type Browser } from '@playwright/test';
import { createServer } from 'vite';
import { SHOTS, type Shot } from './shots';

const PICTURE = { width: 1040, height: 1000 };
const JPEG_QUALITY = 85;
const LINK_PREVIEW = { width: 1200, height: 630 };
/** The title screen runs this long before its picture, ms. */
const TITLE_WAIT = 1500;

async function shootTrack(browser: Browser, base: string, id: string, shot: Shot): Promise<void> {
  const page = await browser.newPage({ viewport: PICTURE });
  await page.goto(`${base}tools/track-pictures/page.html?track=${id}`);
  await page.waitForFunction(() => window.takePicture);
  await page.evaluate((spot) => window.takePicture?.(spot), shot);
  const path = `src/ui/images/${id}.jpg`;
  await page.screenshot({ path, type: 'jpeg', quality: JPEG_QUALITY });
  await page.close();
  console.log(path);
}

async function shootTitle(browser: Browser, base: string): Promise<void> {
  const page = await browser.newPage({ viewport: LINK_PREVIEW });
  await page.goto(base);
  await page.waitForSelector('#loading.done', { state: 'attached' });
  // The debug button is only on the dev server.
  await page.addStyleTag({ content: '[aria-label="Debug"] { display: none !important; }' });
  await page.waitForTimeout(TITLE_WAIT);
  const path = 'public/og-image.jpg';
  await page.screenshot({ path, type: 'jpeg', quality: JPEG_QUALITY });
  await page.close();
  console.log(path);
}

const wanted = process.argv[2] ?? '';
const server = await createServer({ logLevel: 'error', server: { port: 0 } });
await server.listen();
const base = server.resolvedUrls?.local[0] ?? '';
const browser = await chromium.launch();
try {
  for (const [id, shot] of Object.entries(SHOTS)) {
    if (id.includes(wanted)) await shootTrack(browser, base, id, shot);
  }
  if (!wanted) await shootTitle(browser, base);
} finally {
  await browser.close();
  await server.close();
}
