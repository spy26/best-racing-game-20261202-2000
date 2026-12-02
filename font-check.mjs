// Font check: verify the bundled MonsoonSans (@font-face from
// game/fonts/) actually loads and is the font the canvas uses.
import { chromium } from 'playwright-core';

const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto('http://localhost:8901/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
const fonts = await page.evaluate(async () => {
  await document.fonts.ready;
  return {
    monsoon400: document.fonts.check('400 20px MonsoonSans'),
    monsoon700: document.fonts.check('700 20px MonsoonSans'),
    loadedFaces: [...document.fonts].map((f) => f.family + ' ' + f.weight + ' ' + f.status),
  };
});
console.log(JSON.stringify(fonts, null, 1));
await browser.close();
