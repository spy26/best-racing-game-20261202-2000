// Autopilot probe: a decent-human proxy for GP1 (Sudirman). Steers toward
// the racing line, brakes early for sharp corners, boosts on straights
// with nitro banked. Answers YOUR CALL with PIT. Logs lap times and the
// finish position — the balance question is whether a steering driver can
// beat the AI that a throttle-only driver loses to by ~30s/lap.
import { chromium } from 'playwright-core';

const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
const tele = () => page.evaluate(() => {
  const m = window.__monsoon;
  if (!m) return null;
  return { mode: m.mode(), lap: m.lap(), pos: m.pos(), car: m.car(), road: m.road() };
});
const sleep = (ms) => page.waitForTimeout(ms);
await page.goto('http://localhost:8901/', { waitUntil: 'networkidle' });
await page.keyboard.press('Enter');
await sleep(500);
await page.keyboard.press('Enter');
await sleep(500);
await page.keyboard.press('Enter'); // confirm setup -> countdown
await sleep(4000);

let steering = null; // 'left' | 'right' | null
let braking = false;
let boosting = false;
const setSteer = async (s) => {
  if (s === steering) return;
  if (steering === 'left') await page.keyboard.up('ArrowLeft');
  if (steering === 'right') await page.keyboard.up('ArrowRight');
  steering = s;
  if (s === 'left') await page.keyboard.down('ArrowLeft');
  if (s === 'right') await page.keyboard.down('ArrowRight');
};
const setBrake = async (b) => {
  if (b === braking) return;
  braking = b;
  if (b) await page.keyboard.down('ArrowDown');
  else await page.keyboard.up('ArrowDown');
};
const setBoost = async (b) => {
  if (b === boosting) return;
  boosting = b;
  if (b) await page.keyboard.down('Space');
  else await page.keyboard.up('Space');
};

await page.keyboard.down('ArrowUp'); // throttle
const t0 = Date.now();
const laps = [];
let lastLap = 1;
let answered = false;
let done = false;
const deadline = Date.now() + 420000;
while (Date.now() < deadline && !done) {
  const t = await tele();
  if (!t) break;
  if (t.mode === 'yourcall' && !answered) {
    answered = true;
    await setSteer(null);
    await setBrake(false);
    await setBoost(false);
    await page.keyboard.press('1'); // PIT
    await sleep(500);
    await page.keyboard.down('ArrowUp');
    console.log(((Date.now() - t0) / 1000).toFixed(1) + 's YOUR CALL -> PIT');
    continue;
  }
  if (t.mode === 'raceend') { done = true; break; }
  if (t.mode !== 'racing') { await sleep(200); continue; }
  if (t.lap !== lastLap) {
    laps.push({ lap: lastLap, at: ((Date.now() - t0) / 1000).toFixed(1), pos: t.pos });
    console.log(((Date.now() - t0) / 1000).toFixed(1) + 's lap ' + t.lap + '/' + 3 + ' pos P' + t.pos);
    lastLap = t.lap;
  }
  const car = t.car;
  const road = t.road;
  if (car && road) {
    // Steer toward the racing line (-curve * 0.18, clamped to +-0.6).
    const target = Math.max(-0.6, Math.min(0.6, -road.curveAhead * 0.18));
    const err = target - car.x;
    await setSteer(err > 0.08 ? 'right' : err < -0.08 ? 'left' : null);
    // Brake early for a sharp corner ahead while fast.
    await setBrake(Math.abs(road.curveAhead) > 0.45 && car.speedFrac > 0.72);
    // Boost on a straight with a full tank.
    await setBoost(car.nitro > 80 && Math.abs(road.curveAhead) < 0.2 && car.speedFrac > 0.5);
  }
  await sleep(100);
}
await page.keyboard.up('ArrowUp');
await setSteer(null);
await setBrake(false);
await setBoost(false);
const fin = await tele();
console.log('FINISH:', JSON.stringify(fin));
console.log('LAPS:', JSON.stringify(laps));
await page.screenshot({ path: '/tmp/autopilot-gp1-raceend.png' });
console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
await browser.close();
