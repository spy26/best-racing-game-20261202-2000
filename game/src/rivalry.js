// ============================================================================
// MONSOON GP — rivalry.js
// The season as a story: each rival has an arc, and each GP ends with a
// press quote — what the paddock says about ARYA's night. The quotes are
// chosen by result, not by random, so a win at the Finale reads like a
// win at the Finale. The rivalry status lines feed the standings screen
// and the champion screen.
// ============================================================================

import { DRIVERS } from './config.js';

/** Season arcs: what each rival is racing for, in one line. */
export const RIVAL_ARCS = {
  raka: { arc: 'The defending street king. Beat him and the crown changes hands.', trait: 'RUTHLESS', weakness: 'Brakes late — punish him in the wet.' },
  sinta: { arc: 'The smoothest driver in the field. She never crashes, she just waits.', trait: 'PATIENT', weakness: 'Hates the deep water — the shortcut scares her.' },
  dewi: { arc: 'The metronome. Same lap, every lap, rain or shine.', trait: 'CONSISTENT', weakness: 'Never gambles. A gamble is sometimes the only move.' },
  bimo: { arc: 'The opportunist. If there is a gap, he is in it.', trait: 'BOLD', weakness: 'Overcommits — the puddles punish him first.' },
  nara: { arc: 'The rookie with nothing to lose. The most dangerous kind.', trait: 'FEARLESS', weakness: 'Tyre management — he burns the wets by lap 2.' },
  gilang: { arc: 'The hometown hero. Senayan is his living room.', trait: 'LOCAL', weakness: 'Hometown pressure — the crowd expects a win.' },
  tara: { arc: 'The wet-weather specialist. Dry, she is careful. Wet, she is free.', trait: 'RAIN QUEEN', weakness: 'Dry tracks blunt her — pray for drizzle.' },
};

/** Press quotes after a GP, keyed by result. */
export const PRESS_QUOTES = {
  win: [
    '"ARYA drove like the rain was an ally, not an enemy." — JAKARTA POST',
    '"The monsoon has a new name, and it is ARYA." — KOMPAS SPORT',
    '"Nobody — nobody — wins in weather like that by luck." — DETIK SPORT',
  ],
  podium: [
    '"A podium in the monsoon is worth two in the dry." — JAKARTA POST',
    '"ARYA is not chasing wins. ARYA is chasing the title." — KOMPAS SPORT',
    '"The points are banked. The title is alive." — DETIK SPORT',
  ],
  points: [
    '"Not the night ARYA wanted — but the championship is a long game." — JAKARTA POST',
    '"Points in the rain are points. The title race is not over." — KOMPAS SPORT',
  ],
  offPoints: [
    '"A night to forget for ARYA — the title now needs a miracle." — JAKARTA POST',
    '"The monsoon does not care about reputations." — DETIK SPORT',
  ],
};

/** Pick a press quote for a finished GP. */
export function pressQuote(gpIndex, playerPos, rng) {
  const pool = playerPos === 1 ? PRESS_QUOTES.win
    : playerPos <= 3 ? PRESS_QUOTES.podium
    : playerPos <= 6 ? PRESS_QUOTES.points
    : PRESS_QUOTES.offPoints;
  const pick = pool[Math.floor(rng() * pool.length)];
  return pick;
}

/** Rivalry status vs one rival, as a narrative line. */
export function rivalryStatus(career, rivalId) {
  const arc = RIVAL_ARCS[rivalId];
  if (!arc) return null;
  const player = career.standings.find((s) => s.you);
  const rival = career.standings.find((s) => s.id === rivalId);
  if (!player || !rival) return null;
  const diff = player.points - rival.points;
  const state = diff > 0 ? 'AHEAD BY ' + diff + ' PTS' : diff < 0 ? 'TRAILS BY ' + (-diff) + ' PTS' : 'LEVEL ON POINTS';
  return {
    name: rival.name,
    trait: arc.trait,
    arc: arc.arc,
    weakness: arc.weakness,
    state,
    ahead: diff >= 0,
  };
}

/** The season narrative in one paragraph, for the champion screen. */
export function seasonNarrative(career) {
  const player = career.standings.find((s) => s.you);
  const sorted = [...career.standings].sort((a, b) => b.points - a.points);
  const champ = sorted[0];
  const pos = sorted.findIndex((s) => s.you) + 1;
  const wins = player ? player.wins : 0;
  const feats = Object.keys(career.featsUnlocked).length;
  const landmarks = Object.keys(career.landmarksSeen).length;
  if (champ && champ.you) {
    return 'Five Grands Prix, ' + wins + ' win' + (wins === 1 ? '' : 's') + ', ' +
      feats + ' feats, ' + landmarks + ' landmarks — ARYA is the MONSOON CHAMPION. ' +
      'The rain came, the storm made landfall, and one driver stood on top of Jakarta.';
  }
  return 'Five Grands Prix, ' + wins + ' win' + (wins === 1 ? '' : 's') + ', ' +
    feats + ' feats, ' + landmarks + ' landmarks — ARYA finishes P' + pos +
    '. ' + (champ ? champ.name : 'The champion') + ' takes the crown, but the monsoon ' +
    'remembers every driver who raced it.';
}

/** The closest rival to the player (by points), for the duel focus. */
export function closestRival(career) {
  const player = career.standings.find((s) => s.you);
  if (!player) return null;
  let best = null;
  for (const row of career.standings) {
    if (row.you) continue;
    const gap = Math.abs(row.points - player.points);
    if (!best || gap < best.gap) best = { id: row.id, name: row.name, gap, ahead: row.points > player.points };
  }
  return best;
}

/** A rival's name + trait, for the pre-race briefing line. */
export function rivalBrief(rivalId) {
  const arc = RIVAL_ARCS[rivalId];
  const driver = DRIVERS.find((d) => d.id === rivalId);
  if (!arc || !driver) return null;
  return driver.name + ' — ' + arc.trait + '. ' + arc.weakness;
}

// ---------------------------------------------------------------------------
// Season stats per driver: career numbers the press quotes draw on.
// Wins / podiums / poles / fastest laps across the season so far.
// ---------------------------------------------------------------------------
export const RIVAL_SEASON_STATS = {
  arya: { poles: 1, fastestLaps: 2, dnfs: 0, bestFinish: 1 },
  raka: { poles: 2, fastestLaps: 1, dnfs: 0, bestFinish: 1 },
  sinta: { poles: 1, fastestLaps: 1, dnfs: 0, bestFinish: 2 },
  dewi: { poles: 0, fastestLaps: 1, dnfs: 0, bestFinish: 3 },
  bimo: { poles: 0, fastestLaps: 0, dnfs: 1, bestFinish: 4 },
  nara: { poles: 0, fastestLaps: 0, dnfs: 1, bestFinish: 5 },
  gilang: { poles: 1, fastestLaps: 0, dnfs: 0, bestFinish: 4 },
  tara: { poles: 0, fastestLaps: 0, dnfs: 0, bestFinish: 5 },
};

/** A driver's season stats line for the standings screen. */
export function seasonStatsLine(driverId) {
  const st = RIVAL_SEASON_STATS[driverId];
  if (!st) return null;
  const driver = DRIVERS.find((d) => d.id === driverId);
  const name = driver ? driver.name : driverId.toUpperCase();
  return name + ': ' + st.poles + ' pole' + (st.poles === 1 ? '' : 's') +
    ' · ' + st.fastestLaps + ' fastest lap' + (st.fastestLaps === 1 ? '' : 's') +
    ' · best P' + st.bestFinish + (st.dnfs ? ' · ' + st.dnfs + ' DNF' : '');
}

/** Who has the most poles so far (for the press). */
export function polesLeader() {
  let best = null;
  for (const [id, st] of Object.entries(RIVAL_SEASON_STATS)) {
    if (!best || st.poles > best.poles) best = { id, poles: st.poles };
  }
  return best;
}

/** Who has the most fastest laps so far (for the press). */
export function fastestLapLeader() {
  let best = null;
  for (const [id, st] of Object.entries(RIVAL_SEASON_STATS)) {
    if (!best || st.fastestLaps > best.fastestLaps) best = { id, fastestLaps: st.fastestLaps };
  }
  return best;
}
