// Autopilot probe (GP2 duel): plays GP1 (PIT), then GP2 Thamrin duel vs
// RAKA (PRESS ON). Steers toward the racing line, brakes early for sharp
// corners, boosts on straights. Logs lap times and finish positions — the
// duel is the headline GP2 objective, so a steering driver beating RAKA
// here is the strongest balance evidence.
import { chromium } from 'playwright-core';

const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
const tele = () => page.evaluate(() => {
  const m = window.__monsoon;
  if (!m) return null;
  return { mode: m.mode(), lap: m.lap(), laps: m.laps(), pos: m.pos(), car: m.car(), road: m.road() };
});
const sleep = (ms) => page.waitForTimeout(ms);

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
const releaseAll = async () => {
  await page.keyboard.up('ArrowUp');
  await setSteer(null);
  await setBrake(false);
  await setBoost(false);
};

async function driveGp(tag, yourCallChoice) {
  const t0 = Date.now();
  const laps = [];
  let lastLap = 1;
  let answered = false;
  let done = false;
  await page.keyboard.down('ArrowUp'); // throttle
  const deadline = Date.now() + 420000;
  while (Date.now() < deadline && !done) {
    const t = await tele();
    if (!t) break;
    if (t.mode === 'yourcall' && !answered) {
      answered = true;
      await releaseAll();
      await page.keyboard.press(yourCallChoice);
      await sleep(500);
      await page.keyboard.down('ArrowUp');
      console.log(tag, ((Date.now() - t0) / 1000).toFixed(1) + 's YOUR CALL -> ' + (yourCallChoice === '1' ? 'PIT' : 'PRESS ON'));
      continue;
    }
    if (t.mode === 'raceend') { done = true; break; }
    if (t.mode !== 'racing') { await sleep(200); continue; }
    if (t.lap !== lastLap) {
      laps.push({ lap: lastLap, at: ((Date.now() - t0) / 1000).toFixed(1), pos: t.pos });
      console.log(tag, ((Date.now() - t0) / 1000).toFixed(1) + 's lap ' + t.lap + '/' + t.laps + ' pos P' + t.pos);
      lastLap = t.lap;
    }
    const car = t.car;
    const road = t.road;
    if (car && road) {
      const target = Math.max(-0.6, Math.min(0.6, -road.curveAhead * 0.18));
      const err = target - car.x;
      await setSteer(err > 0.08 ? 'right' : err < -0.08 ? 'left' : null);
      await setBrake(Math.abs(road.curveAhead) > 0.45 && car.speedFrac > 0.72);
      await setBoost(car.nitro > 80 && Math.abs(road.curveAhead) < 0.2 && car.speedFrac > 0.5);
    }
    await sleep(100);
  }
  await releaseAll();
  const fin = await tele();
  console.log(tag, 'FINISH:', JSON.stringify(fin));
  console.log(tag, 'LAPS:', JSON.stringify(laps));
  await page.screenshot({ path: '/tmp/autopilot-' + tag.toLowerCase() + '-raceend.png' });
  return fin;
}

await page.goto('http://localhost:8901/', { waitUntil: 'networkidle' });
// Title -> setup -> countdown -> GP1.
await page.keyboard.press('Enter');
await sleep(500);
await page.keyboard.press('Enter');
await sleep(500);
await page.keyboard.press('Enter');
await sleep(4000);
await driveGp('GP1', '1');
// Race end -> standings -> setup -> countdown -> GP2.
await page.keyboard.press('Enter'); // raceend -> standings
await sleep(800);
await page.keyboard.press('Enter'); // standings -> setup
await sleep(600);
await page.keyboard.press('Enter'); // setup cursor -> RACE
await sleep(300);
await page.keyboard.press('Enter'); // confirm -> countdown
await sleep(4000);
await driveGp('GP2', '2');
console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
await browser.close();
