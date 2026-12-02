// ============================================================================
// MONSOON GP — records.js
// Track records: the fastest lap ever set on each Grand Prix, by whom, and
// when. Records persist in localStorage between sessions, so a great lap
// in December is still the target in January. The standings screen shows
// the record for the next GP, and the radio calls it out when you beat
// one — "RECORD! New fastest lap at Sudirman."
// ============================================================================

import { GRANDS_PRIX } from './config.js';
import { fmtTime } from './rng.js';

const STORAGE_KEY = 'monsoon-gp-records';

// Baseline records: the "house" times set by the test drivers before the
// championship opens. Beating one is a real achievement, not a formality.
const BASELINE_RECORDS = {
  sudirman: { holder: 'RAKA', time: 96.4, date: '2026-11-28' },
  thamrin: { holder: 'SINTA', time: 91.8, date: '2026-11-29' },
  kuningan: { holder: 'SINTA', time: 104.2, date: '2026-11-30' },
  gatot: { holder: 'RAKA', time: 111.6, date: '2026-12-01' },
  finale: { holder: 'RAKA', time: 128.9, date: '2026-12-01' },
};

/** Load records (baseline + any player records saved before). */
export function loadRecords() {
  const records = {};
  for (const gp of GRANDS_PRIX) {
    records[gp.id] = { ...BASELINE_RECORDS[gp.id], gp: gp.id, beaten: false };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      for (const [gpId, rec] of Object.entries(saved)) {
        if (records[gpId] && rec.time < records[gpId].time) {
          records[gpId] = { ...rec, gp: gpId, beaten: true };
        }
      }
    }
  } catch (e) {
    // Corrupt storage is not a reason to break the game.
  }
  return records;
}

/** Save player records back to localStorage (best effort). */
export function saveRecords(records) {
  try {
    const toSave = {};
    for (const [gpId, rec] of Object.entries(records)) {
      if (rec.beaten) toSave[gpId] = rec;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * Submit a lap time for a GP. Returns the record object when it is a new
 * record (and updates the table), or null when it is not.
 */
export function submitLap(records, gpId, time, holder) {
  const rec = records[gpId];
  if (!rec || time <= 0) return null;
  if (time < rec.time) {
    const date = new Date().toISOString().slice(0, 10);
    records[gpId] = { holder: holder || 'ARYA', time, date, gp: gpId, beaten: true };
    saveRecords(records);
    return records[gpId];
  }
  return null;
}

/** The record for one GP, formatted for the HUD. */
export function recordFor(records, gpId) {
  const rec = records[gpId];
  if (!rec) return null;
  return {
    holder: rec.holder,
    time: rec.time,
    text: fmtTime(rec.time),
    date: rec.date,
    beaten: rec.beaten,
  };
}

/** All records as a view model for the standings screen. */
export function recordsView(records) {
  return GRANDS_PRIX.map((gp) => {
    const rec = records[gp.id];
    return {
      gp: gp.name,
      street: gp.street,
      holder: rec.holder,
      time: fmtTime(rec.time),
      beaten: rec.beaten,
      date: rec.date,
    };
  });
}

/** Gap to the record for a lap time, in seconds (negative = beating it). */
export function gapToRecord(records, gpId, lapTime) {
  const rec = records[gpId];
  if (!rec || lapTime <= 0) return 0;
  return lapTime - rec.time;
}

/** Is this lap time a record for its GP? */
export function isRecord(records, gpId, lapTime) {
  const rec = records[gpId];
  return !!rec && lapTime > 0 && lapTime < rec.time;
}
