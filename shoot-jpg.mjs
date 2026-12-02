// Screenshot helper for MONSOON GP (JPEG output, stays under the 256 KiB cap).
// Usage: node shoot-jpg.mjs <baseUrl> <outDir> <shotQuery1> [shotQuery2 ...]
// Uses playwright-core from ~/workspace/makefun/node_modules + cached Chromium.
import { chromium } from 'playwright-core';

const [,, base, outDir, ...queries] = process.argv;
if (!base || !outDir || queries.length === 0) {
  console.error('usage: node shoot-jpg.mjs <baseUrl> <outDir> <query...>');
  process.exit(2);
}
const names = ['1-staging.jpg', '2-pit.jpg', '3-standings.jpg', '4-storm.jpg'];
const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE ERROR:', m.text()); });
page.on('pageerror', (e) => console.log('PAGE ERROR:', String(e)));
for (let i = 0; i < queries.length; i++) {
  const url = base + queries[i];
  await page.goto(url, { waitUntil: 'load', timeout: 30000 });
  try {
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 15000 });
  } catch (e) {
    console.log(`shot ${i + 1}: __shotReady never fired for ${queries[i]} — capturing anyway`);
  }
  await page.waitForTimeout(400);
  const file = `${outDir}/${names[i]}`;
  await page.screenshot({ path: file, type: 'jpeg', quality: 82 });
  console.log(`saved ${file} from ${url}`);
}
await browser.close();
