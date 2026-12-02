// Heap probe: load the real game, drive with throttle, sample
// performance.memory every 30s for 5 minutes. A steadily climbing
// usedJSHeapSize means the game leaks; a flat line means the run-2
// renderer crash was VM memory pressure, not the game.
import { chromium } from 'playwright-core';

const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
await page.goto('http://localhost:8901/', { waitUntil: 'networkidle' });
await page.keyboard.press('Enter'); // title -> setup
await page.waitForTimeout(500);
await page.keyboard.press('Enter'); // setup -> countdown
await page.waitForTimeout(4000);
await page.keyboard.down('ArrowUp'); // throttle
for (let i = 0; i <= 10; i++) {
  const m = await page.evaluate(() => {
    const p = performance.memory;
    return p ? { used: Math.round(p.usedJSHeapSize / 1048576), total: Math.round(p.totalJSHeapSize / 1048576) } : null;
  }).catch((e) => ({ error: String(e).slice(0, 60) }));
  console.log(`t=${i * 30}s`, JSON.stringify(m));
  await page.waitForTimeout(30000);
}
console.log('pageerrors:', JSON.stringify(errs));
await browser.close();
