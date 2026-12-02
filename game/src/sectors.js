// ============================================================================
// MONSOON GP — sectors.js
// Sector timing: every lap is split into 3 sectors (start -> 1/3, 1/3 ->
// 2/3, 2/3 -> finish). The live delta against your best sector tells you
// instantly whether the lap is on for purple — and the race-end screen
// shows your best sectors per GP. Sectors are also how the radio knows
// when to say "fastest sector" and how the HUD's delta turns green.
// ============================================================================

import { fmtTime, clamp } from './rng.js';

export const SECTOR_COUNT = 3;

/** Fresh sector timer for one race. */
export function createSectorTimer(trackLength) {
  return {
    trackLength,
    boundaries: [trackLength / 3, (2 * trackLength) / 3, trackLength],
    currentSector: 0,
    sectorStartTime: 0,
    sectorTimes: [],       // this lap's completed sectors
    bestSectors: [0, 0, 0], // best sector times this race (0 = unset)
    lastDelta: 0,          // delta vs best for the last completed sector
    lastSectorColor: 'grey', // 'purple' | 'green' | 'grey'
    lapSectors: [],        // per-lap sector arrays, for the results screen
    fastestSectorLap: 0,
  };
}

/**
 * Advance the sector timer. Call every frame with the player's lap
 * position (z within the lap) and the race time.
 * Returns an event {sectorDone, index, time, delta, color} or null.
 */
export function stepSectors(timer, lapPos, raceTime) {
  const idx = timer.currentSector;
  if (idx >= SECTOR_COUNT) return null;
  if (lapPos < timer.boundaries[idx]) return null;
  const sectorTime = raceTime - timer.sectorStartTime;
  const event = recordSector(timer, idx, sectorTime);
  timer.sectorStartTime = raceTime;
  timer.currentSector++;
  return event;
}

/** Record one completed sector (shared by stepSectors + completeLapSectors). */
function recordSector(timer, idx, sectorTime) {
  timer.sectorTimes.push(sectorTime);
  const best = timer.bestSectors[idx];
  let color = 'grey';
  let delta = 0;
  if (best === 0) {
    color = 'green';
    timer.bestSectors[idx] = sectorTime;
  } else {
    delta = sectorTime - best;
    if (delta < -0.05) {
      color = 'purple';
      timer.bestSectors[idx] = sectorTime;
    } else if (delta < 0.15) {
      color = 'green';
    } else {
      color = 'grey';
    }
  }
  timer.lastDelta = delta;
  timer.lastSectorColor = color;
  return { sectorDone: true, index: idx, time: sectorTime, delta, color };
}

/**
 * Complete the lap: the finish line IS the S3 boundary, so the running
 * sector ends here. Without this the third sector is never recorded —
 * lapPos wraps to ~0 at the line and S3 is lost at every lap boundary.
 */
export function completeLapSectors(timer, raceTime) {
  if (timer.currentSector < SECTOR_COUNT) {
    const sectorTime = raceTime - timer.sectorStartTime;
    recordSector(timer, timer.currentSector, sectorTime);
    timer.currentSector++;
  }
  resetLapSectors(timer, raceTime);
}

/** Reset for a new lap (keeps the best sectors). */
export function resetLapSectors(timer, raceTime) {
  if (timer.sectorTimes.length > 0) {
    timer.lapSectors.push(timer.sectorTimes.slice());
  }
  timer.sectorTimes = [];
  timer.currentSector = 0;
  timer.sectorStartTime = raceTime;
}

/** Live delta for the sector in progress (vs best), in seconds. */
export function liveSectorDelta(timer, raceTime) {
  const idx = timer.currentSector;
  if (idx >= SECTOR_COUNT) return 0;
  const best = timer.bestSectors[idx];
  if (best === 0) return 0;
  const elapsed = raceTime - timer.sectorStartTime;
  return elapsed - best;
}

/** Best lap time implied by the best sectors (theoretical best). */
export function theoreticalBest(timer) {
  if (timer.bestSectors.some((s) => s === 0)) return 0;
  return timer.bestSectors[0] + timer.bestSectors[1] + timer.bestSectors[2];
}

/** Sector colours for the HUD: purple = personal best, green = good. */
export function sectorColorName(color) {
  if (color === 'purple') return '#c084fc';
  if (color === 'green') return '#4ade80';
  return '#9fb2d8';
}

/** Format a delta with sign, e.g. -0.42 or +1.07. */
export function fmtDelta(sec) {
  if (!isFinite(sec)) return '';
  // Never show "-0.00": a zero delta is a dead heat, not a loss.
  if (Math.abs(sec) < 0.005) return '0.00';
  const sign = sec <= 0 ? '-' : '+';
  return sign + Math.abs(sec).toFixed(2);
}

/** View model for the HUD sector strip. */
export function sectorHud(timer, raceTime) {
  const idx = Math.min(timer.currentSector, SECTOR_COUNT - 1);
  // The strip shows the LAST COMPLETED sector's delta, not the in-progress
  // sector's elapsed time minus its best: mid-sector that reads -28s for
  // most of the sector (elapsed 2s vs a 30s best) and paints everything
  // purple. A completed sector's delta is the only honest live number.
  const last = timer.lastDelta || 0;
  const lastColor = timer.lastSectorColor || 'grey';
  return {
    current: idx + 1,
    total: SECTOR_COUNT,
    liveDelta: last,
    liveText: fmtDelta(last),
    liveColor: sectorColorName(lastColor),
    best: timer.bestSectors.map((s) => (s === 0 ? '--:--.-' : fmtTime(s))),
    lastColor: timer.lastSectorColor,
    lastDelta: timer.lastDelta,
    theoretical: theoreticalBest(timer),
    theoreticalText: theoreticalBest(timer) === 0 ? '--:--.-' : fmtTime(theoreticalBest(timer)),
  };
}

/** Per-lap sector table for the race-end screen. */
export function sectorTable(timer) {
  const rows = [];
  timer.lapSectors.forEach((sectors, lapIdx) => {
    rows.push({
      lap: lapIdx + 1,
      s1: sectors[0] ? fmtTime(sectors[0]) : '--',
      s2: sectors[1] ? fmtTime(sectors[1]) : '--',
      s3: sectors[2] ? fmtTime(sectors[2]) : '--',
      total: fmtTime(sectors.reduce((a, b) => a + b, 0)),
    });
  });
  return rows;
}
