// Unit check for the storm top-bar fix: drawTopBar with a recording mock
// canvas context, assert 'STORM HIT' is drawn exactly once when stormHit
// is true (the old code drew the countdown text AND 'STORM HIT' at the
// same spot), and the countdown is drawn once when it is false.
import { drawTopBar } from './game/src/hud.js';

function mockCtx() {
  const calls = [];
  const ctx = new Proxy({}, {
    get(t, k) {
      if (k === 'fillText') return (str, x, y) => calls.push({ str, x, y });
      if (k === 'measureText') return () => ({ width: 10 });
      if (k === 'calls') return calls;
      return () => {};
    },
    set() { return true; },
  });
  ctx.calls = calls;
  return ctx;
}

const base = {
  gpIndex: 4, stormIn: 0, stormText: 'HIT', stormHit: true, rainLevel: 3,
  position: 2, lap: 2, totalLaps: 5, bestLap: 82.1, score: 1714,
  credits: 2100, featsUnlocked: 3,
};
const ctx1 = mockCtx();
drawTopBar(ctx1, base);
const hitDraws = ctx1.calls.filter((c) => c.str === 'STORM HIT').length;
const hitGhosts = ctx1.calls.filter((c) => c.str === 'HIT').length;
console.log('stormHit=true: STORM HIT draws =', hitDraws, ', HIT draws =', hitGhosts);
if (hitDraws !== 1 || hitGhosts !== 0) { console.log('FAIL'); process.exit(1); }

const ctx2 = mockCtx();
drawTopBar(ctx2, { ...base, stormIn: 45, stormText: '0:45', stormHit: false });
const cdDraws = ctx2.calls.filter((c) => c.str === '0:45').length;
const hitDraws2 = ctx2.calls.filter((c) => c.str === 'STORM HIT').length;
console.log('stormHit=false: countdown draws =', cdDraws, ', STORM HIT draws =', hitDraws2);
if (cdDraws !== 1 || hitDraws2 !== 0) { console.log('FAIL'); process.exit(1); }
console.log('PASS: storm top-bar draws exactly once in both states');
