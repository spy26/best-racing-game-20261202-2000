// ============================================================================
// MONSOON GP — rng.js
// Seeded RNG (mulberry32) + helpers. Every procedural decision in the game
// goes through here so staging shots and replays are deterministic.
// ============================================================================

import { MAX_SPEED } from './config.js';

/** mulberry32 — small, fast, deterministic seeded PRNG. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Create an RNG from a string seed (hashed) or a number. */
export function rngFrom(seed) {
  if (typeof seed === 'number') return mulberry32(seed);
  let h = 2166136261;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return mulberry32(h);
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}

export function rangeInt(rng, min, max) {
  return Math.floor(range(rng, min, max + 1));
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

export function pickWeighted(rng, entries) {
  // entries: [[weight, value], ...]
  let total = 0;
  for (const [w] of entries) total += w;
  let roll = rng() * total;
  for (const [w, v] of entries) {
    roll -= w;
    if (roll <= 0) return v;
  }
  return entries[entries.length - 1][1];
}

export function shuffle(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export function easeInOut(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/** Format seconds as M:SS.t */
export function fmtTime(sec) {
  if (!isFinite(sec) || sec <= 0) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}

/** Format a gap in seconds with sign, e.g. +0.42 or -1.23 */
export function fmtGap(sec) {
  const sign = sec >= 0 ? '+' : '-';
  return sign + Math.abs(sec).toFixed(2);
}

/** Format credits with thousands separators. */
export function fmtCredits(n) {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Format speed in km/h from world units/second. */
export function fmtSpeed(unitsPerSec) {
  return Math.round((unitsPerSec / MAX_SPEED) * 318);
}
