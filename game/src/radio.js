// ============================================================================
// MONSOON GP — radio.js
// Race radio: RARA (race control), BIMA (pit wall), SARI (spotter).
// The engine keeps a queue, speaks one line at a time, never talks over a
// YOUR CALL, and picks lines by situation: near-miss, drift, rain rising,
// landmarks, duels, pit calls, wins. Lines come from data.js; this file
// decides WHEN they fire and formats the variables ({NAME}, {GAP}, {T}).
// ============================================================================

import { RADIO, RADIO_EXTRA } from './data.js';
import { pick } from './rng.js';

export const VOICES = {
  RARA: { name: 'RARA', role: 'RACE CONTROL', color: '#ff5a5a' },
  BIMA: { name: 'BIMA', role: 'PIT WALL', color: '#4ade80' },
  SARI: { name: 'SARI', role: 'SPOTTER', color: '#7dd3fc' },
};

/** Fresh radio state. */
export function createRadio(rng) {
  return {
    rng,
    log: [],          // {who, text, t} — the last lines, shown in the HUD
    queue: [],        // pending lines
    speaking: null,   // current line {who, text, until}
    cooldown: 0,      // seconds until the next line may start
    lastSituation: {}, // per-situation cooldowns
    muted: false,
  };
}

function fillVars(text, vars) {
  let out = text;
  if (!vars) return out;
  for (const [k, v] of Object.entries(vars)) {
    out = out.split('{' + k + '}').join(String(v));
  }
  return out;
}

/** Queue a line for a situation, respecting per-situation cooldowns. */
export function say(radio, situation, vars, minGap) {
  const now = radio.time || 0;
  const last = radio.lastSituation[situation] || -999;
  const gap = minGap == null ? 6 : minGap;
  if (now - last < gap) return false;
  const lines = RADIO[situation];
  if (!lines || !lines.length) return false;
  // Second bank: RADIO_EXTRA keeps long races from repeating themselves.
  const extra = RADIO_EXTRA[situation] || [];
  const pool = lines.concat(extra);
  const line = pick(radio.rng, pool);
  radio.lastSituation[situation] = now;
  radio.queue.push({
    who: line.who,
    text: fillVars(line.text, vars),
    situation,
    priority: situation === 'pitCall' || situation === 'win' ? 2 : 1,
  });
  // High-priority lines jump the queue.
  if (radio.queue[radio.queue.length - 1].priority === 2) {
    radio.queue.sort((a, b) => b.priority - a.priority);
  }
  return true;
}

/** Force a specific line immediately (used for scripted moments). */
export function sayNow(radio, who, text) {
  radio.queue.unshift({ who, text, situation: 'scripted', priority: 3 });
}

/** Advance the radio by dt: start the next line when free, expire old ones. */
export function stepRadio(radio, dt, time) {
  radio.time = time;
  radio.cooldown -= dt;
  if (radio.speaking) {
    if (time >= radio.speaking.until) radio.speaking = null;
    return;
  }
  if (radio.cooldown > 0 || radio.queue.length === 0) return;
  const next = radio.queue.shift();
  const words = next.text.split(' ').length;
  const duration = Math.min(6.5, 1.2 + words * 0.32);
  radio.speaking = { who: next.who, text: next.text, until: time + duration };
  radio.log.push({ who: next.who, text: next.text, t: time });
  if (radio.log.length > 24) radio.log.shift();
  radio.cooldown = duration * 0.55;
}

/** The lines the HUD shows (most recent first, max 3). */
export function radioLog(radio, count) {
  return radio.log.slice(-(count || 3));
}

/** Landmark announcement: SARI calls the landmark as you pass it. */
export function announceLandmark(radio, landmark, side) {
  const sideWord = side < 0 ? 'LEFT' : side > 0 ? 'RIGHT' : 'AHEAD';
  say(radio, 'landmark', { NAME: landmark.name, SIDE: sideWord }, 10);
}

/** Storm countdown warning, spoken once per threshold. */
export function stormWarning(radio, secondsLeft) {
  const mm = Math.floor(secondsLeft / 60);
  const ss = Math.floor(secondsLeft % 60);
  const t = mm + ':' + (ss < 10 ? '0' : '') + ss;
  say(radio, 'stormCountdown', { T: t }, 45);
}

/** Duel updates for the Thamrin GP: gap to RAKA, spoken sparingly. */
export function duelUpdate(radio, gapSeconds, ahead) {
  const gap = Math.abs(gapSeconds).toFixed(1);
  say(radio, 'duel', { GAP: gap + 's ' + (ahead ? 'ahead' : 'behind') }, 20);
}

/** Feat unlock announcement. */
export function featAnnounce(radio, feat) {
  sayNow(radio, 'BIMA', 'FEAT UNLOCKED: ' + feat.name + '. That one pays ' + feat.reward + ' CR.');
}

/** Race-start script: the three voices introduce the GP. */
export function raceStartScript(radio, gp) {
  sayNow(radio, 'RARA', 'Lights out in Jakarta — ' + gp.name + ', ' + gp.laps + ' laps. Race clean, race hard.');
  radio.queue.push({
    who: 'BIMA',
    text: 'Launch clean, ARYA. First corner is where races are lost, not won.',
    situation: 'scripted', priority: 1,
  });
  radio.queue.push({
    who: 'SARI',
    text: 'RAKA is on pole, SINTA beside him. Both quick. Both beatable.',
    situation: 'scripted', priority: 1,
  });
}
