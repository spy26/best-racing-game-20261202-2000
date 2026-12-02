// ============================================================================
// MONSOON GP — nitro.js
// The nitro economy. Nitro is EARNED, never given:
//   near-miss +15, clean corner +10, drift banked at 1 pt = 0.02 nitro,
//   fastest sector +5. It is SPENT on the Space bar: a big speed boost that
//   drains 34 units/second, and it gates the shortcut (needs >= 50%).
// The meter in the HUD is the economy made visible.
// ============================================================================

import { clamp } from './rng.js';
import { TUNE } from './config.js';

/** Fresh nitro state. max comes from upgrades (base 100). */
export function createNitro(max) {
  return {
    amount: 35, // start with a little, not a full tank: earn the rest
    max,
    burning: false,
    burnTime: 0,
    totalBurned: 0,
    uses: 0,
    earned: 0,
    spent: 0,
    // Flash when the shortcut gate opens/closes.
    gateOpen: false,
    gateWasOpen: false,
  };
}

/** Earn nitro from an event. Returns the amount actually added (cap-aware). */
export function earnNitro(nitro, amount, reason) {
  const before = nitro.amount;
  nitro.amount = clamp(nitro.amount + amount, 0, nitro.max);
  const added = nitro.amount - before;
  nitro.earned += added;
  return { added, reason, capped: nitro.amount >= nitro.max };
}

/** Burn nitro for one frame. Returns true while actually boosting. */
export function burnNitro(nitro, dt, canBurn) {
  if (!canBurn || nitro.amount <= 0) {
    nitro.burning = false;
    return false;
  }
  nitro.burning = true;
  nitro.burnTime += dt;
  nitro.totalBurned += TUNE.nitroDrain * dt;
  nitro.spent += TUNE.nitroDrain * dt;
  nitro.amount = Math.max(0, nitro.amount - TUNE.nitroDrain * dt);
  if (nitro.amount <= 0) nitro.burning = false;
  return nitro.burning;
}

/** The shortcut gate: open only at >= 50% nitro. Tracks edge transitions. */
export function updateGate(nitro) {
  nitro.gateWasOpen = nitro.gateOpen;
  nitro.gateOpen = nitro.amount >= nitro.max * 0.5;
  return nitro.gateOpen && !nitro.gateWasOpen; // true on the opening edge
}

/** Drift points convert to nitro when a drift ends (banked). */
export function bankDriftNitro(nitro, driftPoints) {
  const converted = Math.min(20, driftPoints * 0.02);
  return earnNitro(nitro, converted, 'drift');
}

/** Snapshot for the HUD: amount, max, fraction, gate state. */
export function nitroHud(nitro) {
  return {
    amount: Math.round(nitro.amount),
    max: nitro.max,
    frac: nitro.amount / nitro.max,
    burning: nitro.burning,
    gateOpen: nitro.gateOpen,
  };
}
