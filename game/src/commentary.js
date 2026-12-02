// ============================================================================
// MONSOON GP — commentary.js
// The trackside announcer: a second voice beside the radio. Where RARA /
// BIMA / SARI talk to the driver, the announcer talks to the CROWD —
// calling the battle for the lead, the weather, the records and the
// championship picture. The announcer also drives the crowd excitement
// meter (0..100): big moments make the stands louder, and the meter is
// drawn on the HUD so the player can feel the crowd.
// ============================================================================

import { pick } from './rng.js';

export const ANNOUNCER_LINES = {
  leadChange: [
    'AND THE LEAD CHANGES HANDS! {NEW} takes it at {PLACE}!',
    'New leader! {NEW} goes through — the crowd is on its feet!',
    'The lead has changed on the streets of Jakarta — {NEW} in front!',
  ],
  closeBattle: [
    'Three cars, one corner, no room — this is what the monsoon is for!',
    'They are nose to tail through the spray. You can hear the crowd from here.',
    'A tenth here, a tenth there — the whole field is covered by two seconds!',
  ],
  rainUp: [
    'And the heavens open over Jakarta! The rain is getting heavier!',
    'The storm is here, ladies and gentlemen — hold on to your seats!',
  ],
  record: [
    'A NEW TRACK RECORD! {DRIVER} has just rewritten the {GP} record book!',
    'The timing screens are flashing — a record lap at {GP}!',
  ],
  finalLap: [
    'FINAL LAP! Everything to play for on the streets of Jakarta!',
    'One lap left. One lap between a driver and immortality tonight.',
  ],
  win: [
    '{DRIVER} WINS the {GP}! In the rain, in the dark, in Jakarta!',
    'CHEQUERED FLAG — {DRIVER} takes it! The monsoon has a champion tonight!',
  ],
  pitCall: [
    'The pit window is open — will they come in, or gamble on the worn rubber?',
    'A decision on pit wall. The crowd holds its breath.',
  ],
  shortcut: [
    'THROUGH THE WATER! {DRIVER} takes the shortcut — brave or foolish?',
    'The risky cut! Deep water, big reward — the crowd loves it!',
  ],
  drift: [
    'Sideways through the spray! The crowd is roaring for that slide!',
    'A proper drift in the monsoon — textbook car control!',
  ],
  landmark: [
    'And there is {NAME} — the Jakarta skyline doing its bit for the show.',
    'Past {NAME}, and the crowd along the barriers is loving every second.',
  ],
};

/** Fresh announcer state. */
export function createAnnouncer(rng) {
  return {
    rng,
    excitement: 35, // 0..100, the crowd meter
    log: [],        // {text, t} — recent calls, for the HUD ticker
    lastCall: {},   // per-situation cooldowns
    time: 0,
  };
}

function fillVars(text, vars) {
  let out = text;
  if (!vars) return out;
  for (const [k, v] of Object.entries(vars)) out = out.split('{' + k + '}').join(String(v));
  return out;
}

/** Call a moment. Returns the line or null (cooldown / no lines). */
export function announce(ann, situation, vars, minGap, excitementBoost) {
  const now = ann.time || 0;
  const last = ann.lastCall[situation] || -999;
  if (now - last < (minGap == null ? 10 : minGap)) return null;
  const lines = ANNOUNCER_LINES[situation];
  if (!lines || !lines.length) return null;
  const text = fillVars(pick(ann.rng, lines), vars);
  ann.lastCall[situation] = now;
  ann.log.push({ text, t: now });
  if (ann.log.length > 12) ann.log.shift();
  ann.excitement = Math.min(100, ann.excitement + (excitementBoost == null ? 12 : excitementBoost));
  return text;
}

/** Advance the announcer: excitement decays toward its baseline. */
export function stepAnnouncer(ann, dt, time, racing) {
  ann.time = time;
  const baseline = racing ? 35 : 20;
  const rate = ann.excitement > baseline ? 2.2 : 1.0;
  ann.excitement += (baseline - ann.excitement) * Math.min(1, dt * rate * 0.12);
}

/** The latest call, for the HUD ticker (null when nothing recent). */
export function latestCall(ann, withinSeconds) {
  const last = ann.log[ann.log.length - 1];
  if (!last) return null;
  if (ann.time - last.t > (withinSeconds || 8)) return null;
  return last.text;
}

/** Crowd excitement as a label + colour for the HUD. */
export function excitementView(ann) {
  const e = ann.excitement;
  if (e >= 80) return { label: 'ROARING', color: '#ef4444', frac: e / 100 };
  if (e >= 60) return { label: 'LOUD', color: '#f59e0b', frac: e / 100 };
  if (e >= 40) return { label: 'BUZZING', color: '#ffd166', frac: e / 100 };
  return { label: 'WATCHING', color: '#9fb2d8', frac: e / 100 };
}

/** Championship picture, spoken before the Finale. */
export function titlePicture(ann, standings, playerName) {
  const leader = standings[0];
  const player = standings.find((s) => s.you);
  if (!leader || !player) return null;
  if (player.pos === 1) {
    return announce(ann, 'finalLap', {}, 0, 20) ||
      (playerName + ' leads the championship into the Finale — the crown is theirs to lose.');
  }
  const gap = leader.points - player.points;
  return playerName + ' trails ' + leader.name + ' by ' + gap +
    ' points. Win the Finale, and the title is decided at the flag.';
}

// ---------------------------------------------------------------------------
// Crowd chants: when the excitement meter crosses 80 the stands start
// singing. A chant lives for a few seconds, then fades; a new big moment
// can start a fresh one. The chant text is drawn in the CROWD strip under
// the radio panel, and the crowd audio layer swells with it.
// ---------------------------------------------------------------------------

import { CROWD_CHANTS } from './data.js';

/** Start a chant if the crowd is loud enough and no chant is running. */
export function maybeChant(ann, situation) {
  if (!ann || ann.chant) return null;
  if (ann.excitement < 80) return null;
  // CROWD_CHANTS is a flat bank — any chant fits any big moment.
  if (!CROWD_CHANTS.length) return null;
  const text = pick(ann.rng, CROWD_CHANTS);
  ann.chant = { text, born: ann.time, ttl: 6 };
  ann.excitement = Math.min(100, ann.excitement + 5);
  return text;
}

/** Advance the chant clock; the chant dies after its TTL. */
export function stepChant(ann, dt) {
  if (!ann.chant) return;
  if (ann.time - ann.chant.born > ann.chant.ttl) ann.chant = null;
}

/** The current chant text, or null. */
export function chantText(ann) {
  return ann && ann.chant ? ann.chant.text : null;
}

/** How much of the chant is left (0..1) — for a fade, if the HUD wants it. */
export function chantFrac(ann) {
  if (!ann || !ann.chant) return 0;
  return Math.max(0, 1 - (ann.time - ann.chant.born) / ann.chant.ttl);
}

/** The crowd wave: excitement ripples through the stands after a big
 *  moment, peaking ~2 seconds later, then settling. Returns 0..1. */
export function crowdWave(ann) {
  if (!ann || !ann.lastBigMoment) return 0;
  const t = ann.time - ann.lastBigMoment;
  if (t < 0 || t > 6) return 0;
  // A sine hump: rises fast, peaks at t=2, decays by t=6.
  return Math.sin((t / 6) * Math.PI) * 0.8 + 0.2;
}

/** Mark a big moment (overtake for the lead, record, win) — the wave starts. */
export function markBigMoment(ann) {
  if (!ann) return;
  ann.lastBigMoment = ann.time;
  ann.excitement = Math.min(100, ann.excitement + 15);
}
