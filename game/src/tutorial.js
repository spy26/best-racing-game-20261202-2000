// ============================================================================
// MONSOON GP — tutorial.js
// The in-game tutorial: 8 steps that advance when the player DOES the thing,
// not on a timer. Shown as a compact card at the top-centre of the screen
// during GP1, plus a rotating hint line at the bottom during every race.
// The tutorial never blocks the race — it teaches while you drive.
// ============================================================================

import { HINTS } from './config.js';
import { HINTS_EXTRA } from './data.js';

// All hints: the base bank plus the second bank (sectors, records, setup).
const ALL_HINTS = [...HINTS, ...HINTS_EXTRA];
import { TUTORIAL_STEPS } from './data.js';

/** Fresh tutorial state. */
export function createTutorial() {
  return {
    active: true,
    stepIndex: 0,
    done: {}, // step id -> true
    hintIndex: 0,
    hintTimer: 0,
    hintHold: 9, // seconds per hint
    shown: TUTORIAL_STEPS[0],
  };
}

/** The current step (null when the tutorial is finished). */
export function currentStep(tut) {
  if (!tut.active) return null;
  return TUTORIAL_STEPS[tut.stepIndex] || null;
}

/** Mark a step done and advance. Returns the completed step or null. */
export function completeStep(tut, id) {
  if (!tut.active) return null;
  const step = TUTORIAL_STEPS[tut.stepIndex];
  if (!step || step.id !== id) return null;
  tut.done[id] = true;
  tut.stepIndex++;
  tut.shown = TUTORIAL_STEPS[tut.stepIndex] || null;
  if (tut.stepIndex >= TUTORIAL_STEPS.length) tut.active = false;
  return step;
}

/**
 * Feed the tutorial live driving events; it completes steps as the player
 * performs them. `ev` is the per-frame event bag from the physics step.
 */
export function tutorialObserve(tut, ev, input, state) {
  if (!tut.active) return null;
  const step = currentStep(tut);
  if (!step) return null;
  switch (step.id) {
    case 'steer':
      if (Math.abs(input.steer) > 0.5) return completeStep(tut, 'steer');
      break;
    case 'throttle':
      if (input.throttle && state.speedFrac > 0.3) return completeStep(tut, 'throttle');
      break;
    case 'brake':
      if (ev.cleanCorner) return completeStep(tut, 'brake');
      break;
    case 'nitro':
      if (state.nitroBurning) return completeStep(tut, 'nitro');
      break;
    case 'drift':
      if (ev.driftEnd && ev.driftEnd.time > 1.2) return completeStep(tut, 'drift');
      break;
    case 'rain':
      if (ev.aquaplane) return completeStep(tut, 'rain');
      break;
    case 'pit':
      if (state.yourCallResolved) return completeStep(tut, 'pit');
      break;
    case 'shortcut':
      if (state.shortcutTaken) return completeStep(tut, 'shortcut');
      break;
    default:
      break;
  }
  return null;
}

/** Advance the rotating hint line. Returns the current hint text. */
export function stepHints(tut, dt) {
  tut.hintTimer += dt;
  if (tut.hintTimer >= tut.hintHold) {
    tut.hintTimer = 0;
    tut.hintIndex = (tut.hintIndex + 1) % ALL_HINTS.length;
  }
  return ALL_HINTS[tut.hintIndex];
}

/** Skip the tutorial entirely (button / key). */
export function skipTutorial(tut) {
  tut.active = false;
  tut.shown = null;
}

/** Draw the tutorial card (top-centre, compact, never covering the road). */
export function drawTutorialCard(ctx, tut, FONT) {
  const step = currentStep(tut);
  if (!step) return;
  const w = 460;
  const h = 86;
  const x = (1280 - w) / 2;
  const y = 70;
  ctx.fillStyle = 'rgba(6, 10, 20, 0.85)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(74, 222, 128, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#4ade80';
  ctx.font = '700 12px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('TUTORIAL ' + (tut.stepIndex + 1) + '/' + TUTORIAL_STEPS.length + ' — ' + step.title, x + 14, y + 22);
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 13px ' + FONT;
  ctx.fillText(step.keys, x + w - 14, y + 22);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#e8eefc';
  ctx.font = '400 12px ' + FONT;
  ctx.textAlign = 'left';
  // Wrap the step text to two lines.
  const words = step.text.split(' ');
  let line = '';
  let ly = y + 44;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > w - 28 && line) {
      ctx.fillText(line, x + 14, ly);
      line = word;
      ly += 16;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x + 14, ly);
  // Progress dots.
  for (let i = 0; i < TUTORIAL_STEPS.length; i++) {
    ctx.fillStyle = i < tut.stepIndex ? '#4ade80' : i === tut.stepIndex ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(x + 14 + i * 16, y + h - 10, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}
