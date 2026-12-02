// ============================================================================
// MONSOON GP — weather.js
// Rain, storm, lightning, puddles, fog. Four rain levels (0 drizzle .. 3
// monsoon) that change grip, visibility, spray and sound — the storm is a
// mechanic, not a backdrop. A countdown runs to storm landfall; when it
// hits, the rain level jumps and the track gets worse. Lightning flashes
// light the skyline and the wet road. Puddles are placed by the track
// builder and grow deeper as the rain rises.
// ============================================================================

import { clamp, range, rngFrom } from './rng.js';
import { RAIN_LEVELS } from './config.js';

/** Fresh weather state for one race. */
export function createWeather(gp, seed) {
  const rng = rngFrom(seed + ':weather:' + gp.id);
  return {
    gp,
    level: gp.rain,                 // current rain level 0..3
    baseLevel: gp.rain,             // level the GP starts at
    stormIn: gp.stormIn,           // seconds to storm landfall
    stormHit: false,
    // Lightning.
    flash: 0,                      // 0..1, decays each frame
    flashTimer: range(rng, 4, 14), // seconds to the next strike
    strikes: 0,
    // Rain drops (screen-space, simulated in the renderer).
    dropSeed: Math.floor(rng() * 1e9),
    // Fog / visibility.
    fog: RAIN_LEVELS[gp.rain].fog,
    // Wind pushes spray and rain sideways.
    wind: range(rng, -0.4, 0.4),
    rng,
  };
}

/** Advance the weather by dt seconds. Returns events {stormHit, lightning}. */
export function stepWeather(w, dt, raceRunning) {
  const events = {};
  if (!raceRunning) return events;
  // Storm countdown.
  if (!w.stormHit) {
    w.stormIn -= dt;
    if (w.stormIn <= 0) {
      w.stormHit = true;
      w.level = Math.min(3, w.level + 1);
      events.stormHit = true;
    }
  }
  // Lightning: more frequent as the rain level rises.
  w.flashTimer -= dt;
  if (w.flashTimer <= 0) {
    w.flash = 1;
    w.strikes++;
    w.flashTimer = range(w.rng, 6 - w.level, 16 - w.level * 2.5);
    events.lightning = true;
  }
  w.flash = Math.max(0, w.flash - dt * 2.2);
  // Fog follows the level.
  const targetFog = RAIN_LEVELS[w.level].fog;
  w.fog += (targetFog - w.fog) * Math.min(1, dt * 0.5);
  // Wind gusts.
  w.wind += (w.rng() - 0.5) * dt * 0.3;
  w.wind = clamp(w.wind, -0.8, 0.8);
  return events;
}

/** Current rain definition (drops, grip, spray, sky colours). */
export function rainDef(w) {
  return RAIN_LEVELS[w.level];
}

/** Grip multiplier from the rain level alone (before tyres/upgrades). */
export function rainGrip(w) {
  return RAIN_LEVELS[w.level].grip;
}

/** Puddle depth at a track position: base density x rain depth. */
export function puddleDepth(baseDensity, level) {
  return clamp(baseDensity * (0.55 + level * 0.45), 0, 1);
}

/** Storm countdown as M:SS. */
export function stormCountdown(w) {
  const s = Math.max(0, w.stormIn);
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return m + ':' + (sec < 10 ? '0' : '') + sec;
}

/** Sky gradient stops for the current weather (top, mid, bottom). */
export function skyColors(w) {
  const def = RAIN_LEVELS[w.level];
  return [def.skyTop, def.skyMid, def.skyBot];
}

/** How much of the screen the rain streaks cover (0..1). */
export function rainIntensity(w) {
  return RAIN_LEVELS[w.level].drops / 900;
}

/**
 * Rain drop field for the renderer: deterministic pseudo-random drops.
 * Returns an array of {x, y, len, speed} in screen space, count scaled
 * by the rain level. Seeded per frame so drops fall continuously.
 */
export function rainDrops(w, count, width, height, time) {
  const def = RAIN_LEVELS[w.level];
  const n = Math.floor(def.drops * (count / 900));
  const drops = [];
  const rng = rngFrom(w.dropSeed + Math.floor(time * 24));
  for (let i = 0; i < n; i++) {
    const x = rng() * width;
    const y = ((rng() * height + time * (700 + def.drops * 0.4)) % height);
    drops.push({
      x: x + w.wind * 60,
      y,
      len: 9 + def.drops * 0.012,
      speed: 700 + def.drops * 0.4,
      alpha: 0.12 + (w.level / 3) * 0.25,
    });
  }
  return drops;
}

// ---------------------------------------------------------------------------
// Storm-front progression: the storm does not arrive all at once. It builds
// in stages — distant lightning, rising wind, then the wall of water.
// These helpers let the weather system stage the arrival so the player
// feels it coming before it hits.
// ---------------------------------------------------------------------------

/** Storm stages, by seconds remaining to landfall. */
export function stormStage(secondsLeft) {
  if (secondsLeft > 90) return { stage: 0, name: 'DISTANT', desc: 'Lightning on the horizon. The sea is coming.' };
  if (secondsLeft > 45) return { stage: 1, name: 'APPROACHING', desc: 'Wind rising, clouds blackening. It is close now.' };
  if (secondsLeft > 15) return { stage: 2, name: 'IMMINENT', desc: 'The wall of water is here. Brace.' };
  return { stage: 3, name: 'LANDFALL', desc: 'The storm is on the track.' };
}

/** Wind strength 0..1 from the storm stage (drives spray + rain angle). */
export function stormWind(secondsLeft, level) {
  const base = level / 3;
  const urgency = secondsLeft < 45 ? 1 - secondsLeft / 45 : 0;
  return Math.min(1, base * 0.6 + urgency * 0.4);
}

/** Lightning frequency (strikes per minute) by rain level. */
export function lightningRate(level) {
  return [0.5, 1.5, 3.5, 7][level] || 0.5;
}

/** Should it rain harder next lap? The storm escalates across a race. */
export function nextLapRain(currentLevel, gpRain, lap, totalLaps) {
  // The Finale escalates to level 4 by the last lap no matter what.
  if (gpRain === 3) return Math.min(3, currentLevel + (lap >= totalLaps - 1 ? 1 : 0));
  // Other GPs hold their level; the storm only arrives on its countdown.
  return currentLevel;
}

/** Rain intensity as a 0..1 value for audio + particles. */
export function rainAmount(level) {
  return [0.15, 0.4, 0.7, 1.0][level] || 0.15;
}

/** Visibility in metres, by rain level (for the HUD + fog). */
export function visibilityMetres(level) {
  return [1200, 700, 380, 180][level] || 1200;
}

/** Grip loss per lap of standing water (for the tyre model). */
export function standingWaterGrip(level) {
  return [0.02, 0.05, 0.09, 0.14][level] || 0.02;
}
