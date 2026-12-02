// Smoke test: load the real game (no ?shot), drive title -> setup -> race,
// and fail loudly on any console error / page error.
import { chromium } from 'playwright-core';

const url = process.argv[2] || 'http://localhost:8901/';
const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({
  executablePath: exe,
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE: ' + m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
await page.screenshot({ path: '/tmp/smoke-title.png' });
// Title -> setup screen (Enter).
await page.keyboard.press('Enter');
await page.waitForTimeout(800);
await page.screenshot({ path: '/tmp/smoke-setup.png' });
// Setup: move cursor to RACE row and confirm (waits between presses so
// each lands in its own frame).
await page.keyboard.press('ArrowDown');
await page.waitForTimeout(250);
await page.keyboard.press('ArrowDown');
await page.waitForTimeout(250);
await page.keyboard.press('Enter');
await page.waitForTimeout(500);
await page.screenshot({ path: '/tmp/smoke-countdown.png' });
// Countdown -> racing: hold throttle for 6 seconds.
await page.keyboard.down('ArrowUp');
for (let i = 0; i < 12; i++) {
  await page.waitForTimeout(500);
  if (i === 6) await page.keyboard.press('Space'); // nitro
}
await page.keyboard.up('ArrowUp');
await page.screenshot({ path: '/tmp/smoke-race.png' });
const state = await page.evaluate(() => ({
  mode: window.__gameMode || null,
  shotReady: !!window.__shotReady,
  hasCanvas: !!document.getElementById('game'),
}));
console.log('STATE:', JSON.stringify(state));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
await browser.close();
process.exit(errors.length ? 1 : 0);
