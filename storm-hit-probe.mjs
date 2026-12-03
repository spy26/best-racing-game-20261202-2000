// Storm-hit live check: race GP1 (stormIn 150s), answer the lap-2 pit
// call, keep driving past landfall, screenshot the top bar — 'STORM HIT'
// must appear exactly once, with no doubled/ghost text.
import { chromium } from 'playwright-core';

const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
const state = () => page.evaluate(() => {
  const m = window.__monsoon;
  return m ? { mode: m.mode(), lap: m.lap() } : null;
});
await page.goto('http://localhost:8901/', { waitUntil: 'networkidle' });
await page.keyboard.press('Enter');
await page.waitForTimeout(500);
await page.keyboard.press('Enter');
await page.waitForTimeout(500);
await page.keyboard.press('Enter'); // confirm setup -> countdown
await page.waitForTimeout(4000);
await page.keyboard.down('ArrowUp');
const raceStart = Date.now();
let answered = false;
while (Date.now() - raceStart < 175000) {
  const s = await state();
  if (!s) break;
  if (s.mode === 'yourcall' && !answered) {
    answered = true;
    await page.keyboard.press('1');
    await page.waitForTimeout(500);
    await page.keyboard.down('ArrowUp');
  }
  if (s.mode === 'raceend') break;
  await page.waitForTimeout(1000);
}
await page.screenshot({ path: '/tmp/storm-hit.png' });
const s = await state();
console.log('STATE:', JSON.stringify(s), 'wall s:', ((Date.now() - raceStart) / 1000).toFixed(0));
console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
await browser.close();
