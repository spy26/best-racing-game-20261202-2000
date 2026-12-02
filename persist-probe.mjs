// Persistence probe: finish GP1 (throttle-only), reload the page, and
// check the career (credits, gpsDone, feats) survived in localStorage.
import { chromium } from 'playwright-core';

const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
const state = () => page.evaluate(() => {
  const m = window.__monsoon;
  return m ? { mode: m.mode(), gp: m.gp(), credits: m.credits(), gpsDone: m.gpsDone(), feats: m.feats() } : null;
});
await page.goto('http://localhost:8901/', { waitUntil: 'networkidle' });
await page.keyboard.press('Enter');
await page.waitForTimeout(500);
await page.keyboard.press('Enter');
await page.waitForTimeout(500);
await page.keyboard.press('Enter'); // confirm setup -> countdown
await page.waitForTimeout(4000);
await page.keyboard.down('ArrowUp');
let answered = false;
const deadline = Date.now() + 420000;
while (Date.now() < deadline) {
  const s = await state();
  if (!s) break;
  if (s.mode === 'yourcall' && !answered) {
    answered = true;
    await page.keyboard.press('1'); // pit
    await page.waitForTimeout(500);
    await page.keyboard.down('ArrowUp');
  }
  if (s.mode === 'raceend') break;
  await page.waitForTimeout(1000);
}
const before = await state();
console.log('BEFORE RELOAD:', JSON.stringify(before));
// Go to standings, then reload the page entirely.
await page.keyboard.press('Enter');
await page.waitForTimeout(800);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const after = await page.evaluate(() => {
  const m = window.__monsoon;
  const stored = Object.keys(localStorage).map((k) => k + '=' + localStorage.getItem(k).slice(0, 120));
  return { hook: m ? { mode: m.mode(), credits: m.credits(), gpsDone: m.gpsDone(), feats: m.feats() } : null, stored };
});
console.log('AFTER RELOAD:', JSON.stringify(after, null, 1));
console.log('pageerrors:', JSON.stringify(errs));
await browser.close();
