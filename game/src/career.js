// ============================================================================
// MONSOON GP — career.js
// The championship: points (25-18-15-12-10-8-6-4), credits, the garage with
// 12 upgrades that change real stats, 20 feats with real triggers, and the
// standings table. Career state is a plain object so it can be saved to
// localStorage between sessions (and so the standings screen can read it).
// ============================================================================

import { CHAMP_POINTS, FINISH_CREDITS, UPGRADES, FEATS, BASE_STATS, DRIVERS } from './config.js';
import { clamp } from './rng.js';

/** Fresh career: the player starts GP1 with 500 CR and a stock car. */
export function createCareer() {
  const standings = DRIVERS.map((d) => ({
    id: d.id, name: d.name, you: !!d.you, color: d.color,
    points: 0, wins: 0, podiums: 0, finishes: [],
  }));
  return {
    standings,
    credits: 500,
    totalCreditsEarned: 0,
    upgrades: {}, // id -> level (0..3)
    featsUnlocked: {}, // id -> true
    featsNew: [], // unlocked this race, shown on the results screen
    results: [], // per-GP result strings
    gpsDone: 0,
    landmarksSeen: {}, // id -> true
    stats: { ...BASE_STATS },
    races: [], // per-race summaries
  };
}

/** Recompute derived car stats from upgrade levels. */
export function computeStats(career) {
  const stats = { ...BASE_STATS };
  for (const up of UPGRADES) {
    const lv = career.upgrades[up.id] || 0;
    if (lv <= 0) continue;
    for (const eff of up.effects) {
      if (eff.stat === 'nitroMax') stats.nitroMax += eff.per * lv;
      else if (eff.stat === 'pitSpeed') stats.pitSpeed += eff.per * lv;
      else if (eff.stat === 'weight') stats.weight += eff.per * lv; // negative per
      else stats[eff.stat] = (stats[eff.stat] || 1) * (1 + eff.per * lv);
    }
  }
  stats.nitroMax = Math.round(stats.nitroMax);
  career.stats = stats;
  return stats;
}

/** Price of the next level of an upgrade (or null when maxed). */
export function upgradePrice(up, level) {
  if (level >= up.maxLv) return null;
  return up.prices[level];
}

/** Buy one level. Returns {ok, reason}. */
export function buyUpgrade(career, upId) {
  const up = UPGRADES.find((u) => u.id === upId);
  if (!up) return { ok: false, reason: 'unknown upgrade' };
  const lv = career.upgrades[upId] || 0;
  if (lv >= up.maxLv) return { ok: false, reason: 'already maxed' };
  const price = up.prices[lv];
  if (career.credits < price) return { ok: false, reason: 'not enough credits' };
  career.credits -= price;
  career.upgrades[upId] = lv + 1;
  computeStats(career);
  return { ok: true, level: lv + 1, price };
}

/** Garage view model for the HUD: every upgrade with level, price, effect. */
export function garageView(career) {
  return UPGRADES.map((up, i) => {
    const lv = career.upgrades[up.id] || 0;
    const price = upgradePrice(up, lv);
    return {
      key: String((i + 1) % 10),
      id: up.id,
      name: up.name,
      level: lv,
      maxLv: up.maxLv,
      price: price == null ? 0 : price,
      effect: up.effects.map((e) => e.fmt).join(' · '),
      desc: up.desc,
    };
  });
}

/** Current car stats as a labelled list for the garage screen. */
export function carStatsView(career) {
  const s = career.stats;
  const rows = [
    { label: 'TOP SPEED', value: Math.round(s.topSpeed * 318) + ' km/h', frac: clamp(s.topSpeed / 1.3, 0, 1) },
    { label: 'WET GRIP', value: Math.round(s.wetGrip * 100) + '%', frac: clamp(s.wetGrip / 1.3, 0, 1) },
    { label: 'DOWNFORCE', value: Math.round(s.downforce * 100) + '%', frac: clamp(s.downforce / 1.25, 0, 1) },
    { label: 'NITRO CAP', value: String(s.nitroMax), frac: clamp(s.nitroMax / 175, 0, 1) },
    { label: 'BRAKING', value: Math.round(s.braking * 100) + '%', frac: clamp(s.braking / 1.4, 0, 1) },
    { label: 'STABILITY', value: Math.round(s.stability * 100) + '%', frac: clamp(s.stability / 1.3, 0, 1) },
    { label: 'ACCELERATION', value: Math.round(s.acceleration * 100) + '%', frac: clamp(s.acceleration / 1.25, 0, 1) },
    { label: 'VISIBILITY', value: Math.round(s.visibility * 100) + '%', frac: clamp(s.visibility / 1.4, 0, 1) },
  ];
  return rows;
}

/**
 * Record one race result into the championship.
 * @param {object} career
 * @param {object} result - {gpIndex, order: [driverIds in finish order], playerPos, playerTime, bestLap, ...}
 */
export function recordRace(career, result) {
  const order = result.order;
  order.forEach((driverId, i) => {
    const row = career.standings.find((s) => s.id === driverId);
    if (!row) return;
    row.points += CHAMP_POINTS[i];
    if (i === 0) row.wins++;
    if (i < 3) row.podiums++;
    row.finishes.push(i + 1);
  });
  const finishCredits = FINISH_CREDITS[result.playerPos - 1] || 150;
  const bonus = (result.driftPoints || 0) > 0 ? Math.floor((result.driftPoints || 0) / 100) : 0;
  const nearMissBonus = (result.nearMisses || 0) * 25;
  const earned = finishCredits + bonus + nearMissBonus + (result.featCredits || 0);
  career.credits += earned;
  career.totalCreditsEarned += earned;
  career.gpsDone++;
  const gpName = result.gpName || ('GP ' + (result.gpIndex + 1));
  career.results.push(
    gpName + ' — P' + result.playerPos + ' · +' + earned + ' CR · best ' + result.bestLapText,
  );
  career.races.push({
    gpIndex: result.gpIndex,
    playerPos: result.playerPos,
    earned,
    bestLap: result.bestLap,
    driftPoints: result.driftPoints || 0,
    nearMisses: result.nearMisses || 0,
    cleanCorners: result.cleanCorners || 0,
  });
  return earned;
}

/** Standings sorted by points (ties broken by wins, then podiums). */
export function sortedStandings(career) {
  return career.standings
    .slice()
    .sort((a, b) => b.points - a.points || b.wins - a.wins || b.podiums - a.podiums)
    .map((row, i) => ({ ...row, pos: i + 1 }));
}

/** The player's current championship position. */
export function playerChampPos(career) {
  const sorted = sortedStandings(career);
  const row = sorted.find((s) => s.you);
  return row ? row.pos : 8;
}

/** Is the player the champion after all 5 GPs? */
export function isChampion(career) {
  return career.gpsDone >= 5 && playerChampPos(career) === 1;
}

// ---------------------------------------------------------------------------
// Feats — each one has a check function over the race summary + career.
// The main loop calls checkFeats after every race (and live for the
// in-race ones like near-miss streaks).
// ---------------------------------------------------------------------------

export const FEAT_CHECKS = {
  'first-win': (race) => race.playerPos === 1,
  'pole-to-flag': (race) => race.playerPos === 1 && race.minPos === 1,
  'comeback': (race) => race.playerPos === 1 && race.maxPos === 8,
  'near-miss-3': (race) => race.nearMisses >= 3,
  'near-miss-10': (race) => race.nearMisses >= 10,
  'drift-king': (race) => race.driftPoints >= 5000,
  'drift-master': (race) => race.longestDrift >= 4,
  'clean-race': (race) => race.offRoadExcursions === 0,
  'clean-corners': (race) => race.cleanCorners >= 10,
  'fastest-lap': (race) => race.fastestLap === true,
  'duel-won': (race) => race.gpIndex === 1 && race.playerPos === 1,
  'storm-rider': (race) => race.gpIndex === 4 && race.finished === true,
  'storm-winner': (race) => race.gpIndex === 4 && race.playerPos === 1,
  'shortcut-ace': (race) => race.shortcutGain === true,
  'pit-gamble': (race) => race.pitted === true && race.playerPos <= 3,
  'no-pit': (race) => race.gpIndex >= 3 && race.pitted === false && race.playerPos === 1,
  'landmark-tour': (race, career) => Object.keys(career.landmarksSeen).length >= 24,
  'champion': (race, career) => career.gpsDone >= 5 && playerChampPos(career) === 1,
  'rich': (race, career) => career.credits >= 5000,
  'nitro-junkie': (race) => race.nitroUses >= 15,
};

/** Check all feats against a race summary. Returns newly unlocked feats. */
export function checkFeats(career, race) {
  const newly = [];
  for (const feat of FEATS) {
    if (career.featsUnlocked[feat.id]) continue;
    const check = FEAT_CHECKS[feat.id];
    if (check && check(race, career)) {
      career.featsUnlocked[feat.id] = true;
      career.credits += feat.reward;
      newly.push(feat);
    }
  }
  career.featsNew = newly;
  return newly;
}

/** Feats view model for the HUD footer. */
export function featsView(career) {
  return FEATS.map((f) => ({
    name: f.name,
    desc: f.desc,
    reward: f.reward,
    unlocked: !!career.featsUnlocked[f.id],
  }));
}

/** Save / load career to localStorage (best effort, never throws). */
export function saveCareer(career) {
  try {
    localStorage.setItem('monsoon-gp-career', JSON.stringify(career));
    return true;
  } catch (e) {
    return false;
  }
}

export function loadCareer() {
  try {
    const raw = localStorage.getItem('monsoon-gp-career');
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || !data.standings) return null;
    return data;
  } catch (e) {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Season summary: the story of the championship so far, in numbers and
// words — for the standings screen and the champion screen. Plus the
// head-to-head with RAKA (the duel that defines the season) and each
// rival's recent form (last 3 finishes), so the standings read like a
// season, not a spreadsheet.
// ---------------------------------------------------------------------------

/** Season summary view model. */
export function seasonSummary(career) {
  const sorted = sortedStandings(career);
  const player = sorted.find((s) => s.you);
  const leader = sorted[0];
  const totalPoints = sorted.reduce((a, s) => a + s.points, 0);
  return {
    gpsDone: career.gpsDone,
    playerPos: player ? player.pos : 8,
    playerPoints: player ? player.points : 0,
    leaderName: leader ? leader.name : '—',
    leaderPoints: leader ? leader.points : 0,
    gapToLeader: player && leader ? leader.points - player.points : 0,
    totalPoints,
    creditsEarned: career.totalCreditsEarned,
    feats: Object.keys(career.featsUnlocked).length,
    landmarks: Object.keys(career.landmarksSeen).length,
    headline: seasonHeadline(career, player, leader),
  };
}

function seasonHeadline(career, player, leader) {
  if (career.gpsDone === 0) return 'The season has not started. Five Grands Prix, one crown.';
  if (player && player.pos === 1) {
    return 'ARYA leads the championship after ' + career.gpsDone + ' GP' +
      (career.gpsDone > 1 ? 's' : '') + ' — the crown is theirs to lose.';
  }
  if (player && player.pos <= 3) {
    return 'ARYA is P' + player.pos + ', ' + (leader.points - player.points) +
      ' points off ' + leader.name + ' — the title is alive.';
  }
  return 'ARYA is P' + (player ? player.pos : 8) + ' — the Finale is the last chance.';
}

/** Head-to-head vs one rival across the season so far. */
export function headToHead(career, rivalId) {
  const player = career.standings.find((s) => s.you);
  const rival = career.standings.find((s) => s.id === rivalId);
  if (!player || !rival) return null;
  let wins = 0;
  let losses = 0;
  let draws = 0;
  // Loop over the finishes arrays, not career.races — fabricated/shot
  // careers can carry finishes without race records.
  const n = Math.max(player.finishes.length, rival.finishes.length);
  for (let i = 0; i < n; i++) {
    const pFin = player.finishes[i];
    const rFin = rival.finishes[i];
    if (pFin == null || rFin == null) continue;
    if (pFin < rFin) wins++;
    else if (pFin > rFin) losses++;
    else draws++;
  }
  return {
    rival: rival.name,
    wins, losses, draws,
    pointsDiff: player.points - rival.points,
    text: 'vs ' + rival.name + ': ' + wins + 'W-' + losses + 'L' +
      (draws ? '-' + draws + 'D' : '') + ' · ' +
      (player.points >= rival.points ? '+' : '') + (player.points - rival.points) + ' PTS',
  };
}

/** Recent form: last 3 finishes as a string like "P2 P1 P3". */
export function formString(row) {
  const last = row.finishes.slice(-3);
  if (!last.length) return '—';
  return last.map((f) => 'P' + f).join(' ');
}

/** Form view model for the standings table (every driver, last 3). */
export function formView(career) {
  return sortedStandings(career).map((row) => ({
    name: row.name,
    you: row.you,
    form: formString(row),
    trend: formTrend(row),
  }));
}

function formTrend(row) {
  const f = row.finishes.slice(-3);
  if (f.length < 2) return '—';
  const first = f[0];
  const last = f[f.length - 1];
  if (last < first) return '▲ IMPROVING';
  if (last > first) return '▼ SLIPPING';
  return '● STEADY';
}

/** The closest championship battle: smallest points gap in the top 3. */
export function closestBattle(career) {
  const sorted = sortedStandings(career).slice(0, 3);
  if (sorted.length < 2) return null;
  let best = null;
  for (let i = 0; i < sorted.length - 1; i++) {
    const gap = sorted[i].points - sorted[i + 1].points;
    if (!best || gap < best.gap) {
      best = { a: sorted[i].name, b: sorted[i + 1].name, gap };
    }
  }
  return best;
}
