// Input-robustness probe: during a live race, hit every auxiliary key
// (M mute, C camera, Escape, P, Space nitro, arrows) and confirm the game
// keeps racing with zero page errors.
import { chromium } from 'playwright-core';

const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text()); });
await page.goto('http://localhost:8901/', { waitUntil: 'networkidle' });
await page.keyboard.press('Enter');
await page.waitForTimeout(500);
await page.keyboard.press('Enter');
await page.waitForTimeout(500);
await page.keyboard.press('Enter');
await page.waitForTimeout(4000);
await page.keyboard.down('ArrowUp');
await page.waitForTimeout(5000);
for (const k of ['KeyM', 'KeyC', 'Escape', 'KeyP', 'Space', 'ArrowLeft', 'ArrowRight', 'KeyM', 'KeyC']) {
  await page.keyboard.press(k);
  await page.waitForTimeout(400);
}
const s = await page.evaluate(() => {
  const m = window.__monsoon;
  return m ? { mode: m.mode(), lap: m.lap(), pos: m.pos() } : null;
});
console.log('STATE AFTER AUX KEYS:', JSON.stringify(s));
console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
await browser.close();
