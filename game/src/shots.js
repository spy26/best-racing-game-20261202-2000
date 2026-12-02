// ============================================================================
// MONSOON GP — shots.js
// Screenshot staging. `?shot=staging|pit|standings|storm` (plus `&seed=N`)
// puts the game into a fully deterministic scene and sets
// window.__shotReady = true ONLY after the scene has rendered completely.
// The four shots are the entry's evidence, so each one is composed like a
// cover: dense HUD, mid-race action, a visible decision or a visible storm.
// No shot is ever a title screen or a menu — shot 1 is gameplay.
// ============================================================================

import { SHOT_PRESETS } from './data.js';
import { GRANDS_PRIX } from './config.js';

/** Parse the shot mode from the URL (?shot=...&seed=...). */
export function parseShotQuery() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = params.get('seed') || '1';
  if (!shot) return null;
  if (!SHOT_PRESETS[shot]) return null;
  return { shot, seed, preset: SHOT_PRESETS[shot] };
}

/** The GP index a shot preset uses. */
export function shotGpIndex(preset) {
  return preset.gp;
}

/** Build a deterministic race snapshot for a shot preset.
 * Returns a state object the main loop can render without any input:
 * positions, speeds, lap, weather, HUD values — all fixed by the preset.
 */
export function buildShotState(shotName, preset, seed) {
  const gp = GRANDS_PRIX[preset.gp];
  const s = JSON.parse(JSON.stringify(preset));
  s.gpDef = gp;
  s.seed = seed;
  // Deterministic rival gaps (seconds behind the leader).
  const gaps = [0, 0.42, 0.87, 1.31, 1.86, 2.44, 3.10, 4.02];
  s.rivalGaps = gaps;
  // Deterministic radio lines for the shot.
  s.radioLines = shotRadioLines(shotName);
  return s;
}

function shotRadioLines(shot) {
  if (shot === 'staging') {
    return [
      { who: 'SARI', text: 'RAKA is 0.4s ahead — he brakes late, use the wet line.' },
      { who: 'BIMA', text: 'Near-miss banked. The nitro tank loves you tonight.' },
      { who: 'RARA', text: 'Storm landfall in 1:36. When it hits, grip drops.' },
    ];
  }
  if (shot === 'pit') {
    return [
      { who: 'BIMA', text: 'YOUR CALL, ARYA. Pit now or press on — decide before the braking zone.' },
      { who: 'SARI', text: 'Tyres are going off. The call is yours.' },
    ];
  }
  if (shot === 'storm') {
    return [
      { who: 'RARA', text: 'Lightning over the harbour. The storm is here — this is the Finale now.' },
      { who: 'BIMA', text: 'AQUAPLANING — lift, straighten the wheel, let the tyres find the road.' },
      { who: 'SARI', text: 'Final lap and the gap is nothing. One corner at a time, ARYA.' },
    ];
  }
  return [
    { who: 'BIMA', text: 'Podium. Not the win, but the points are banked and the title is alive.' },
  ];
}

/**
 * Signal that a shot is fully rendered. The screenshot helper waits for
 * this flag; it must only be set after a complete frame (road + cars +
 * HUD + overlays) has been painted to the canvas.
 */
export function markShotReady() {
  window.__shotReady = true;
}

/** Reset the flag (used when re-rendering a shot after a change). */
export function clearShotReady() {
  window.__shotReady = false;
}

/** The four shots, in dossier order (first by name is the cover). */
export const SHOT_FILES = [
  { name: '1-staging.jpg', query: '?shot=staging&seed=1' },
  { name: '2-pit.jpg', query: '?shot=pit&seed=1' },
  { name: '3-standings.jpg', query: '?shot=standings&seed=1' },
  { name: '4-storm.jpg', query: '?shot=storm&seed=1' },
];
