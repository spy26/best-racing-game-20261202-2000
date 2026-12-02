// ============================================================================
// MONSOON GP — setup.js
// The pre-race setup screen: pick a car setup (wet / balanced / dry) and a
// difficulty, read BIMA's briefing for the GP, and see the track record
// you are chasing. The setup is a real stat shift (config.js CAR_SETUPS)
// applied to the race stats — a wet setup on a dry GP is a mistake you
// will feel in the first corner, and the game tells you so.
// ============================================================================

import { CAR_SETUPS, DIFFICULTY, GRANDS_PRIX, applySetup } from './config.js';
import { GP_BRIEFINGS } from './data.js';

/** Fresh setup state for one GP. */
export function createSetup(gpIndex) {
  const gp = GRANDS_PRIX[gpIndex];
  return {
    gpIndex,
    gp,
    setupId: gp.rain >= 2 ? 'wet' : 'balanced', // sensible default per GP
    difficulty: 'normal',
    cursor: 0, // 0 = setup row, 1 = difficulty row, 2 = race button
    confirmed: false,
  };
}

/** Move the setup cursor (up/down between rows, left/right within a row). */
export function setupMove(setup, dir) {
  if (dir === 'up') setup.cursor = Math.max(0, setup.cursor - 1);
  if (dir === 'down') setup.cursor = Math.min(2, setup.cursor + 1);
  if (dir === 'left' || dir === 'right') {
    const delta = dir === 'left' ? -1 : 1;
    if (setup.cursor === 0) {
      const idx = CAR_SETUPS.findIndex((s) => s.id === setup.setupId);
      const next = (idx + delta + CAR_SETUPS.length) % CAR_SETUPS.length;
      setup.setupId = CAR_SETUPS[next].id;
    } else if (setup.cursor === 1) {
      const keys = Object.keys(DIFFICULTY);
      const idx = keys.indexOf(setup.difficulty);
      const next = (idx + delta + keys.length) % keys.length;
      setup.difficulty = keys[next];
    }
  }
}

/** The currently selected setup definition. */
export function currentSetup(setup) {
  return CAR_SETUPS.find((s) => s.id === setup.setupId) || CAR_SETUPS[1];
}

/** The currently selected difficulty definition. */
export function currentDifficulty(setup) {
  return DIFFICULTY[setup.difficulty] || DIFFICULTY.normal;
}

/** Apply the setup to race stats (after garage upgrades). */
export function setupStats(baseStats, setup) {
  return applySetup(baseStats, setup.setupId);
}

/** Is this setup a good idea for this GP? (for the warning line.) */
export function setupAdvice(setup) {
  const gp = setup.gp;
  const id = setup.setupId;
  if (gp.rain >= 2 && id === 'dry') {
    return { level: 'bad', text: 'WARNING: dry setup in level ' + (gp.rain + 1) + ' rain — grip will be scarce.' };
  }
  if (gp.rain <= 1 && id === 'wet') {
    return { level: 'warn', text: 'Wet setup on a mostly dry GP — you will give away top speed.' };
  }
  if (gp.rain >= 2 && id === 'wet') {
    return { level: 'good', text: 'Wet setup, heavy rain — the right call. The car will find grip.' };
  }
  return { level: 'good', text: 'Balanced setup — safe everywhere, spectacular nowhere.' };
}

/** Briefing view model for the setup screen. */
export function setupBriefing(setup, record) {
  const gp = setup.gp;
  const brief = GP_BRIEFINGS[gp.id];
  return {
    gpName: gp.name,
    street: gp.street,
    area: gp.area,
    laps: gp.laps,
    rain: gp.rain,
    rainName: ['DRIZZLE', 'RAIN', 'DOWNPOUR', 'MONSOON'][gp.rain],
    objective: gp.objective,
    objectiveDetail: gp.objectiveDetail,
    briefing: brief ? brief.briefing : gp.briefing,
    notes: brief ? brief.notes : [],
    weatherNote: brief ? brief.weatherNote : '',
    record: record ? record.holder + ' ' + record.text + ' (' + record.date + ')' : 'No record yet',
    lengthKm: gp.lengthKm,
  };
}

/** Difficulty as a compact line for the setup screen. */
export function difficultyLine(setup) {
  const d = currentDifficulty(setup);
  return d.name + ' — ' + d.desc;
}

/** Setup as a compact line for the setup screen. */
export function setupLine(setup) {
  const s = currentSetup(setup);
  return s.name + ' — ' + s.desc;
}

/** All setups, for a selection list. */
export function allSetups() {
  return CAR_SETUPS.map((s) => ({
    id: s.id,
    name: s.name,
    desc: s.desc,
    mods: Object.entries(s.mods).map(([k, v]) => k + ' ' + (v >= 1 ? '+' : '') + Math.round((v - 1) * 100) + '%').join(' · '),
  }));
}
