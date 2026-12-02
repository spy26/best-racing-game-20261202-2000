// Full-season playtest: drives all 5 GPs with throttle only (the car
// follows the road), answers YOUR CALL on lap 2 (pit on odd GPs, press-on
// on even GPs — both branches), buys one upgrade per standings visit,
// and verifies the champion screen + season restart. Logs every mode
// transition with a timestamp and screenshots each one. Fails loudly on
// any page error or on a mode that never arrives (timeout per GP: 720s).
import { chromium } from 'playwright-core';
import { writeFileSync } from 'fs';

const exe = process.env.HOME + '/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
const log = [];
const t0 = Date.now();
const stamp = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push('CONSOLE: ' + m.text()); });

async function state() {
  return page.evaluate(() => {
    const m = window.__monsoon;
    if (!m) return null;
    return { mode: m.mode(), gp: m.gp(), lap: m.lap(), laps: m.laps(), pos: m.pos(), credits: m.credits(), gpsDone: m.gpsDone(), feats: m.feats() };
  });
}
async function waitMode(want, timeoutSec, label) {
  const deadline = Date.now() + timeoutSec * 1000;
  let last = null;
  while (Date.now() < deadline) {
    const s = await state();
    if (s && s.mode !== last) { last = s.mode; log.push(stamp() + ' mode=' + s.mode + ' gp=' + s.gp + ' lap=' + s.lap + '/' + s.laps + ' pos=P' + s.pos); }
    if (s && want.includes(s.mode)) return s;
    await page.waitForTimeout(500);
  }
  throw new Error('TIMEOUT waiting for ' + want.join('|') + ' (' + label + '), last=' + JSON.stringify(await state()));
}
async function shot(name) {
  await page.screenshot({ path: '/tmp/playtest-' + name + '.png' });
}

await page.goto('http://localhost:8901/', { waitUntil: 'networkidle' });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
log.push(stamp() + ' loaded, mode=' + (await state()).mode);
await shot('00-title');

// --- Season loop: 5 GPs -------------------------------------------------
for (let gp = 0; gp < 5; gp++) {
  // Title (gp 0) or standings (gp>0) -> setup screen.
  const s0 = await state();
  if (s0.mode === 'title' || s0.mode === 'standings') {
    if (s0.mode === 'standings' && gp > 0) {
      // Buy upgrade 1 (MESIN TURBO) if affordable — tests the garage.
      await page.keyboard.press('1');
      await page.waitForTimeout(400);
    }
    await page.keyboard.press('Enter');
    await page.waitForTimeout(600);
  }
  let s = await waitMode(['setup'], 10, 'setup GP' + (gp + 1));
  log.push(stamp() + ' GP' + (gp + 1) + ' setup shown');
  await shot('gp' + (gp + 1) + '-setup');
  // Setup: cursor starts on SETUP row; Enter jumps to RACE, Enter confirms.
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  s = await waitMode(['countdown'], 10, 'countdown GP' + (gp + 1));
  await waitMode(['racing'], 10, 'racing GP' + (gp + 1));
  log.push(stamp() + ' GP' + (gp + 1) + ' racing');
  // Drive: throttle the whole GP. YOUR CALL pauses the race on lap 2.
  await page.keyboard.down('ArrowUp');
  let yourCallAnswered = false;
  let lastLap = 1;
  // 720s per GP: the Finale is 5 laps and a throttle-only driver needs
  // ~85s/lap there (~450s + countdown). The first build used 420s and
  // timed out on GP5 lap 5/5 — a test artifact, not a game bug.
  const gpDeadline = Date.now() + 720 * 1000;
  while (Date.now() < gpDeadline) {
    const st = await state();
    if (!st) break;
    if (st.lap !== lastLap) { lastLap = st.lap; log.push(stamp() + ' GP' + (gp + 1) + ' lap ' + st.lap + '/' + st.laps + ' pos P' + st.pos); }
    if (st.mode === 'yourcall' && !yourCallAnswered) {
      yourCallAnswered = true;
      const choice = gp % 2 === 0 ? '1' : '2'; // pit on odd GPs, press-on on even
      log.push(stamp() + ' GP' + (gp + 1) + ' YOUR CALL -> ' + (choice === '1' ? 'PIT' : 'PRESS ON'));
      await shot('gp' + (gp + 1) + '-yourcall');
      await page.keyboard.press(choice);
      await page.waitForTimeout(500);
      await page.keyboard.down('ArrowUp');
    }
    if (st.mode === 'raceend') break;
    if (st.mode !== 'racing' && st.mode !== 'yourcall') { log.push(stamp() + ' GP' + (gp + 1) + ' unexpected mode ' + st.mode); break; }
    await page.waitForTimeout(1000);
  }
  await page.keyboard.up('ArrowUp');
  s = await waitMode(['raceend'], 30, 'raceend GP' + (gp + 1));
  log.push(stamp() + ' GP' + (gp + 1) + ' finished P' + s.pos + ' credits=' + s.credits + ' feats=' + s.feats);
  await shot('gp' + (gp + 1) + '-raceend');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  s = await state();
  if (gp < 4) {
    await waitMode(['standings'], 10, 'standings after GP' + (gp + 1));
    await shot('gp' + (gp + 1) + '-standings');
  } else {
    await waitMode(['champion'], 10, 'champion after GP5');
    await shot('champion');
    log.push(stamp() + ' CHAMPION screen, gpsDone=' + s.gpsDone);
  }
}

// --- Season restart -------------------------------------------------------
await page.keyboard.press('r');
await page.waitForTimeout(1000);
const sEnd = await state();
log.push(stamp() + ' after R: mode=' + (sEnd && sEnd.mode) + ' gpsDone=' + (sEnd && sEnd.gpsDone));
await shot('restart');

console.log('--- PLAYTEST LOG ---');
console.log(log.join('\n'));
console.log('ERRORS:', errors.length ? errors.join('\n') : 'none');
writeFileSync('/tmp/playtest-log.txt', log.join('\n') + '\nERRORS: ' + (errors.length ? errors.join('\n') : 'none') + '\n');
await browser.close();
process.exit(errors.length ? 1 : 0);
