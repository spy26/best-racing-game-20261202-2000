// ============================================================================
// MONSOON GP — config.js
// Every tunable number, every named thing in the game, in one place.
// 5 Grand Prix, 8 drivers, 24 Jakarta landmarks, 4 rain levels,
// 12 garage upgrades, 20 feats. Nothing here is copied from any prototype:
// it is authored fresh from DESIGN.md.
// ============================================================================

export const GAME_TITLE =
  'MONSOON GP: 5 Grand Prix, 8 drivers, 24 Jakarta landmarks, 4 rain levels, ' +
  '12 upgrades, 20 feats — night street racing through Sudirman before the storm hits';

export const VIEW_W = 1280;
export const VIEW_H = 800;

// ---------------------------------------------------------------------------
// Canvas / projection constants (pseudo-3D road, OutRun style)
// ---------------------------------------------------------------------------
export const CAMERA_HEIGHT = 1080;      // camera height above the road, px
export const CAMERA_DEPTH = 0.84;       // 1 / tan(field of view / 2)
export const DRAW_DISTANCE = 240;       // segments drawn ahead of the camera
export const SEGMENT_LENGTH = 200;      // world units per road segment
export const ROAD_WIDTH = 2100;         // half-width of the road, world units
export const RUMBLE_LENGTH = 3;         // segments per rumble strip band
export const LANES = 3;                 // drivable lanes across the road
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH; // player sprite depth
export const ROAD_CURVE_MAX = 5.2;      // hardest curve value a segment takes
export const FOG_DENSITY = 5;           // fog falloff divisor
export const MAX_SPEED = 490;          // world units / second at full throttle
// Scale note: Sudirman is 29,600 units = 5.4 km, so 1 unit ≈ 0.182 m and
// 490 units/s ≈ 322 km/h — the displayed speed matches the world. (The
// first build used 11,800 here, which made a full lap take 2.5 seconds
// and the lap-2 pit call fire 1 second after lights-out.)
export const OFF_ROAD_LIMIT = 1.35;     // |x| beyond this is off the road
export const OFF_ROAD_DECEL = 0.62;     // speed multiplier while off road
export const CENTRIFUGAL = 0.31;        // sideways pull in curves

// ---------------------------------------------------------------------------
// Rain levels — 4 of them, each one changes grip, visibility and spray.
// ---------------------------------------------------------------------------
export const RAIN_LEVELS = [
  {
    level: 0, name: 'DRIZZLE', label: 'GERIMIS',
    drops: 90, splash: 0.25, grip: 1.00, fog: 0.55, spray: 0.30,
    skyTop: '#1b2340', skyMid: '#3a2f4d', skyBot: '#7a4a3a',
    desc: 'Light drizzle. Full grip, dry racing line still visible.',
  },
  {
    level: 1, name: 'RAIN', label: 'HUJAN',
    drops: 260, splash: 0.55, grip: 0.93, fog: 0.72, spray: 0.55,
    skyTop: '#141a30', skyMid: '#2c2742', skyBot: '#5d3a34',
    desc: 'Steady rain. Standing water forms in the braking zones.',
  },
  {
    level: 2, name: 'DOWNPOUR', label: 'HUJAN DERAS',
    drops: 520, splash: 0.9, grip: 0.84, fog: 0.88, spray: 0.85,
    skyTop: '#0d1226', skyMid: '#211d38', skyBot: '#472e2c',
    desc: 'Heavy rain. Puddles aquaplane the car; brake early or slide.',
  },
  {
    level: 3, name: 'MONSOON', label: 'BADAI MONSUN',
    drops: 900, splash: 1.4, grip: 0.72, fog: 1.0, spray: 1.25,
    skyTop: '#070a18', skyMid: '#171226', skyBot: '#331f22',
    desc: 'Level 4 storm. Lightning, deep standing water, grip is a rumour.',
  },
];

// ---------------------------------------------------------------------------
// The 8 drivers. The player is always ARYA ("YOU"). Every rival has a
// personality that the AI actually uses: aggression, braking, wet skill,
// rubber-band strength and a favourite line through corners.
// ---------------------------------------------------------------------------
export const DRIVERS = [
  {
    id: 'arya', name: 'ARYA', full: 'Arya "Monsoon" Pratama', you: true,
    color: '#ff2d2d', car: 'MERAH', number: 7,
    skill: 0.86, aggression: 0.55, braking: 0.90, wet: 0.82, rubber: 0.0,
    bio: 'You. Sudirman street-racer, three monsoons deep, allergic to lifting.',
  },
  {
    id: 'raka', name: 'RAKA', full: 'Raka Wijaya', you: false,
    color: '#ffb400', car: 'KUNING', number: 11,
    skill: 0.94, aggression: 0.82, braking: 0.88, wet: 0.78, rubber: 0.10,
    bio: 'Defending champion. Brakes late, never lifts, never apologises.',
  },
  {
    id: 'sinta', name: 'SINTA', full: 'Sinta Maharani', you: false,
    color: '#22d3ee', car: 'CYAN', number: 23,
    skill: 0.90, aggression: 0.60, braking: 0.95, wet: 0.92, rubber: 0.08,
    bio: 'Rain specialist. Quickest when the road disappears under water.',
  },
  {
    id: 'dewi', name: 'DEWI', full: 'Dewi Lestari', you: false,
    color: '#c084fc', car: 'UNGU', number: 5,
    skill: 0.87, aggression: 0.48, braking: 0.93, wet: 0.85, rubber: 0.07,
    bio: 'Metronome. Same lap, every lap, rain or shine. Hard to rattle.',
  },
  {
    id: 'bimo', name: 'BIMO', full: 'Bimo Aditiya', you: false,
    color: '#4ade80', car: 'HIJAU', number: 31,
    skill: 0.84, aggression: 0.74, braking: 0.80, wet: 0.70, rubber: 0.09,
    bio: 'Dive-bomber. Will send it up the inside of a puddle if you let him.',
  },
  {
    id: 'nara', name: 'NARA', full: 'Nara Kusuma', you: false,
    color: '#f472b6', car: 'MERAH MUDA', number: 17,
    skill: 0.82, aggression: 0.66, braking: 0.84, wet: 0.76, rubber: 0.08,
    bio: 'Street-circuit debutante with nothing to lose and a heavy right foot.',
  },
  {
    id: 'gilang', name: 'GILANG', full: 'Gilang Ramadhan', you: false,
    color: '#f97316', car: 'ORANYE', number: 44,
    skill: 0.80, aggression: 0.58, braking: 0.82, wet: 0.72, rubber: 0.07,
    bio: 'Veteran of the old Senayan illegal nights. Smooth, then suddenly not.',
  },
  {
    id: 'tara', name: 'TARA', full: 'Tara Anggraini', you: false,
    color: '#94a3b8', car: 'PERAK', number: 2,
    skill: 0.78, aggression: 0.44, braking: 0.89, wet: 0.88, rubber: 0.06,
    bio: 'Cautious in the dry, fearless in the wet. A storm is her invitation.',
  },
];

export const PLAYER_ID = 'arya';

// Championship points, 25-18-15-12-10-8-6-4 for P1..P8.
export const CHAMP_POINTS = [25, 18, 15, 12, 10, 8, 6, 4];
export const FINISH_CREDITS = [1200, 900, 700, 550, 450, 350, 250, 150];

// ---------------------------------------------------------------------------
// The 5 Grand Prix. Each one is a real Jakarta street circuit with its own
// objective, weather, lap count and storm countdown. Objectives differ per
// GP on purpose (borrowed from the V-B lesson: same race five times is dead).
// ---------------------------------------------------------------------------
export const GRANDS_PRIX = [
  {
    id: 'sudirman', index: 0, name: 'SUDIRMAN GP', short: 'SUDIRMAN',
    street: 'Jl. Jenderal Sudirman', area: 'Bundaran HI — Semanggi',
    laps: 3, rain: 0, stormIn: 150, lengthKm: 5.4,
    objective: 'FINISH THE RACE', objectiveDetail: 'Finish top 3 to bank full credits. Learn the braking points.',
    briefing: 'Your home turf. Dry-ish drizzle, wide boulevard, two hairpins. RAKA starts on pole — take him before Semanggi.',
    skyline: 'hi', // skyline silhouette set
    curveSeed: 11, hillSeed: 4,
  },
  {
    id: 'thamrin', index: 1, name: 'THAMRIN GP', short: 'THAMRIN',
    street: 'Jl. M.H. Thamrin', area: 'Monas — Patung Selamat Datang',
    laps: 3, rain: 1, stormIn: 132, lengthKm: 4.8,
    objective: 'DUEL 1v1 vs RAKA', objectiveDetail: 'Beat RAKA head to head. The rest of the field does not matter tonight.',
    briefing: 'A duel. RAKA shadowed you all week — settle it around Monas. Rain level 1, grip still honest.',
    skyline: 'monas',
    curveSeed: 23, hillSeed: 7,
  },
  {
    id: 'kuningan', index: 2, name: 'KUNINGAN GP', short: 'KUNINGAN',
    street: 'Jl. H.R. Rasuna Said', area: 'Kuningan — Terowongan',
    laps: 3, rain: 2, stormIn: 118, lengthKm: 6.1,
    objective: 'NIGHT FOG RUN', objectiveDetail: 'Fog + heavy rain. Visibility is short — trust the racing line, not your eyes.',
    briefing: 'Office towers, a tunnel, and fog thick enough to hide the braking boards. SINTA loves this. Don\'t let her.',
    skyline: 'towers',
    curveSeed: 37, hillSeed: 12,
  },
  {
    id: 'gatot', index: 3, name: 'GATOT SUBROTO GP', short: 'GATOT SUBROTO',
    street: 'Jl. Gatot Subroto', area: 'GBK — Jembatan Layang',
    laps: 4, rain: 2, stormIn: 96, lengthKm: 6.8,
    objective: 'HEAVY RAIN MASTER', objectiveDetail: 'Level 2 rain for 4 laps. Tyre wear is real — your pit call decides it.',
    briefing: 'Four laps past Gelora Bung Karno in a downpour. The flyover is a river at speed. Pit on lap 2 or hold on.',
    skyline: 'gbk',
    curveSeed: 51, hillSeed: 19,
  },
  {
    id: 'finale', index: 4, name: 'MONSOON FINALE', short: 'FINALE',
    street: 'Kota Tua — Sunda Kelapa', area: 'Old Town — Harbour',
    laps: 5, rain: 3, stormIn: 74, lengthKm: 8.2,
    objective: 'ENDURANCE: 5 LAPS', objectiveDetail: 'Five laps in a level 4 storm. Survive the aquaplaning, win the title.',
    briefing: 'The storm makes landfall over the old harbour. Level 4 rain, lightning, five laps. Whoever finishes first takes the crown.',
    skyline: 'harbour',
    curveSeed: 77, hillSeed: 29,
  },
];

// ---------------------------------------------------------------------------
// 24 Jakarta landmarks. Each one is drawn on the trackside as a named
// silhouette (not a generic block) and its name flashes when you pass it.
// spread: fraction of the lap (0..1) where the landmark sits.
// side: -1 left, +1 right. kind picks the silhouette drawer.
// ---------------------------------------------------------------------------
export const LANDMARKS = [
  // Sudirman GP (0-4)
  { id: 'bundaran-hi', name: 'BUNDARAN HI', gp: 0, at: 0.06, side: 1, kind: 'fountain', desc: 'Selamat Datang statue, lit gold in the rain.' },
  { id: 'semanggi', name: 'JEMBATAN SEMANGGI', gp: 0, at: 0.38, side: -1, kind: 'cloverleaf', desc: 'The cloverleaf interchange, slick as glass.' },
  { id: 'wisma-46', name: 'WISMA 46', gp: 0, at: 0.55, side: 1, kind: 'tower46', desc: 'Jakarta\'s tallest pencil, windows blazing.' },
  { id: 'fx-sudirman', name: 'fX SUDIRMAN', gp: 0, at: 0.72, side: -1, kind: 'mall', desc: 'Neon mall frontage, crowds under the canopy.' },
  { id: 'scbd', name: 'SCBD', gp: 0, at: 0.88, side: 1, kind: 'district', desc: 'The Sudirman business district, towers shoulder to shoulder.' },
  // Thamrin GP (5-9)
  { id: 'monas', name: 'MONAS', gp: 1, at: 0.12, side: -1, kind: 'monas', desc: 'The National Monument, flame lit against the storm.' },
  { id: 'patung-selamat-datang', name: 'PATUNG SELAMAT DATANG', gp: 1, at: 0.30, side: 1, kind: 'statue', desc: 'The Welcome statue waves you through the fountain spray.' },
  { id: 'hotel-indonesia', name: 'HOTEL INDONESIA', gp: 1, at: 0.47, side: -1, kind: 'hotel', desc: 'The grand old hotel, porte-cochère glowing amber.' },
  { id: 'sarinah', name: 'SARINAH', gp: 1, at: 0.64, side: 1, kind: 'mall', desc: 'Indonesia\'s first department store, still standing tall.' },
  { id: 'plaza-indonesia', name: 'PLAZA INDONESIA', gp: 1, at: 0.83, side: -1, kind: 'mall', desc: 'Luxury glass frontage reflecting the headlights.' },
  // Kuningan GP (10-14)
  { id: 'rasuna-tower', name: 'MENARA RASUNA', gp: 2, at: 0.08, side: 1, kind: 'tower', desc: 'Twin office slabs, lit floor by floor.' },
  { id: 'terowongan-kuningan', name: 'TEROWONGAN KUNINGAN', gp: 2, at: 0.30, side: 0, kind: 'tunnel', desc: 'The underpass — dry for six seconds, then the rain again.' },
  { id: 'kedubes', name: 'KEDUTAAN BESAR', gp: 2, at: 0.52, side: -1, kind: 'embassy', desc: 'Embassy row, flags snapping in the wind.' },
  { id: 'kuningan-city', name: 'KUNINGAN CITY', gp: 2, at: 0.70, side: 1, kind: 'mall', desc: 'Mall atrium spilling warm light onto the wet street.' },
  { id: 'setiabudi', name: 'SETIABUDI ONE', gp: 2, at: 0.90, side: -1, kind: 'tower', desc: 'Setiabudi tower, antenna blinking red through the fog.' },
  // Gatot Subroto GP (15-19)
  { id: 'gbk', name: 'GELORA BUNG KARNO', gp: 3, at: 0.10, side: -1, kind: 'stadium', desc: 'The big stadium bowl, floodlights on, crowd roaring.' },
  { id: 'jembatan-layang', name: 'JEMBATAN LAYANG', gp: 3, at: 0.33, side: 0, kind: 'flyover', desc: 'The flyover — a river of standing water at 200 km/h.' },
  { id: 'dpr', name: 'GEDUNG DPR/MPR', gp: 3, at: 0.50, side: 1, kind: 'dome', desc: 'The parliament dome, green copper under the clouds.' },
  { id: 'slipi', name: 'SLIPI JAYA', gp: 3, at: 0.68, side: -1, kind: 'mall', desc: 'Slipi junction, scooters sheltering under the flyover.' },
  { id: 'senayan', name: 'SENAYAN CITY', gp: 3, at: 0.86, side: 1, kind: 'mall', desc: 'Senayan City towers, last braking zone before home.' },
  // Monsoon Finale (20-23)
  { id: 'kota-tua', name: 'KOTA TUA', gp: 4, at: 0.09, side: -1, kind: 'colonial', desc: 'Old Town facades, Dutch gables in the lightning.' },
  { id: 'museum-fatahillah', name: 'MUSEUM FATAHILLAH', gp: 4, at: 0.30, side: 1, kind: 'colonial', desc: 'Fatahillah Square, cobbles shining like a mirror.' },
  { id: 'pelabuhan-sunda-kelapa', name: 'PELABUHAN SUNDA KELAPA', gp: 4, at: 0.58, side: -1, kind: 'harbour', desc: 'Pinisi schooners at anchor, masts swaying in the gale.' },
  { id: 'tanjung-priok', name: 'TANJUNG PRIOK', gp: 4, at: 0.84, side: 1, kind: 'cranes', desc: 'Container cranes, red warning lights, the storm\'s front door.' },
];

export function landmarksForGp(gpIndex) {
  return LANDMARKS.filter((lm) => lm.gp === gpIndex);
}

// ---------------------------------------------------------------------------
// 12 garage upgrades. Bought between Grands Prix with credits. Every one
// changes a real stat (shown in the garage) and its price is visible.
// Levels: each upgrade can be bought up to 3 times (Lv 1-3).
// ---------------------------------------------------------------------------
export const UPGRADES = [
  {
    id: 'engine', name: 'MESIN TURBO V6', icon: 'ENG', maxLv: 3,
    prices: [400, 900, 1600],
    desc: 'Top speed +8% per level. The monsoon does not slow a bigger turbo.',
    effects: [{ stat: 'topSpeed', per: 0.08, fmt: '+8% TOP SPEED' }],
  },
  {
    id: 'wet-tyres', name: 'BAN BASAH RACING', icon: 'TYR', maxLv: 3,
    prices: [350, 800, 1400],
    desc: 'Wet grip +10% per level. Aquaplaning starts later, ends sooner.',
    effects: [{ stat: 'wetGrip', per: 0.10, fmt: '+10% WET GRIP' }],
  },
  {
    id: 'aero', name: 'AERO KIT GT', icon: 'AER', maxLv: 3,
    prices: [300, 700, 1300],
    desc: 'Downforce +7% per level. Corners stay flat in standing water.',
    effects: [{ stat: 'downforce', per: 0.07, fmt: '+7% DOWNFORCE' }],
  },
  {
    id: 'nitro-tank', name: 'TANGKI NITRO XL', icon: 'N2O', maxLv: 3,
    prices: [300, 650, 1200],
    desc: 'Nitro capacity +25 per level. More boost, longer burn.',
    effects: [{ stat: 'nitroMax', per: 25, fmt: '+25 NITRO CAP' }],
  },
  {
    id: 'carbon-brakes', name: 'REM KARBON', icon: 'BRK', maxLv: 3,
    prices: [350, 750, 1350],
    desc: 'Braking +12% per level. Late braking stops being a gamble.',
    effects: [{ stat: 'braking', per: 0.12, fmt: '+12% BRAKING' }],
  },
  {
    id: 'suspension', name: 'SUSPENSI ADAPTIF', icon: 'SUS', maxLv: 3,
    prices: [250, 600, 1100],
    desc: 'Stability +9% per level. Puddles stop throwing the car sideways.',
    effects: [{ stat: 'stability', per: 0.09, fmt: '+9% STABILITY' }],
  },
  {
    id: 'ecu', name: 'ECU BALAP', icon: 'ECU', maxLv: 3,
    prices: [250, 550, 1000],
    desc: 'Acceleration +8% per level. Out of the hairpin before they blink.',
    effects: [{ stat: 'acceleration', per: 0.08, fmt: '+8% ACCEL' }],
  },
  {
    id: 'rain-lights', name: 'LAMPU HUJAN LED', icon: 'LED', maxLv: 3,
    prices: [200, 450, 800],
    desc: 'Visibility +12% per level. See the braking boards through the fog.',
    effects: [{ stat: 'visibility', per: 0.12, fmt: '+12% VISIBILITY' }],
  },
  {
    id: 'chassis', name: 'Sasis RINGAN', icon: 'CHS', maxLv: 3,
    prices: [400, 850, 1500],
    desc: 'Weight −6% per level. Everything gets quicker: accel, brake, turn.',
    effects: [{ stat: 'weight', per: -0.06, fmt: '−6% WEIGHT' }],
  },
  {
    id: 'drift-kit', name: 'KIT DRIFT', icon: 'DRF', maxLv: 3,
    prices: [300, 650, 1200],
    desc: 'Drift points +20% per level. Slides pay for the next upgrade.',
    effects: [{ stat: 'driftBonus', per: 0.20, fmt: '+20% DRIFT PTS' }],
  },
  {
    id: 'cooling', name: 'PENDINGIN MESIN', icon: 'CLG', maxLv: 3,
    prices: [200, 450, 850],
    desc: 'Engine temp −15% per level. Full throttle for longer, no fade.',
    effects: [{ stat: 'cooling', per: 0.15, fmt: '−15% ENGINE HEAT' }],
  },
  {
    id: 'pit-crew', name: 'PIT CREW PRO', icon: 'PIT', maxLv: 3,
    prices: [250, 500, 900],
    desc: 'Pit stop −1.5s per level and −50 CR per level. The call gets cheaper.',
    effects: [{ stat: 'pitSpeed', per: 1.5, fmt: '−1.5s PIT TIME' }],
  },
];

// Base car stats, before upgrades. The garage shows these live.
export const BASE_STATS = {
  topSpeed: 1.0, wetGrip: 1.0, downforce: 1.0, nitroMax: 100,
  braking: 1.0, stability: 1.0, acceleration: 1.0, visibility: 1.0,
  weight: 1.0, driftBonus: 1.0, cooling: 1.0, pitSpeed: 0,
};

export const STAT_LABELS = {
  topSpeed: 'TOP SPEED', wetGrip: 'WET GRIP', downforce: 'DOWNFORCE',
  nitroMax: 'NITRO CAP', braking: 'BRAKING', stability: 'STABILITY',
  acceleration: 'ACCELERATION', visibility: 'VISIBILITY', weight: 'WEIGHT',
  driftBonus: 'DRIFT BONUS', cooling: 'COOLING', pitSpeed: 'PIT SPEED',
};

// ---------------------------------------------------------------------------
// 20 feats (achievements). Each has a real trigger checked during play.
// ---------------------------------------------------------------------------
export const FEATS = [
  { id: 'first-win', name: 'HUJAN PERTAMA', desc: 'Win any Grand Prix.', reward: 300 },
  { id: 'pole-to-flag', name: 'POLE TO FLAG', desc: 'Win from P1 without ever dropping below P2.', reward: 400 },
  { id: 'comeback', name: 'COMEBACK KID', desc: 'Win after being P8 at any point.', reward: 500 },
  { id: 'near-miss-3', name: 'JARUM BENANG', desc: '3 near-misses in one race.', reward: 250 },
  { id: 'near-miss-10', name: 'BAYANGAN', desc: '10 near-misses in one race.', reward: 600 },
  { id: 'drift-king', name: 'RAJA DRIFT', desc: 'Score 5,000 drift points in one race.', reward: 400 },
  { id: 'drift-master', name: 'DEWA DRIFT', desc: 'One drift longer than 4 seconds.', reward: 350 },
  { id: 'clean-race', name: 'BALAP BERSIH', desc: 'Finish a race with 0 off-road excursions.', reward: 350 },
  { id: 'clean-corners', name: 'TIKUNGAN SEMPURNA', desc: '10 clean corners in one race.', reward: 300 },
  { id: 'fastest-lap', name: 'LAP TERCEPAT', desc: 'Set the fastest lap of a race.', reward: 250 },
  { id: 'duel-won', name: 'DUEL MENANG', desc: 'Beat RAKA in the Thamrin duel.', reward: 500 },
  { id: 'storm-rider', name: 'PENUNGGANG BADAI', desc: 'Finish the Monsoon Finale.', reward: 800 },
  { id: 'storm-winner', name: 'RAJA MONSUN', desc: 'Win the Monsoon Finale in level 4 rain.', reward: 1000 },
  { id: 'shortcut-ace', name: 'JALAN TIKUS', desc: 'Take a shortcut and gain a position.', reward: 300 },
  { id: 'pit-gamble', name: 'JUDI PIT', desc: 'Pit on lap 2 and still finish top 3.', reward: 400 },
  { id: 'no-pit', name: 'TANPA PIT', desc: 'Win a 4+ lap race without pitting.', reward: 450 },
  { id: 'landmark-tour', name: 'TUR KELILING', desc: 'Pass all 24 Jakarta landmarks across the championship.', reward: 500 },
  { id: 'champion', name: 'JUARA MONSOON GP', desc: 'Win the championship.', reward: 1500 },
  { id: 'rich', name: 'SULTAN SUDIRMAN', desc: 'Hold 5,000 CR at once.', reward: 400 },
  { id: 'nitro-junkie', name: 'KETAGIHAN NITRO', desc: 'Use nitro 15 times in one race.', reward: 300 },
];

// ---------------------------------------------------------------------------
// Physics / gameplay tuning (all in one place so balancing is auditable)
// ---------------------------------------------------------------------------
export const TUNE = {
  accel: 0.42,            // base acceleration factor
  brake: 0.92,            // braking strength
  decel: 0.28,            // natural drag when coasting
  offRoadDecel: 0.55,     // extra drag off the road
  steerSpeed: 2.6,        // lateral speed at full steer
  nitroBoost: 1.55,       // speed multiplier while nitro burns
  nitroDrain: 34,         // nitro units per second while burning
  nitroNearMiss: 15,      // nitro gained per near-miss
  nitroCleanCorner: 10,   // nitro gained per clean corner
  driftMinSpeed: 0.45,    // fraction of max speed needed to drift
  driftPointsPerSec: 420, // base drift points per second of slide
  tyreWearPerLap: 0.34,   // tyre condition lost per lap (0..1 scale)
  wornGripPenalty: 0.25,  // grip lost at 0% tyres if no pit
  pitCostCr: 150,         // credits lost for a lap-2 pit stop
  pitTimeSec: 5,          // seconds lost for a lap-2 pit stop
  aquaplaneSpeed: 0.62,   // fraction of max speed where puddles bite
  aquaplaneSlide: 0.9,    // lateral slide impulse in deep puddles
  lateBrakeFactor: 0.58,  // speed multiplier after a late brake
  cleanCornerWindow: 0.35,// seconds before a corner to brake for "clean"
  rubberBand: 0.085,      // AI catch-up strength (max 8.5%)
  gapPerSecond: 0.011,    // seconds of gap per unit of distance lead
};

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  nitro: ['Space'],
  pit: ['KeyP'],
  mute: ['KeyM'],
  pause: ['Escape', 'KeyP'],
  decide1: ['Digit1', 'Numpad1'],
  decide2: ['Digit2', 'Numpad2'],
  camera: ['KeyC'],
  restart: ['KeyR'],
  confirm: ['Enter'],
};

// Hint rotation shown at the bottom of the screen during a race.
export const HINTS = [
  'BRAKE EARLY — clean corners pay +10 NITRO',
  'NEAR-MISS a rival: +15 NITRO. Thread the needle.',
  'HOLD DRIFT through a slide — drift points pay credits',
  'PUDDLES aquaplane above 62% speed — lift or slide',
  'SHORTCUT opens at 50% NITRO — deep water, big reward',
  'LAP 2: BIMA will call. PIT or PRESS ON — your call',
  'RAIN LEVEL rises every GP — wet tyres are not a luxury',
  'FOLLOW the racing line — the green chevrons never lie',
  'WORN TYRES cost 25% grip. Pit costs 150 CR + 5s',
  'DRIFT x3.4 multiplier — chain slides, bank the points',
];

// ---------------------------------------------------------------------------
// Car setups: three named presets the player picks before a GP. They are
// small stat shifts, not magic — a wet setup trades top speed for grip,
// a dry setup does the opposite. The garage upgrades stack on top.
// ---------------------------------------------------------------------------
export const CAR_SETUPS = [
  {
    id: 'wet', name: 'SETUP HUJAN', desc: 'Maximum wet grip, softer springs. For downpour and monsoon.',
    mods: { wetGrip: 1.12, topSpeed: 0.96, stability: 1.08, braking: 1.04 },
  },
  {
    id: 'balanced', name: 'SETUP SEIMBANG', desc: 'No trade-offs. The safe choice when the sky cannot decide.',
    mods: { wetGrip: 1.0, topSpeed: 1.0, stability: 1.0, braking: 1.0 },
  },
  {
    id: 'dry', name: 'SETUP KERING', desc: 'Top speed and sharp braking. A gamble if the storm arrives early.',
    mods: { wetGrip: 0.94, topSpeed: 1.06, stability: 0.97, braking: 1.08 },
  },
];

/** Apply a setup's mods to a stats object (returns a new object). */
export function applySetup(stats, setupId) {
  const setup = CAR_SETUPS.find((s) => s.id === setupId) || CAR_SETUPS[1];
  const out = { ...stats };
  for (const [key, mult] of Object.entries(setup.mods)) {
    out[key] = (out[key] || 1) * mult;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Difficulty: how forgiving the game is. The default is the intended
// experience; EASY softens the AI rubber-band and the late-brake penalty,
// HARD sharpens both. The setting lives in localStorage.
// ---------------------------------------------------------------------------
export const DIFFICULTY = {
  easy: { name: 'SANTAI', rubberBand: 0.05, lateBrake: 0.72, aiSkill: 0.96, desc: 'For learning the tracks.' },
  normal: { name: 'NORMAL', rubberBand: 0.085, lateBrake: 0.58, aiSkill: 1.0, desc: 'The intended race.' },
  hard: { name: 'PRO', rubberBand: 0.11, lateBrake: 0.48, aiSkill: 1.04, desc: 'The AI does not forgive.' },
};
