// ============================================================================
// MONSOON GP — main.js
// The game itself: state machine (title -> countdown -> racing -> yourcall
// -> race end -> standings/garage -> next GP -> champion), the race
// controller (laps, positions, near-misses, pit call, shortcut, landmarks),
// input, and the frame loop that ties render + HUD + audio + radio together.
// Staging mode (?shot=...) renders one deterministic frame per preset and
// sets window.__shotReady — that is how the entry's screenshots are made.
// ============================================================================

import {
  VIEW_W, VIEW_H, GRANDS_PRIX, DRIVERS, PLAYER_ID, CHAMP_POINTS,
  SEGMENT_LENGTH, PLAYER_Z, TUNE, KEYS, HINTS, MAX_SPEED, landmarksForGp,
} from './config.js';
import { buildTrack, segmentAt, segmentAhead, lapFraction, distanceToFinish, inShortcut } from './track.js';
import { createCarState, stepPlayer, wearTyres, gripFactor, isNearMiss, gapSeconds } from './physics.js';
import { createRival, stepRival, computePositions, buildGrid, gapTo } from './ai.js';
import { createNitro, earnNitro, burnNitro, updateGate, bankDriftNitro } from './nitro.js';
import { createWeather, stepWeather, rainGrip, rainDrops, stormCountdown, skyColors } from './weather.js';
import { AudioEngine } from './audio.js';
import { createRadio, stepRadio, say, sayNow, radioLog, announceLandmark, raceStartScript, featAnnounce } from './radio.js';
import {
  createCareer, computeStats, buyUpgrade, garageView, carStatsView,
  recordRace, sortedStandings, playerChampPos, checkFeats, featsView,
  saveCareer, loadCareer, seasonSummary, headToHead, formView, closestBattle,
} from './career.js';
import {
  renderSky, renderSkyline, renderRoad, drawPlayerCar, renderHeadlights,
  renderRain, renderSplashes, drawPhotoFinish,
} from './render.js';
import {
  FONT, drawTopBar, drawLeftPanel, drawRightPanel, drawBottomBar,
  drawToasts, drawYourCall, drawStandings, drawTitle, drawCountdown,
  drawRaceEnd, drawHint, drawSetup,
} from './hud.js';
import { createTutorial, tutorialObserve, stepHints, skipTutorial, drawTutorialCard } from './tutorial.js';
import { parseShotQuery, buildShotState, markShotReady, SHOT_FILES } from './shots.js';
import { ParticleSystem, emitCarSpray, RainRings } from './particles.js';
import { createSectorTimer, stepSectors, resetLapSectors, completeLapSectors, sectorHud, sectorTable } from './sectors.js';
import { loadRecords, submitLap, recordFor, recordsView } from './records.js';
import { liveryFor } from './liveries.js';
import { createAnnouncer, announce, stepAnnouncer, excitementView, maybeChant, stepChant, chantText, markBigMoment } from './commentary.js';
import { checkObjective, objectiveView, objectiveProgress } from './goals.js';
import { pressQuote, seasonNarrative } from './rivalry.js';
import { createSetup, setupMove, setupBriefing, setupAdvice, setupLine, difficultyLine, setupStats, currentSetup } from './setup.js';
import { DRIVER_QUOTES } from './data.js';
import { mulberry32, rngFrom, clamp, lerp, fmtTime, fmtGap, fmtCredits, fmtSpeed } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

// ---------------------------------------------------------------------------
// Game state
// ---------------------------------------------------------------------------

const game = {
  mode: 'title', // title | countdown | racing | yourcall | raceend | standings | champion
  time: 0,
  gpIndex: 0,
  career: null,
  race: null,
  audio: new AudioEngine(),
  tutorial: createTutorial(),
  shot: null, // staging preset when ?shot= is present
  shotView: null,
  muted: false,
  cameraMode: 0, // 0 chase, 1 far
  raceTime: 0,
};

function announceStatus(msg) {
  if (statusEl) statusEl.textContent = msg;
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

const keysDown = new Set();
const pressed = new Set(); // edge-triggered, cleared each frame

function keyMatches(code, list) {
  return list.includes(code);
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
  if (!e.repeat) pressed.add(e.code);
  keysDown.add(e.code);
  game.audio.ensure();
  if (keyMatches(e.code, KEYS.mute)) {
    game.muted = game.audio.toggleMute();
  }
});
window.addEventListener('keyup', (e) => keysDown.delete(e.code));
window.addEventListener('blur', () => keysDown.clear());

function readInput() {
  return {
    throttle: KEYS.up.some((k) => keysDown.has(k)),
    braking: KEYS.down.some((k) => keysDown.has(k)),
    steer: (KEYS.left.some((k) => keysDown.has(k)) ? -1 : 0) +
           (KEYS.right.some((k) => keysDown.has(k)) ? 1 : 0),
    nitro: KEYS.nitro.some((k) => keysDown.has(k)),
  };
}

function wasPressed(list) {
  return list.some((k) => pressed.has(k));
}

// ---------------------------------------------------------------------------
// Race setup
// ---------------------------------------------------------------------------

function newRace(gpIndex, opts) {
  const gp = GRANDS_PRIX[gpIndex];
  const seed = 'race:' + gp.id + ':' + game.career.gpsDone;
  const track = buildTrack(gp);
  const rng = rngFrom(seed);
  const grid = buildGrid(DRIVERS, PLAYER_ID, track.length);

  const player = createCarState();
  const playerSlot = grid.find((s) => s.driver.id === PLAYER_ID);
  player.z = playerSlot.z;
  player.x = playerSlot.x;

  const rivals = [];
  for (const slot of grid) {
    if (slot.driver.id === PLAYER_ID) continue;
    const rival = createRival(slot.driver, slot.z, slot.x, seed);
    rival.gridPos = slot.gridPos;
    rivals.push(rival);
  }

  const weather = createWeather(gp, seed);
  let stats = computeStats(game.career);
  // Pre-race setup: apply the chosen setup + difficulty to the race stats.
  if (opts && opts.setup) {
    stats = setupStats(stats, opts.setup);
    game.difficulty = opts.setup.difficulty;
  }
  const nitro = createNitro(stats.nitroMax);
  const radio = createRadio(rngFrom(seed + ':radio'));
  const particles = new ParticleSystem();
  const rainRings = new RainRings();
  const sectors = createSectorTimer(track.length);
  const records = game.records || loadRecords();
  game.records = records;
  const announcer = createAnnouncer(rngFrom(seed + ':ann'));

  const race = {
    gp, gpIndex, track, rng, seed,
    player, rivals, weather, nitro, radio, stats,
    particles, rainRings, sectors, records, announcer,
    raceTime: 0,
    countdown: 3.0,
    countStep: 3,
    lapStartTime: 0,
    finished: false,
    finishOrder: [],
    finishTimes: {},
    toasts: [],
    nearMisses: 0,
    nearMissCooldowns: {},
    cleanCorners: 0,
    lateBrakes: 0,
    offRoadExcursions: 0,
    longestDrift: 0,
    driftPoints: 0,
    nitroUses: 0,
    pitted: false,
    yourCallShown: false,
    yourCallResolved: false,
    yourCallHover: 1,
    shortcutTaken: false,
    shortcutGain: false,
    shortcutCooldown: 0,
    landmarksSeenThisRace: [],
    nextLandmarkIdx: 0,
    minPos: 5,
    maxPos: 5,
    lastLapTime: 0,
    bestLap: 0,
    fastestLap: false,
    stormWarned: false,
    lowTyreWarned: false,
    minimapPoints: buildMinimapPoints(track),
    sprayPoints: [],
    splashPoints: [],
    lastGoalCheck: 0,
    posById: {},
    rivalPosOf(id) { return this.posById[id] || 8; },
  };
  raceStartScript(radio, gp);
  return race;
}

/** Minimap outline: a closed loop on an oval, radius modulated by the
 *  track's curves, so every GP reads as a circuit at a glance. */
function buildMinimapPoints(track) {
  const n = track.segments.length;
  const pts = [];
  let cumCurve = 0;
  for (let i = 0; i < n; i += 2) {
    const seg = track.segments[i];
    cumCurve += seg.curve * 0.02;
    const frac = i / n;
    const angle = frac * Math.PI * 2 - Math.PI / 2;
    const r = 0.36 + Math.sin(cumCurve) * 0.10 + Math.cos(frac * Math.PI * 4) * 0.04;
    const px = 0.5 + Math.cos(angle) * r * 1.15;
    const py = 0.5 + Math.sin(angle) * r * 0.8;
    pts.push([clamp(px, 0.04, 0.96), clamp(py, 0.06, 0.94)]);
  }
  return pts;
}

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------

function addToast(race, title, sub, color) {
  race.toasts.push({ title, sub: sub || '', color: color || '#ffd166', born: game.time });
  if (race.toasts.length > 3) race.toasts.shift();
}

// ---------------------------------------------------------------------------
// Race flow: start, finish, next GP
// ---------------------------------------------------------------------------

function startGame() {
  const saved = loadCareer();
  game.career = saved || createCareer();
  computeStats(game.career);
  game.gpIndex = game.career.gpsDone;
  if (game.gpIndex >= 5) {
    game.mode = 'champion';
    return;
  }
  // Every GP starts at the setup screen — GP1 included.
  game.setup = createSetup(game.gpIndex);
  game.mode = 'setup';
  announceStatus('Grand Prix ' + (game.gpIndex + 1) + ' of 5: ' + GRANDS_PRIX[game.gpIndex].name);
}

function finishRace() {
  const race = game.race;
  race.finished = true;
  const { order, gap, times } = computeFinishOrder(race);
  // Photo finish: top 2 within 0.15s at the line.
  if (gap < 0.15) {
    race.photoFinish = gap;
    game.audio.crowdRoar();
  }
  const playerPos = order.indexOf(PLAYER_ID) + 1;
  const raceSummary = {
    gpIndex: race.gpIndex,
    gpName: race.gp.name,
    order,
    playerPos,
    playerTime: race.raceTime,
    finishTimes: times,
    bestLap: race.bestLap,
    bestLapText: fmtTime(race.bestLap),
    driftPoints: Math.round(race.driftPoints),
    nearMisses: race.nearMisses,
    cleanCorners: race.cleanCorners,
    offRoadExcursions: race.offRoadExcursions,
    longestDrift: race.longestDrift,
    nitroUses: race.nitroUses,
    pitted: race.pitted,
    shortcutGain: race.shortcutGain,
    finished: true,
    minPos: race.minPos,
    maxPos: race.maxPos,
    fastestLap: race.fastestLap,
  };
  // Fastest lap: compare with the AI best laps.
  let bestAiLap = Infinity;
  for (const r of race.rivals) {
    if (r.bestLap > 0) bestAiLap = Math.min(bestAiLap, r.bestLap);
  }
  raceSummary.fastestLap = race.bestLap > 0 && race.bestLap <= bestAiLap;
  const newly = checkFeats(game.career, raceSummary);
  const featCredits = newly.reduce((s, f) => s + f.reward, 0);
  raceSummary.featCredits = featCredits;
  raceSummary.featsNew = newly;
  const earned = recordRace(game.career, raceSummary);
  raceSummary.creditsEarned = earned;
  raceSummary.sectorTable = sectorTable(race.sectors);
  race.summary = raceSummary;
  // GP objective: bonus credits + toast when the stated objective is met.
  const obj = checkObjective(race.gp, race);
  raceSummary.objective = obj;
  raceSummary.pressQuote = pressQuote(race.gpIndex, playerPos, race.rng);
  raceSummary.seasonNarrative = seasonNarrative(game.career);
  if (obj.done) {
    game.career.credits += obj.bonus;
    raceSummary.creditsEarned += obj.bonus;
    addToast(race, 'OBJECTIVE COMPLETE', obj.text + '  +' + obj.bonus + ' CR', '#4ade80');
    say(race.radio, 'objective', { GP: race.gp.name }, 0);
  }
  saveCareer(game.career);
  // Radio: win / podium / lose.
  if (playerPos === 1) say(race.radio, 'win', { GP: race.gp.name }, 0);
  else if (playerPos <= 3) say(race.radio, 'podium', { P: playerPos }, 0);
  else say(race.radio, 'lose', {}, 0);
  if (playerPos === 1) announce(race.announcer, 'win', { DRIVER: 'ARYA', GP: race.gp.name }, 0, 40);
  for (const f of newly) featAnnounce(race.radio, f);
  game.mode = 'raceend';
  announceStatus('Race finished — P' + playerPos + ' in the ' + race.gp.name);
}

/** Finish order: player + rivals sorted by finish time — real for finished
 *  cars, projected from remaining distance for the rest. Returns the order,
 *  the P1-P2 gap in seconds (for the photo-finish call) and per-driver
 *  times for the results screen. */
function computeFinishOrder(race) {
  const track = race.track;
  const total = track.length * race.gp.laps;
  const all = [{ id: PLAYER_ID, lap: race.player.lap, z: race.player.z, time: race.raceTime, finished: true }];
  for (const r of race.rivals) {
    all.push({
      id: r.driver.id, lap: r.lap, z: r.z,
      finished: !!r.finished,
      time: r.finished ? r.finishTime : race.raceTime + (total - r.z) / Math.max(200, r.speed),
    });
  }
  // Sort by time alone. (The first build mixed time-sort for finished
  // pairs with progress-sort otherwise — and fed the player a stale
  // race.playerLap stuck at 1, so the player always sorted last: GP4
  // showed P8 with the 2nd-fastest time, +55.1s, behind a P7 at +236.0s.
  // The live ladder was never affected — it uses player.lap.)
  all.sort((a, b) => a.time - b.time);
  const order = all.map((c) => c.id);
  const gap = all.length > 1 ? Math.abs(all[1].time - all[0].time) : 99;
  const times = {};
  for (const c of all) times[c.id] = c.time;
  return { order, gap, times };
}

function nextStep() {
  // After a race: standings/garage, or champion screen after GP5.
  if (game.career.gpsDone >= 5) {
    game.mode = 'champion';
    return;
  }
  game.mode = 'standings';
}

function startNextGp() {
  if (game.career.gpsDone >= 5) {
    game.mode = 'champion';
    return;
  }
  // Pre-race setup: pick a setup + difficulty, read the briefing.
  game.setup = createSetup(game.career.gpsDone);
  game.mode = 'setup';
}

function confirmSetup() {
  const setup = game.setup;
  const gp = setup.gp;
  const rec = game.records ? recordFor(game.records, gp.id) : null;
  game.setupBriefing = setupBriefing(setup, rec);
  game.gpIndex = setup.gpIndex;
  game.race = newRace(setup.gpIndex, { setup });
  game.mode = 'countdown';
}

// ---------------------------------------------------------------------------
// Per-frame race update
// ---------------------------------------------------------------------------

function updateRace(dt) {
  const race = game.race;
  const gp = race.gp;
  const input = readInput();
  const player = race.player;
  const track = race.track;
  race.raceTime += dt;

  // Weather + storm.
  const wEvents = stepWeather(race.weather, dt, true);
  if (wEvents.stormHit) {
    say(race.radio, 'rainUp', {}, 0);
    announce(race.announcer, 'rainUp', {}, 0, 18);
    addToast(race, 'STORM LANDFALL', 'Rain level ' + (race.weather.level + 1) + ' — grip dropping', '#ef4444');
    game.audio.thunder();
  }
  if (wEvents.lightning) {
    say(race.radio, 'lightning', {}, 25);
    game.audio.thunder();
  }
  if (!race.stormWarned && race.weather.stormIn < 30 && !race.weather.stormHit) {
    race.stormWarned = true;
    say(race.radio, 'stormCountdown', { T: stormCountdown(race.weather) }, 0);
  }

  // Grip: rain x tyres x upgrades.
  const rain = rainGrip(race.weather);
  const grip = gripFactor(rain, player.tyre, race.stats, player.pitted);
  const seg = segmentAt(track, player.z);
  const ahead = segmentAhead(track, player.z, 6);
  const puddle = seg.puddle * (0.55 + race.weather.level * 0.45);

  // Nitro: burn or earn.
  const wantNitro = input.nitro && player.speedFrac > 0.25;
  if (wantNitro && race.nitro.amount > 0 && !player.nitro) race.nitroUses++;
  const burning = burnNitro(race.nitro, dt, wantNitro);
  if (burning && !player.nitro) game.audio.nitroBoost();
  const gateOpened = updateGate(race.nitro);
  if (gateOpened) {
    say(race.radio, 'shortcut', {}, 0);
    addToast(race, 'SHORTCUT OPEN', 'Nitro ≥ 50% — deep water cut ahead', '#4ade80');
  }

  // Physics.
  const events = {};
  const prevZ = player.z;
  stepPlayer(player, {
    throttle: input.throttle,
    braking: input.braking,
    steer: input.steer,
    nitro: burning,
  }, {
    dt, curve: seg.curve, curveAhead: ahead.curve,
    grip, rain: race.weather.level, puddle,
    puddleSide: seg.puddleSide, stats: race.stats,
    nitroAmount: race.nitro.amount,
    segmentIndex: seg.index,
    shortcut: inShortcut(track, player.z) && race.nitro.gateOpen,
  }, events);

  // Shortcut: inside the cut with the gate open = time gain.
  if (inShortcut(track, player.z) && race.nitro.gateOpen && !race.shortcutTaken) {
    race.shortcutTaken = true;
    say(race.radio, 'shortcutTaken', {}, 0);
    announce(race.announcer, 'shortcut', { DRIVER: 'ARYA' }, 0, 20);
    addToast(race, 'SHORTCUT!', 'Through the deep water — time gained', '#4ade80');
  }

  // Lap counting.
  const totalLaps = gp.laps;
  const lapNow = Math.floor(player.z / track.length) + 1;
  if (lapNow > player.lap && player.lap <= totalLaps) {
    const lapTime = race.raceTime - race.lapStartTime;
    player.lapTimes.push(lapTime);
    race.lastLapTime = lapTime;
    if (race.bestLap === 0 || lapTime < race.bestLap) race.bestLap = lapTime;
    race.lapStartTime = race.raceTime;
    player.lap = lapNow;
    // Track record? A new fastest lap at this GP goes on the board.
    const newRecord = submitLap(race.records, gp.id, lapTime, 'ARYA');
    if (newRecord) {
      say(race.radio, 'record', { GP: gp.name }, 0);
      addToast(race, 'TRACK RECORD', 'New fastest lap — ' + fmtTime(lapTime), '#ffd166');
      game.audio.featUnlock();
    }
    // The lap line is the S3 boundary: complete the running sector first,
    // or S3 is lost at every lap boundary (the old code reset first).
    completeLapSectors(race.sectors, race.raceTime);
    if (lapNow <= totalLaps) {
      say(race.radio, lapNow === totalLaps ? 'finalLap' : 'lap', {}, 0);
      addToast(race, lapNow === totalLaps ? 'FINAL LAP' : 'LAP ' + lapNow + '/' + totalLaps,
        'Best ' + fmtTime(race.bestLap), lapNow === totalLaps ? '#ef4444' : '#ffd166');
      if (lapNow === totalLaps) announce(race.announcer, 'finalLap', {}, 0, 25);
    }
  }

  // Sectors: live delta + purple-sector calls, every frame.
  const lapPos = player.z % track.length;
  const sectorEvent = stepSectors(race.sectors, lapPos, race.raceTime);
  if (sectorEvent) {
    if (sectorEvent.color === 'purple') {
      say(race.radio, 'sectorPurple', {}, 0);
      addToast(race, 'PURPLE SECTOR', 'Personal best — ' + fmtTime(sectorEvent.time), '#c084fc');
    } else if (sectorEvent.color === 'green') {
      addToast(race, 'SECTOR ' + (sectorEvent.index + 1) + ' GREEN',
        fmtTime(sectorEvent.time) + ' · Δ ' + sectorEvent.delta.toFixed(2), '#4ade80');
    }
  }

  // YOUR CALL: at the start of lap 2, once per race.
  if (player.lap === 2 && !race.yourCallShown && !race.yourCallResolved) {
    race.yourCallShown = true;
    game.mode = 'yourcall';
    say(race.radio, 'pitCall', {}, 0);
    announce(race.announcer, 'pitCall', {}, 0, 10);
    game.audio.blip(440, 0.2, 'square', 0.15);
    return;
  }

  // Tyre wear + warnings.
  wearTyres(player, dt, race.weather.level, player.lap - 1);
  if (player.tyre < 0.35 && !race.lowTyreWarned) {
    race.lowTyreWarned = true;
    say(race.radio, 'lowTyre', {}, 0);
  }

  // Events from physics -> nitro, radio, toasts, feats.
  if (events.cleanCorner) {
    race.cleanCorners++;
    earnNitro(race.nitro, TUNE.nitroCleanCorner, 'clean corner');
    say(race.radio, 'cleanCorner', {}, 8);
    addToast(race, 'CLEAN CORNER', '+10 NITRO', '#4ade80');
    game.audio.cleanCorner();
  }
  if (events.lateBrake) {
    race.lateBrakes++;
    say(race.radio, 'lateBrake', {}, 10);
    addToast(race, 'LATE BRAKE', 'Speed ×0.58 — brake earlier', '#ef4444');
    game.audio.lateBrake();
  }
  if (events.aquaplane) {
    say(race.radio, 'aquaplane', {}, 12);
    game.audio.aquaplane();
  }
  if (events.driftStart) {
    game.audio.ensureSkid();
    say(race.radio, 'drift', {}, 12);
  }
  if (events.driftEnd) {
    const pts = Math.round(events.driftEnd.points);
    race.driftPoints += pts;
    race.longestDrift = Math.max(race.longestDrift, events.driftEnd.time);
    bankDriftNitro(race.nitro, events.driftEnd.points);
    if (events.driftEnd.time > 1.5) {
      addToast(race, 'DRIFT +' + pts, 'x' + player.driftMultiplier.toFixed(1) + ' multiplier', '#c084fc');
    }
    if (events.driftEnd.time > 3) announce(race.announcer, 'drift', {}, 0, 16);
  }
  if (events.offRoad) {
    race.offRoadExcursions++;
    say(race.radio, 'lateBrake', {}, 15);
  }

  // Near-misses vs rivals.
  for (const rival of race.rivals) {
    const cd = race.nearMissCooldowns[rival.driver.id] || 0;
    if (cd > 0) {
      race.nearMissCooldowns[rival.driver.id] = cd - dt;
      continue;
    }
    if (isNearMiss(player.x, rival.x, player.z, rival.z)) {
      race.nearMissCooldowns[rival.driver.id] = 3;
      race.nearMisses++;
      earnNitro(race.nitro, TUNE.nitroNearMiss, 'near-miss');
      say(race.radio, 'nearMiss', {}, 5);
      addToast(race, 'NEAR-MISS +15', 'NITRO BANKED — ' + rival.driver.name, '#38bdf8');
      game.audio.nearMiss();
    }
  }

  // Landmarks: announce when the player passes one.
  const lms = track.segments.filter((s) => s.landmark);
  for (const s of lms) {
    const lmZ = s.index * SEGMENT_LENGTH;
    const prevLapPos = prevZ % track.length;
    const newLapPos = player.z % track.length;
    const crossed = prevLapPos < lmZ && newLapPos >= lmZ;
    if (crossed && !race.landmarksSeenThisRace.includes(s.landmark.id)) {
      race.landmarksSeenThisRace.push(s.landmark.id);
      game.career.landmarksSeen[s.landmark.id] = true;
      announceLandmark(race.radio, s.landmark, s.landmark.side);
      announce(race.announcer, 'landmark', { NAME: s.landmark.name }, 20, 8);
      addToast(race, 'LANDMARK', s.landmark.name, '#7dd3fc');
    }
  }

  // Rivals.
  const allCars = [{ z: player.z, x: player.x, lap: player.lap }, ...race.rivals];
  for (const rival of race.rivals) {
    const rSeg = segmentAt(track, rival.z);
    const rAhead = segmentAhead(track, rival.z, 6);
    stepRival(rival, {
      dt, curve: rSeg.curve, curveAhead: rAhead.curve,
      grip: rain * 0.95, rain: race.weather.level,
      puddle: rSeg.puddle * (0.55 + race.weather.level * 0.45),
      segmentIndex: rSeg.index, playerZ: player.z, playerX: player.x,
      raceTime: race.raceTime,
    }, race.stats, allCars);
    // Rival lap counting.
    const rLap = Math.floor(rival.z / track.length) + 1;
    if (rLap > rival.lap) {
      rival.lap = rLap;
      if (rLap > gp.laps && !rival.finished) {
        rival.finished = true;
        rival.finishTime = race.raceTime;
      }
    }
  }

  // Announcer: step the crowd excitement every frame.
  stepAnnouncer(race.announcer, dt, race.raceTime, true);
  stepChant(race.announcer, dt);
  if (race.announcer.excitement >= 80) maybeChant(race.announcer, 'general');

  // Positions + gaps.
  const cars = [
    { id: PLAYER_ID, lap: player.lap, z: player.z },
    ...race.rivals.map((r) => ({ id: r.driver.id, lap: r.lap, z: r.z })),
  ];
  const { sorted, pos } = computePositions(cars, track.length);
  const playerCar = cars[0];
  const playerPos = pos.get(playerCar);
  race.posById = {};
  for (const c of cars) race.posById[c.id] = pos.get(c);
  race.minPos = Math.min(race.minPos, playerPos);
  race.maxPos = Math.max(race.maxPos, playerPos);
  // Lead change? The announcer calls it for the crowd.
  const leaderId = sorted[0].id;
  if (race.leaderId && race.leaderId !== leaderId) {
    const newLeader = DRIVERS.find((d) => d.id === leaderId);
    announce(race.announcer, 'leadChange', { NEW: newLeader.name, PLACE: seg.zone || 'the straight' }, 15, 22);
  }
  race.leaderId = leaderId;
  if (playerPos < (race.prevPos || 5)) {
    say(race.radio, 'overtake', {}, 8);
    markBigMoment(race.announcer);
  } else if (playerPos > (race.prevPos || 5)) {
    say(race.radio, 'overtaken', {}, 10);
  }
  race.prevPos = playerPos;
  race.playerPos = playerPos;

  // Duel (Thamrin GP2): gap to RAKA.
  if (gpIndexIsDuel(race.gpIndex)) {
    const raka = race.rivals.find((r) => r.driver.id === 'raka');
    if (raka) {
      const gap = gapTo(playerCar, { lap: raka.lap, z: raka.z }, track.length, Math.max(200, player.speed));
      race.duelGap = gap;
      if (Math.floor(race.raceTime) % 20 === 0 && race.raceTime - (race.lastDuelSay || 0) > 18) {
        race.lastDuelSay = race.raceTime;
        say(race.radio, 'duel', { GAP: gap.toFixed(1) + 's ' + (gap > 0 ? 'behind' : 'ahead') }, 0);
      }
    }
  }

  // Tutorial observes the drive.
  tutorialObserve(game.tutorial, events, input, {
    speedFrac: player.speedFrac,
    nitroBurning: burning,
    yourCallResolved: race.yourCallResolved,
    shortcutTaken: race.shortcutTaken,
  });

  // Radio + audio.
  stepRadio(race.radio, dt, race.raceTime);
  game.audio.setRainLevel(race.weather.level);
  game.audio.setRainLayers(race.weather.level);
  game.audio.setStorm(race.weather.level >= 3 ? (race.weather.level - 2) / 1 : 0);
  game.audio.setCrowd((race.announcer ? race.announcer.excitement : 35) / 100);
  game.audio.update(dt, {
    speedFrac: player.speedFrac,
    throttle: input.throttle,
    nitro: burning,
    racing: true,
    drifting: player.drifting,
    slide: Math.abs(player.slide),
    rainLevel: race.weather.level,
  });

  // Hints.
  race.hint = stepHints(game.tutorial, dt);

  // Finish: player crosses the line on the final lap.
  if (player.lap > totalLaps && !race.finished) {
    finishRace();
  }
}

function gpIndexIsDuel(gpIndex) {
  return gpIndex === 1;
}

// ---------------------------------------------------------------------------
// YOUR CALL resolution
// ---------------------------------------------------------------------------

function resolveYourCall(pit) {
  const race = game.race;
  race.yourCallResolved = true;
  if (pit) {
    race.pitted = true;
    game.career.credits = Math.max(0, game.career.credits - TUNE.pitCostCr);
    // Lose 5 seconds of track position: the RIVALS gain 5s of distance.
    // (The first build moved the player BACK 5s of distance instead — it
    // crossed the start line, desynced the lap counter and wrote 0:00.0
    // sectors. Moving rivals forward costs the same 5s and touches nothing.)
    for (const r of race.rivals) r.z += Math.max(1500, r.speed * TUNE.pitTimeSec);
    race.player.tyre = 1.0;
    say(race.radio, 'pitTaken', {}, 0);
    addToast(race, 'PIT DONE', 'Fresh wets · −150 CR · −5.0s', '#4ade80');
  } else {
    race.player.tyre = Math.max(0.05, race.player.tyre);
    say(race.radio, 'pitSkipped', {}, 0);
    addToast(race, 'PRESSING ON', 'Grip −25% to the flag', '#f59e0b');
  }
  game.mode = 'racing';
}

// ---------------------------------------------------------------------------
// HUD view model — everything the HUD functions need, in one object
// ---------------------------------------------------------------------------

function buildHudState() {
  const race = game.race;
  const gp = race.gp;
  const player = race.player;
  const track = race.track;
  const cars = [
    { id: PLAYER_ID, lap: player.lap, z: player.z, name: 'ARYA', you: true, color: '#ff2d2d' },
    ...race.rivals.map((r) => ({ id: r.driver.id, lap: r.lap, z: r.z, name: r.driver.name, you: false, color: r.driver.color })),
  ];
  const { sorted, pos } = computePositions(cars, track.length);
  // Gap reference speed: gapTo's contract is "the leader's speed". The
  // first build passed the PLAYER's instantaneous speed instead — every
  // time the player braked or went off-road, all gaps doubled. Use the
  // leader's average speed (distance / race time): stable and honest.
  // A staged shot uses its composition speed, so the ladder shows the
  // preset gaps (the rivals were placed by time-gap × that same speed).
  const leaderCar = sorted[0];
  const refSpeed = race.raceTime > 5
    ? Math.max(200, leaderCar.z / race.raceTime)
    : Math.max(200, player.speed);
  const gapSpeed = race.ladderSpeed || refSpeed;
  const ladder = sorted.map((c) => {
    const leader = sorted[0];
    const gap = c === leader ? 'LEADER' : '+' + gapTo(c, leader, track.length, gapSpeed).toFixed(2) + 's';
    return { pos: pos.get(c), name: c.name, gap, you: c.you };
  });
  const leader = sorted[0];
  const gapToLeader = leader.you ? '—' : '+' + gapTo(cars[0], leader, track.length, gapSpeed).toFixed(2) + 's';
  const finishDist = distanceToFinish(track, player.z);
  const finishKm = (finishDist / track.length * gp.lengthKm).toFixed(2);
  const goals = raceGoals(race);
  const nextLm = nextLandmark(race);
  return {
    gpIndex: race.gpIndex,
    gpShort: gp.short,
    position: race.playerPos || 5,
    lap: Math.min(player.lap, gp.laps),
    totalLaps: gp.laps,
    bestLap: race.bestLap,
    score: raceScore(race),
    credits: game.career.credits,
    featsUnlocked: Object.keys(game.career.featsUnlocked).length,
    stormIn: Math.max(0, race.weather.stormIn),
    stormText: race.weather.stormHit ? 'HIT' : stormCountdown(race.weather),
    stormHit: race.weather.stormHit,
    rainLevel: race.weather.level,
    tyre: player.tyre,
    engineTemp: 78 + player.speedFrac * 38 + (race.weather.level * 2),
    grip: gripFactor(rainGrip(race.weather), player.tyre, race.stats, player.pitted),
    aquaplaning: player.aquaplaning,
    nitro: race.nitro.amount,
    nitroMax: race.nitro.max,
    condition: player.offRoadExcursions === 0 ? 'CLEAN' : 'SCUFFED',
    driftPoints: Math.round(race.driftPoints),
    driftMult: player.driftMultiplier,
    drifting: player.drifting,
    driftRate: TUNE.driftPointsPerSec * player.driftMultiplier,
    speedKmh: fmtSpeed(player.speed),
    rpm: Math.round(1200 + player.speedFrac * 6800 + (race.nitro.burning ? 800 : 0)),
    rpmFrac: player.speedFrac,
    gear: 1 + Math.min(5, Math.floor(player.speedFrac * 6)),
    lapTime: race.raceTime - race.lapStartTime,
    finishDist: finishKm + ' KM',
    finishNote: player.lap === gp.laps ? 'FINAL LAP — FINISH AHEAD' : 'FINISH LINE IN ' + finishKm + ' KM',
    ladder,
    gapToLeader,
    goals,
    nextLandmark: nextLm,
    radio: radioLog(race.radio, 3),
    minimapPoints: race.minimapPoints,
    minimapCars: minimapCars(race),
    duel: gpIndexIsDuel(race.gpIndex) ? duelText(race) : null,
    duelAhead: race.duelGap != null && race.duelGap <= 0,
    sector: race.sectors ? sectorHud(race.sectors, race.raceTime) : null,
    record: race.records ? recordFor(race.records, gp.id) : null,
    excitement: race.announcer ? excitementView(race.announcer) : null,
    objectiveProgress: objectiveProgress(gp, race),
    chant: race.announcer ? chantText(race.announcer) : null,
  };
}

function raceGoals(race) {
  const gp = race.gp;
  const goals = [];
  if (race.gpIndex === 0) {
    goals.push({ label: 'Finish top 3', done: (race.playerPos || 5) <= 3, progress: 'P' + (race.playerPos || 5) + '/8' });
    goals.push({ label: 'Clean corners 3/10', done: race.cleanCorners >= 3, progress: Math.min(race.cleanCorners, 10) + '/10' });
    goals.push({ label: 'Near-miss once', done: race.nearMisses >= 1, progress: Math.min(race.nearMisses, 1) + '/1' });
  } else if (race.gpIndex === 1) {
    const raka = race.rivals.find((r) => r.driver.id === 'raka');
    const ahead = raka ? (race.playerPos || 5) < posOf(race, 'raka') : false;
    goals.push({ label: 'Beat RAKA', done: ahead, progress: ahead ? 'AHEAD' : 'BEHIND' });
    goals.push({ label: 'Finish the duel', done: false, progress: 'LAP ' + race.player.lap + '/' + gp.laps });
  } else if (race.gpIndex === 2) {
    goals.push({ label: 'Survive the fog', done: race.player.lap >= 2, progress: 'LAP ' + race.player.lap + '/' + gp.laps });
    goals.push({ label: 'No off-road', done: race.offRoadExcursions === 0, progress: race.offRoadExcursions + ' OFF' });
  } else if (race.gpIndex === 3) {
    goals.push({ label: 'Make the pit call (lap 2)', done: race.yourCallResolved, progress: race.yourCallResolved ? 'DONE' : 'LAP 2' });
    goals.push({ label: 'Finish top 3 in the rain', done: (race.playerPos || 5) <= 3, progress: 'P' + (race.playerPos || 5) });
  } else {
    goals.push({ label: 'Finish 5 laps in the storm', done: false, progress: 'LAP ' + race.player.lap + '/5' });
    goals.push({ label: 'Stay ahead of RAKA', done: (race.playerPos || 5) <= 2, progress: 'P' + (race.playerPos || 5) });
  }
  // The Finale has 4 landmarks, the other GPs 5 — the denominator is the
  // GP's real count. (The first build hardcoded /5, so the Finale's
  // Landmarks goal could never complete: 4/5 forever.)
  const lmTotal = landmarksForGp(race.gpIndex).length;
  goals.push({ label: 'Landmarks ' + race.landmarksSeenThisRace.length + '/' + lmTotal, done: race.landmarksSeenThisRace.length >= lmTotal, progress: race.landmarksSeenThisRace.length + '/' + lmTotal });
  return goals;
}

function posOf(race, driverId) {
  const track = race.track;
  const cars = [
    { id: PLAYER_ID, lap: race.player.lap, z: race.player.z },
    ...race.rivals.map((r) => ({ id: r.driver.id, lap: r.lap, z: r.z })),
  ];
  const { sorted } = computePositions(cars, track.length);
  const idx = sorted.findIndex((c) => c.id === driverId);
  return idx + 1;
}

function nextLandmark(race) {
  const track = race.track;
  const lapPos = race.player.z % track.length;
  const segs = track.segments.filter((s) => s.landmark);
  for (const s of segs) {
    const lmZ = s.index * SEGMENT_LENGTH;
    if (lmZ > lapPos) {
      const distKm = ((lmZ - lapPos) / track.length * race.gp.lengthKm).toFixed(1);
      return { name: s.landmark.name, dist: distKm + ' KM' };
    }
  }
  const first = segs[0];
  if (!first) return null;
  const distKm = ((track.length - lapPos + first.index * SEGMENT_LENGTH) / track.length * race.gp.lengthKm).toFixed(1);
  return { name: first.landmark.name, dist: distKm + ' KM' };
}

function minimapCars(race) {
  const track = race.track;
  const out = [];
  const all = [
    { z: race.player.z, you: true, color: '#ff2d2d' },
    ...race.rivals.map((r) => ({ z: r.z, you: false, color: r.driver.color })),
  ];
  for (const c of all) {
    const frac = (c.z % track.length) / track.length;
    const idx = Math.floor(frac * race.minimapPoints.length) % race.minimapPoints.length;
    const p = race.minimapPoints[idx] || [0.5, 0.5];
    out.push({ px: p[0], py: p[1], you: c.you, color: c.color });
  }
  return out;
}

function duelText(race) {
  if (race.duelGap == null) return 'RAKA — GAP UNKNOWN';
  const gap = Math.abs(race.duelGap).toFixed(1);
  return race.duelGap > 0 ? 'RAKA +' + gap + 's AHEAD OF YOU' : 'YOU +' + gap + 's AHEAD OF RAKA';
}

function raceScore(race) {
  return Math.round(
    race.driftPoints + race.nearMisses * 150 + race.cleanCorners * 100 +
    (race.playerPos === 1 ? 2000 : race.playerPos <= 3 ? 1000 : 0) +
    race.raceTime * 2,
  );
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

function renderRace(dt) {
  const race = game.race;
  const gp = race.gp;
  const player = race.player;
  const track = race.track;
  const weather = race.weather;
  const time = game.time;

  // Camera follows the player.
  const cameraZ = player.z - PLAYER_Z;
  const cameraX = player.x * 2100;
  const camera = { x: cameraX, z: cameraZ };

  // Sky + skyline.
  const horizonY = VIEW_H / 2;
  renderSky(ctx, weather, time, horizonY);
  renderSkyline(ctx, gp, horizonY, player.x, time, weather.flash);

  // Road + sprites + rival cars.
  const cars = race.rivals.map((r) => ({
    segmentIndex: Math.floor(r.z / SEGMENT_LENGTH) % track.segments.length,
    x: r.x, color: r.driver.color, name: r.driver.name,
    braking: r.brakeLights, isPlayer: false,
    livery: liveryFor(r.driver.id),
    speedFrac: r.speedFrac, aquaplaning: false, nitro: false,
  }));
  const roadOpts = {
    wet: weather.level / 3,
    fogDensity: 0.7 + weather.level * 0.35,
    time,
    cars,
  };
  renderRoad(ctx, track, player, camera, roadOpts);

  // Headlight beam + player car.
  const carW = game.cameraMode === 1 ? 260 : 330;
  const carX = VIEW_W / 2;
  const carY = VIEW_H - 118;
  renderHeadlights(ctx, carX, carY, carW, weather.level / 3, time);
  drawPlayerCar(ctx, carX, carY, carW, '#ff2d2d', {
    braking: readInput().braking,
    nitro: race.nitro.burning,
    slide: player.slide,
    spray: (weather.level / 3) * player.speedFrac + (player.aquaplaning ? 0.8 : 0),
    time,
    livery: liveryFor('arya'),
  });

  // Particles: spray off every tyre + rain rings on the wet road.
  const sprayCars = [
    {
      screenX: carX, screenY: carY, screenW: carW, screenH: carW * 0.52,
      speedFrac: player.speedFrac, aquaplaning: player.aquaplaning, nitro: race.nitro.burning,
    },
    ...cars.filter((c) => c.screenX != null),
  ];
  emitCarSpray(race.particles, sprayCars, weather.level / 3, dt);
  race.rainRings.update(dt, race.particles, { x: 380, y: 480, w: 520, h: 220 }, weather.level / 3);
  race.particles.update(dt);
  race.particles.draw(ctx);

  // Rain streaks + spray.
  const drops = rainDrops(weather, 900, VIEW_W, VIEW_H, time);
  renderRain(ctx, drops, time);
  if (player.aquaplaning || player.drifting) {
    const pts = [];
    for (let i = 0; i < 14; i++) {
      pts.push({
        x: carX + (Math.sin(time * 31 + i * 2.4) * 120 + (i % 2 ? 60 : -60)),
        y: carY + 10 + (i * 3) % 26,
        r: 2 + (i % 3),
        alpha: 0.25,
      });
    }
    renderSplashes(ctx, pts);
  }

  // HUD (four edges + toasts + tutorial + hint).
  const hud = buildHudState();
  drawTopBar(ctx, hud);
  drawLeftPanel(ctx, hud);
  drawRightPanel(ctx, hud);
  drawBottomBar(ctx, hud);
  drawToasts(ctx, race.toasts, time);
  if (game.tutorial.active && race.gpIndex === 0) {
    drawTutorialCard(ctx, game.tutorial, FONT);
  }
  drawHint(ctx, race.hint || HINTS[0], time);
}

function renderStandingsScreen() {
  const career = game.career;
  const standings = sortedStandings(career).map((row) => ({
    pos: row.pos, name: row.name, you: row.you,
    wins: row.wins, podiums: row.podiums, points: row.points,
  }));
  const stats = carStatsView(career);
  const upgrades = garageView(career).map((u) => ({
    key: u.key, name: u.name, level: u.level, maxLv: u.maxLv,
    price: u.price, effect: u.effect,
  }));
  const feats = featsView(career);
  const nextGp = GRANDS_PRIX[career.gpsDone] ? GRANDS_PRIX[career.gpsDone].name : '—';
  const nextGpId = GRANDS_PRIX[career.gpsDone] ? GRANDS_PRIX[career.gpsDone].id : null;
  const nextRecord = nextGpId && game.records ? recordFor(game.records, nextGpId) : null;
  // Season story: headline + the duel with RAKA + form + closest battle.
  const season = seasonSummary(career);
  const duel = headToHead(career, 'raka');
  const forms = formView(career);
  const battle = closestBattle(career);
  drawStandings(ctx, {
    gpsDone: career.gpsDone,
    credits: fmtCredits(career.credits),
    creditsNum: career.credits,
    nextGp,
    nextRecord: nextRecord ? nextGp + ' RECORD: ' + nextRecord.holder + ' ' + nextRecord.text + ' (' + nextRecord.date + ')' : null,
    standings,
    carStats: stats,
    upgrades,
    feats,
    featsUnlocked: Object.keys(career.featsUnlocked).length,
    results: career.results,
    seasonHeadline: season.headline,
    duelText: duel ? duel.text : null,
    forms,
    battleText: battle ? 'CLOSEST BATTLE: ' + battle.a + ' vs ' + battle.b + ' — ' + battle.gap + ' PTS' : null,
  });
}

function renderChampionScreen() {
  ctx.fillStyle = '#070a12';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const champion = playerChampPos(game.career) === 1;
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 56px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText(champion ? 'CHAMPION OF THE MONSOON' : 'SEASON COMPLETE', VIEW_W / 2, 200);
  ctx.fillStyle = '#fff';
  ctx.font = '400 18px ' + FONT;
  ctx.fillText(
    champion
      ? 'ARYA takes the crown — 5 Grands Prix, 24 landmarks, one storm survived.'
      : 'P' + playerChampPos(game.career) + ' in the championship. The storm remembers everything.',
    VIEW_W / 2, 250,
  );
  const standings = sortedStandings(game.career);
  let y = 320;
  for (const row of standings) {
    ctx.fillStyle = row.you ? '#ff5a5a' : '#e8eefc';
    ctx.font = '700 18px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText('P' + row.pos + '  ' + row.name, VIEW_W / 2 - 200, y);
    ctx.textAlign = 'right';
    ctx.fillText(String(row.points) + ' PTS', VIEW_W / 2 + 200, y);
    y += 34;
  }
  ctx.fillStyle = '#9fb2d8';
  ctx.font = '400 14px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('PRESS R TO RACE THE SEASON AGAIN', VIEW_W / 2, 640);
}

// ---------------------------------------------------------------------------
// Staging: deterministic screenshots
// ---------------------------------------------------------------------------

function buildShotView(presetName, preset, seed) {
  const gp = GRANDS_PRIX[preset.gp];
  const track = buildTrack(gp);
  const rng = rngFrom('shot:' + presetName + ':' + seed);
  const state = buildShotState(presetName, preset, seed);
  // A fake race with the preset's numbers baked in.
  const race = {
    gp, gpIndex: preset.gp, track, rng,
    player: createCarState(),
    rivals: [],
    weather: createWeather(gp, 'shot:' + presetName),
    nitro: createNitro(100),
    radio: createRadio(rng),
    stats: { ...game.career.stats },
    sectors: createSectorTimer(track.length),
    records: game.records || loadRecords(),
    raceTime: 84 + preset.lap * 37,
    toasts: [],
    driftPoints: preset.score * 0.31,
    nearMisses: presetName === 'staging' ? 4 : 2,
    cleanCorners: 7,
    landmarksSeenThisRace: [],
    hint: HINTS[2],
    minimapPoints: buildMinimapPoints(track),
    lapStartTime: 0,
    bestLap: 98.4,
    playerPos: preset.position,
    yourCallShown: false,
    yourCallResolved: false,
    duelGap: -0.4,
  };
  race.weather.level = preset.rain;
  race.weather.stormIn = preset.stormIn;
  race.weather.flash = preset.lightning ? 0.85 : 0;
  race.player.z = track.length * (preset.lap - 1) + track.length * preset.distFrac;
  race.player.x = preset.playerX;
  race.player.lap = preset.lap;
  race.player.speed = MAX_SPEED * preset.speed;
  race.player.speedFrac = preset.speed;
  race.player.tyre = preset.tyre;
  race.player.drifting = preset.driftActive;
  race.player.driftMultiplier = preset.driftActive ? 2.1 : 1;
  race.player.slide = preset.driftActive ? 0.6 : 0;
  race.nitro.amount = Math.round(preset.nitro * 100);
  race.nitro.burning = presetName === 'staging';
  race.lapStartTime = race.raceTime - 41.2;
  // Rivals: some ahead, some behind, at the preset's gaps.
  const grid = buildGrid(DRIVERS, PLAYER_ID, track.length);
  // Shot composition: rivals are placed by time-gap × a fixed reference
  // speed (1,800 units/s). At 1,800 the farthest rival ahead sits ~12
  // segments up the road — inside the same lap, so the ladder order and
  // the top-bar position agree (a bigger speed pushes rivals across the
  // finish line, and the wrap scrambles the order). The live race uses
  // real speeds; the shot is a composed frame.
  const gapSpeed = 1800;
  race.ladderSpeed = gapSpeed;
  // Who is ahead / behind comes from the preset (rivalsAhead/rivalsBehind),
  // so the ladder order always agrees with the top-bar position: the
  // (position-1) drivers ahead are the leaders, everyone else trails.
  // DEWI leads the order so the Finale's "stay ahead of RAKA" goal reads
  // true: RAKA trails ARYA in the storm shot.
  const aheadOrder = ['dewi', 'sinta', 'raka', 'bimo', 'nara', 'gilang', 'tara'];
  const aheadIds = aheadOrder.slice(0, preset.rivalsAhead || 0);
  const behindIds = aheadOrder.slice(preset.rivalsAhead || 0);
  let aiIndex = 0;
  for (const slot of grid) {
    if (slot.driver.id === PLAYER_ID) continue;
    const ahead = aheadIds.includes(slot.driver.id);
    const gapList = ahead ? [0.42, 0.87, 1.31] : [0.55, 1.10, 1.90, 2.60, 3.40, 4.20];
    const gapIdx = ahead ? aheadIds.indexOf(slot.driver.id) : behindIds.indexOf(slot.driver.id);
    const gap = gapList[Math.min(Math.max(gapIdx, 0), gapList.length - 1)];
    const z = ahead
      ? race.player.z + gap * gapSpeed
      : race.player.z - gap * gapSpeed;
    const rival = createRival(slot.driver, z, (aiIndex % 3 - 1) * 0.3, 'shot:' + presetName);
    rival.speed = gapSpeed * 0.98;
    rival.speedFrac = 0.97;
    rival.lap = preset.lap;
    rival.brakeLights = aiIndex % 2 === 0;
    race.rivals.push(rival);
    aiIndex++;
  }
  // Toasts for the shot (born at t=0 so they never age out in staging).
  if (preset.nearMissToast) {
    race.toasts.push({ title: 'NEAR-MISS +15', sub: 'NITRO BANKED — RAKA', color: '#38bdf8', born: 0 });
    race.toasts.push({ title: 'DRIFT +1,240', sub: 'x2.1 multiplier', color: '#c084fc', born: 0 });
  }
  if (presetName === 'storm') {
    race.toasts.push({ title: 'STORM LANDFALL', sub: 'Rain level 4 — grip dropping', color: '#ef4444', born: 0 });
  }
  // Radio lines for the shot.
  for (const line of state.radioLines) {
    race.radio.log.push({ who: line.who, text: line.text, t: game.time });
  }
  game.race = race;
  game.gpIndex = preset.gp;
  // Standings shot: fabricate a 4-GP championship table.
  if (presetName === 'standings') {
    fabricateStandingsForShot();
  }
  return race;
}

function fabricateStandingsForShot() {
  const career = game.career;
  const points = { raka: 86, arya: 79, sinta: 71, dewi: 58, bimo: 44, nara: 33, gilang: 26, tara: 18 };
  const wins = { raka: 2, arya: 1, sinta: 1, dewi: 0, bimo: 0, nara: 0, gilang: 0, tara: 0 };
  const podiums = { raka: 4, arya: 3, sinta: 3, dewi: 2, bimo: 1, nara: 0, gilang: 0, tara: 0 };
  // Finishes per GP (SUDIRMAN, THAMRIN, KUNINGAN, GATOT) — drives the
  // FORM column and the head-to-head duel line.
  const finishes = {
    raka: [1, 2, 1, 2], arya: [2, 1, 3, 2], sinta: [3, 3, 2, 4], dewi: [4, 5, 4, 3],
    bimo: [5, 4, 6, 5], nara: [6, 7, 5, 6], gilang: [7, 6, 7, 8], tara: [8, 8, 8, 7],
  };
  for (const row of career.standings) {
    row.points = points[row.id] || 0;
    row.wins = wins[row.id] || 0;
    row.podiums = podiums[row.id] || 0;
    row.finishes = finishes[row.id] || [];
  }
  career.gpsDone = 4;
  career.credits = 3850;
  career.upgrades = { engine: 2, 'wet-tyres': 2, aero: 1, 'nitro-tank': 1, 'carbon-brakes': 1 };
  computeStats(career);
  career.featsUnlocked = {
    'first-win': true, 'near-miss-3': true, 'drift-king': true, 'clean-race': true,
    'fastest-lap': true, 'duel-won': true, 'shortcut-ace': true, 'clean-corners': true,
  };
  career.results = [
    'SUDIRMAN GP — P2 · +1,100 CR · best 1:38.4',
    'THAMRIN GP — P1 · +1,450 CR · best 1:31.2',
    'KUNINGAN GP — P3 · +950 CR · best 1:47.9',
    'GATOT SUBROTO GP — P2 · +1,200 CR · best 1:52.6',
  ];
}

function renderShot() {
  const presetName = game.shot.shot;
  const preset = game.shot.preset;
  // Build the deterministic scene once; re-render the same frame after.
  if (!game.shotRace) game.shotRace = buildShotView(presetName, preset, game.shot.seed);
  const race = game.shotRace;
  if (presetName === 'standings') {
    renderStandingsScreen();
    markShotReady();
    return;
  }
  // Reuse the race renderer, but with the frozen shot state.
  const gp = race.gp;
  const player = race.player;
  const track = race.track;
  const weather = race.weather;
  const time = 12.5; // fixed time so clouds/lightning are deterministic
  const cameraZ = player.z - PLAYER_Z;
  const camera = { x: player.x * 2100, z: cameraZ };
  const horizonY = VIEW_H / 2;
  renderSky(ctx, weather, time, horizonY);
  renderSkyline(ctx, gp, horizonY, player.x, time, weather.flash);
  const cars = race.rivals.map((r) => ({
    segmentIndex: Math.floor(r.z / SEGMENT_LENGTH) % track.segments.length,
    x: r.x, color: r.driver.color, name: r.driver.name,
    braking: r.brakeLights, isPlayer: false,
    livery: liveryFor(r.driver.id),
    speedFrac: r.speedFrac, aquaplaning: false, nitro: false,
  }));
  renderRoad(ctx, track, player, camera, {
    wet: weather.level / 3,
    fogDensity: 0.7 + weather.level * 0.35,
    time, cars,
  });
  const carW = 330;
  const carX = VIEW_W / 2;
  const carY = VIEW_H - 118;
  renderHeadlights(ctx, carX, carY, carW, weather.level / 3, time);
  drawPlayerCar(ctx, carX, carY, carW, '#ff2d2d', {
    braking: false,
    nitro: race.nitro.burning,
    slide: player.slide,
    spray: (weather.level / 3) * player.speedFrac + (presetName === 'storm' ? 0.8 : 0),
    time,
    livery: liveryFor('arya'),
  });
  // Spray for the shot: a fixed, seeded burst so the frame is deterministic.
  if (!race.particles) race.particles = new ParticleSystem();
  emitCarSpray(race.particles, [
    { screenX: carX, screenY: carY, screenW: carW, screenH: carW * 0.52, speedFrac: player.speedFrac, aquaplaning: presetName === 'storm', nitro: race.nitro.burning },
    ...cars.filter((c) => c.screenX != null),
  ], weather.level / 3, 0.016);
  race.particles.update(0.016);
  race.particles.draw(ctx);
  const drops = rainDrops(weather, 900, VIEW_W, VIEW_H, time);
  renderRain(ctx, drops, time);

  // HUD for the shot, from the fabricated race.
  const hud = buildHudState();
  // The preset's score/credits override the computed ones.
  hud.score = preset.score;
  hud.credits = preset.credits;
  hud.position = preset.position;
  hud.lap = preset.lap;
  hud.totalLaps = preset.totalLaps;
  hud.rainLevel = preset.rain;
  hud.stormText = stormCountdown(race.weather);
  hud.stormIn = preset.stormIn;
  hud.nitro = race.nitro.amount;
  hud.tyre = preset.tyre;
  drawTopBar(ctx, hud);
  drawLeftPanel(ctx, hud);
  drawRightPanel(ctx, hud);
  drawBottomBar(ctx, hud);
  drawToasts(ctx, race.toasts, 0.1);
  if (presetName === 'pit') {
    drawYourCall(ctx, { tyre: preset.tyre, yourCallHover: 1 });
  }
  markShotReady();
}

// ---------------------------------------------------------------------------
// Frame loop
// ---------------------------------------------------------------------------

let lastNow = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dtRaw = (now - lastNow) / 1000;
  lastNow = now;
  const dt = Math.min(0.05, Math.max(0.0001, dtRaw || 0.016));
  game.time += dt;

  if (game.shot) {
    renderShot();
    pressed.clear();
    return;
  }

  switch (game.mode) {
    case 'title':
      drawTitle(ctx, { records: recordsView(game.records || loadRecords()) }, game.time);
      if (wasPressed(KEYS.confirm)) startGame();
      break;
    case 'setup': {
      const setup = game.setup;
      const gp = setup.gp;
      const rec = game.records ? recordFor(game.records, gp.id) : null;
      const brief = setupBriefing(setup, rec);
      drawSetup(ctx, {
        briefing: brief,
        // Short name only — the full description is the advice line below;
        // the long line overflows the row and collides with the label.
        setupLine: currentSetup(setup).name,
        difficultyLine: difficultyLine(setup),
        advice: setupAdvice(setup),
        cursor: setup.cursor,
        quote: DRIVER_QUOTES[game.setup.gpIndex % 2 === 0 ? 'raka' : 'sinta'],
      }, game.time);
      if (wasPressed(KEYS.up)) setupMove(setup, 'up');
      else if (wasPressed(KEYS.down)) setupMove(setup, 'down');
      else if (wasPressed(KEYS.left)) setupMove(setup, 'left');
      else if (wasPressed(KEYS.right)) setupMove(setup, 'right');
      else if (wasPressed(KEYS.confirm)) {
        if (setup.cursor === 2) confirmSetup();
        else setup.cursor = 2;
      }
      break;
    }
    case 'countdown': {
      const race = game.race;
      race.countdown -= dt;
      const step = Math.ceil(race.countdown);
      if (step !== race.countStep && step > 0) {
        race.countStep = step;
        game.audio.countBeep(false);
      }
      if (race.countdown <= 0) {
        game.audio.countBeep(true);
        game.mode = 'racing';
        race.lapStartTime = 0;
      }
      renderRace(dt);
      drawCountdown(ctx, Math.max(0, step));
      break;
    }
    case 'racing':
      updateRace(dt);
      if (game.mode === 'racing') renderRace(dt);
      break;
    case 'yourcall': {
      renderRace(0);
      const race = game.race;
      if (wasPressed(KEYS.decide1)) resolveYourCall(true);
      else if (wasPressed(KEYS.decide2)) resolveYourCall(false);
      else {
        drawYourCall(ctx, { tyre: race.player.tyre, yourCallHover: race.yourCallHover });
      }
      break;
    }
    case 'raceend': {
      const race = game.race;
      const s = race.summary;
      const order = s.order.map((id, i) => {
        const d = DRIVERS.find((x) => x.id === id);
        // Real gaps from the finish computation (leader's absolute time,
        // the rest as +gap). The first build faked them: +0.4+i*0.7s, the
        // same ladder in every race.
        const leaderT = s.finishTimes ? s.finishTimes[s.order[0]] : s.playerTime;
        const t = s.finishTimes ? s.finishTimes[id] : s.playerTime;
        return {
          pos: i + 1, name: d.name, you: id === PLAYER_ID,
          time: i === 0 ? fmtTime(t) : '+' + Math.max(0, t - leaderT).toFixed(1) + 's',
          points: CHAMP_POINTS[i],
        };
      });
      drawRaceEnd(ctx, {
        title: s.playerPos === 1 ? 'YOU WIN — ' + race.gp.name : 'P' + s.playerPos + ' — ' + race.gp.name,
        subtitle: s.playerPos === 1 ? 'In the rain, in the dark, in Jakarta.' : 'Points banked. The title is still alive.',
        win: s.playerPos === 1,
        results: order,
        creditsEarned: fmtCredits(s.creditsEarned),
        bestLap: s.bestLap,
        driftPoints: s.driftPoints,
        nearMisses: s.nearMisses,
        cleanCorners: s.cleanCorners,
        featsNew: (s.featsNew || []).map((f) => f.name),
        pressQuote: s.pressQuote || null,
        sectorTable: s.sectorTable || [],
        next: game.career.gpsDone >= 5 ? 'SEE THE CHAMPION' : 'CHAMPIONSHIP STANDINGS + GARAGE',
      });
      if (race.photoFinish != null) drawPhotoFinish(ctx, race.photoFinish, game.time);
      if (wasPressed(KEYS.confirm)) nextStep();
      break;
    }
    case 'standings':
      renderStandingsScreen();
      // Garage buying: keys 1-9,0,-,= map to the 12 upgrades.
      if (pressed.size) {
        const idx = garageKeyIndex();
        if (idx >= 0) {
          const up = UPGRADES_LIST[idx];
          if (up) {
            const res = buyUpgrade(game.career, up.id);
            if (res.ok) game.audio.cleanCorner();
            else game.audio.lateBrake();
          }
        }
      }
      if (wasPressed(KEYS.confirm)) startNextGp();
      break;
    case 'champion':
      renderChampionScreen();
      if (wasPressed(KEYS.restart)) {
        game.career = createCareer();
        computeStats(game.career);
        game.gpIndex = 0;
        game.race = newRace(0);
        game.mode = 'countdown';
      }
      break;
    default:
      break;
  }

  // Camera toggle.
  if (wasPressed(KEYS.camera)) game.cameraMode = 1 - game.cameraMode;
  pressed.clear();
}

const UPGRADES_LIST = [
  { id: 'engine' }, { id: 'wet-tyres' }, { id: 'aero' }, { id: 'nitro-tank' },
  { id: 'carbon-brakes' }, { id: 'suspension' }, { id: 'ecu' }, { id: 'rain-lights' },
  { id: 'chassis' }, { id: 'drift-kit' }, { id: 'cooling' }, { id: 'pit-crew' },
];

function garageKeyIndex() {
  const map = {
    Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4,
    Digit6: 5, Digit7: 6, Digit8: 7, Digit9: 8, Digit0: 9,
    Minus: 10, Equal: 11,
  };
  for (const code of pressed) {
    if (code in map) return map[code];
  }
  return -1;
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------

function boot() {
  // Fonts: use the bundled DejaVu files (loaded via @font-face in index.html).
  if (document.fonts && document.fonts.load) {
    document.fonts.load('700 20px MonsoonSans').catch(() => {});
    document.fonts.load('400 12px MonsoonSans').catch(() => {});
  }
  game.career = loadCareer() || createCareer();
  computeStats(game.career);
  game.records = loadRecords();
  game.shot = parseShotQuery();
  if (game.shot) {
    game.mode = 'shot';
  }
  // Testing hook (read-only): automated playtests read the mode, lap and
  // position through here. It cannot change game state. car()/road() expose
  // driving telemetry so an autopilot probe can steer, brake and boost
  // like a decent human driver (balance check, not a cheat).
  window.__monsoon = {
    mode: () => game.mode,
    gp: () => game.gpIndex,
    lap: () => (game.race && game.race.player ? game.race.player.lap : 0),
    laps: () => (game.race ? game.race.gp.laps : 0),
    pos: () => (game.race && game.race.posById ? (game.race.posById[PLAYER_ID] || 0) : 0),
    credits: () => game.career.credits,
    gpsDone: () => game.career.gpsDone,
    feats: () => Object.keys(game.career.featsUnlocked).length,
    car: () => {
      const r = game.race;
      const p = r && r.player;
      return p ? { x: p.x, speedFrac: p.speedFrac, speed: p.speed, nitro: r.nitro ? r.nitro.amount : 0 } : null;
    },
    road: () => {
      const r = game.race;
      if (!r) return null;
      const seg = segmentAt(r.track, r.player.z);
      const ahead = segmentAhead(r.track, r.player.z, 6);
      return { curve: seg.curve, curveAhead: ahead.curve };
    },
  };
  announceStatus('MONSOON GP loaded — press Enter to race.');
  requestAnimationFrame(frame);
}

boot();
