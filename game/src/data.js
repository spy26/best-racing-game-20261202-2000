// ============================================================================
// MONSOON GP — data.js
// Content data: the 5 track layouts (section by section), the radio script
// for RARA / BIMA / SARI, the in-game tutorial, and the staging presets.
// Track sections are authored by hand per GP — each GP drives differently:
// Sudirman is fast and wide, Thamrin is a duel, Kuningan is a fog tunnel,
// Gatot Subroto is a wet flyover, the Finale is a harbour endurance run.
// Section fields: len (segments), curve (-6..6), hill (-1..1), zone (label),
// puddle (0..1 standing-water density), shortcut (true on the risky cut).
// ============================================================================

export const TRACK_SECTIONS = {
  sudirman: [
    { len: 22, curve: 0, hill: 0, zone: 'START / FINISH STRAIGHT', puddle: 0.10 },
    { len: 14, curve: 1.5, hill: 0, zone: 'BUNDARAN HI SWEEP', puddle: 0.15 },
    { len: 10, curve: 0, hill: 0, zone: 'SUDIRMAN BOULEVARD', puddle: 0.10 },
    { len: 16, curve: -3.2, hill: 0.1, zone: 'SEMANGGI HAIRPIN', puddle: 0.35 },
    { len: 12, curve: 0, hill: -0.1, zone: 'SCBD STRAIGHT', puddle: 0.12 },
    { len: 14, curve: 2.4, hill: 0, zone: 'WISMA 46 BEND', puddle: 0.20 },
    { len: 10, curve: -1.2, hill: 0, zone: 'fX SUDIRMAN KINK', puddle: 0.18 },
    { len: 18, curve: 0, hill: 0, zone: 'SUDIRMAN BOULEVARD', puddle: 0.10, shortcut: true },
    { len: 12, curve: -2.6, hill: 0.1, zone: 'SEMANGGI RETURN', puddle: 0.30 },
    { len: 20, curve: 0, hill: 0, zone: 'HOME STRAIGHT', puddle: 0.08 },
  ],
  thamrin: [
    { len: 20, curve: 0, hill: 0, zone: 'START / FINISH STRAIGHT', puddle: 0.15 },
    { len: 12, curve: 2.0, hill: 0, zone: 'MONAS CURVE', puddle: 0.25 },
    { len: 14, curve: 0, hill: 0, zone: 'THAMRIN AVENUE', puddle: 0.15 },
    { len: 16, curve: -4.0, hill: 0, zone: 'SELAMAT DATANG HAIRPIN', puddle: 0.40 },
    { len: 10, curve: 1.0, hill: 0.1, zone: 'HOTEL INDONESIA BEND', puddle: 0.22 },
    { len: 14, curve: 0, hill: 0, zone: 'SARINAH STRAIGHT', puddle: 0.15, shortcut: true },
    { len: 12, curve: 3.0, hill: -0.1, zone: 'PLAZA INDONESIA SWEEP', puddle: 0.30 },
    { len: 18, curve: 0, hill: 0, zone: 'HOME STRAIGHT', puddle: 0.12 },
  ],
  kuningan: [
    { len: 18, curve: 0, hill: 0, zone: 'START / FINISH STRAIGHT', puddle: 0.30 },
    { len: 12, curve: -1.8, hill: 0, zone: 'RASUNA BEND', puddle: 0.35 },
    { len: 16, curve: 0, hill: -0.4, zone: 'TEROWONGAN KUNINGAN', puddle: 0.05 },
    { len: 10, curve: 2.2, hill: 0.4, zone: 'TUNNEL EXIT CLIMB', puddle: 0.45 },
    { len: 14, curve: -2.8, hill: 0, zone: 'EMBASSY ROW S-BEND', puddle: 0.40 },
    { len: 12, curve: 0, hill: 0, zone: 'KUNINGAN CITY STRAIGHT', puddle: 0.30, shortcut: true },
    { len: 16, curve: 3.4, hill: 0.1, zone: 'SETIABUDI HAIRPIN', puddle: 0.55 },
    { len: 16, curve: 0, hill: 0, zone: 'HOME STRAIGHT', puddle: 0.28 },
  ],
  gatot: [
    { len: 20, curve: 0, hill: 0, zone: 'START / FINISH STRAIGHT', puddle: 0.40 },
    { len: 14, curve: 1.6, hill: 0, zone: 'GBK SWEEP', puddle: 0.45 },
    { len: 18, curve: 0, hill: 0.6, zone: 'JEMBATAN LAYANG CLIMB', puddle: 0.70 },
    { len: 12, curve: -2.0, hill: -0.6, zone: 'FLYOVER DESCENT', puddle: 0.75 },
    { len: 14, curve: 3.2, hill: 0, zone: 'DPR HAIRPIN', puddle: 0.55 },
    { len: 12, curve: 0, hill: 0, zone: 'SLIPI STRAIGHT', puddle: 0.45, shortcut: true },
    { len: 16, curve: -3.6, hill: 0.1, zone: 'SENAYAN CITY HAIRPIN', puddle: 0.60 },
    { len: 20, curve: 0, hill: 0, zone: 'HOME STRAIGHT', puddle: 0.38 },
  ],
  finale: [
    { len: 22, curve: 0, hill: 0, zone: 'START / FINISH STRAIGHT', puddle: 0.55 },
    { len: 14, curve: 2.4, hill: 0, zone: 'KOTA TUA SQUARE', puddle: 0.60 },
    { len: 12, curve: -1.4, hill: 0, zone: 'FATAHILLAH COBBLES', puddle: 0.65 },
    { len: 18, curve: 0, hill: 0, zone: 'HARBOUR STRAIGHT', puddle: 0.70 },
    { len: 16, curve: -3.0, hill: 0, zone: 'SUNDA KELAPA HAIRPIN', puddle: 0.85 },
    { len: 14, curve: 1.8, hill: 0.2, zone: 'PINUSI DOCKS BEND', puddle: 0.80, shortcut: true },
    { len: 12, curve: 0, hill: 0, zone: 'TANJUNG PRIOK STRAIGHT', puddle: 0.75 },
    { len: 18, curve: 4.2, hill: 0, zone: 'CRANE YARD HAIRPIN', puddle: 0.90 },
    { len: 20, curve: 0, hill: 0, zone: 'HOME STRAIGHT', puddle: 0.55 },
  ],
};

// ---------------------------------------------------------------------------
// Radio script. Three voices:
//   RARA — race control (rules, warnings, storm countdown)
//   BIMA — pit wall (strategy, the YOUR CALL, tyre and fuel calls)
//   SARI — spotter (gaps, rivals, landmarks, encouragement)
// Lines are picked by situation; the radio engine adds timing + names.
// ---------------------------------------------------------------------------
export const RADIO = {
  raceStart: [
    { who: 'RARA', text: 'Lights out in Jakarta — five laps of monsoon ahead. Race clean, race hard.' },
    { who: 'BIMA', text: 'Launch clean, ARYA. First corner is where races are lost, not won.' },
    { who: 'SARI', text: 'RAKA is on your left, SINTA on your right. Both quick. Both beatable.' },
    { who: 'RARA', text: 'Storm front is moving in from the Java Sea. Rain level rises every GP.' },
  ],
  nearMiss: [
    { who: 'SARI', text: 'THAT was millimetres. Beautiful. +15 nitro, keep threading it.' },
    { who: 'BIMA', text: 'Near-miss banked. The nitro tank loves you tonight.' },
    { who: 'SARI', text: 'You brushed his mirror and he flinched. He knows you are there now.' },
    { who: 'RARA', text: 'Contact-free so far. Keep it that way — the stewards are watching.' },
  ],
  drift: [
    { who: 'BIMA', text: 'Drift is paying — hold the slide, chain it, bank the points.' },
    { who: 'SARI', text: 'Rear is stepping out and you are catching it. Lovely car control.' },
    { who: 'BIMA', text: 'Drift multiplier climbing. One more corner like that and it doubles.' },
  ],
  cleanCorner: [
    { who: 'BIMA', text: 'Clean corner, early brake, +10 nitro. That is the whole job tonight.' },
    { who: 'SARI', text: 'You braked before the boards and carried the speed out. Textbook.' },
  ],
  lateBrake: [
    { who: 'BIMA', text: 'Too late on the brakes — you lost the corner and the speed. Brake earlier.' },
    { who: 'SARI', text: 'You went in deep and paid for it. The next one: brake at the boards.' },
    { who: 'RARA', text: 'Off-track excursion noted. Stay on the black stuff, ARYA.' },
  ],
  aquaplane: [
    { who: 'BIMA', text: 'AQUAPLANING — lift, straighten the wheel, let the tyres find the road.' },
    { who: 'SARI', text: 'Standing water ahead, deep. Lift early or you will be a passenger.' },
    { who: 'RARA', text: 'Puddles are rivers now. The racing line is the only dry-ish place left.' },
  ],
  rainUp: [
    { who: 'RARA', text: 'Rain level rising. Grip is going down with it — adjust your braking.' },
    { who: 'BIMA', text: 'The sky just opened. Wet tyres would be nice right now, wouldn\'t they.' },
    { who: 'SARI', text: 'Spray is so thick I can barely see you. Trust the line, not your eyes.' },
  ],
  lightning: [
    { who: 'RARA', text: 'Lightning over the harbour. The storm is here — this is the Finale now.' },
    { who: 'SARI', text: 'That flash lit the whole skyline. Keep your eyes on the road, not the sky.' },
  ],
  lap: [
    { who: 'BIMA', text: 'Lap done. Tyres are wearing — watch the grip on corner exit.' },
    { who: 'SARI', text: 'New lap. The gap ahead is shrinking. Keep pushing.' },
    { who: 'BIMA', text: 'Fuel and tyres fine. The car is yours — go and take the position.' },
  ],
  finalLap: [
    { who: 'RARA', text: 'FINAL LAP. Everything you have left — spend it now.' },
    { who: 'BIMA', text: 'Last lap. Nitro, drift, everything. No saving it for the garage.' },
    { who: 'SARI', text: 'Final lap and the gap is nothing. One corner at a time, ARYA.' },
  ],
  overtake: [
    { who: 'SARI', text: 'POSITION GAINED. Clean move, no contact. That is how you do it.' },
    { who: 'BIMA', text: 'You are through. Next one is two seconds up the road — go get them.' },
    { who: 'SARI', text: 'He did not even see you coming. Keep the hammer down.' },
  ],
  overtaken: [
    { who: 'SARI', text: 'You lost a spot. Do not chase it back in one corner — set it up.' },
    { who: 'BIMA', text: 'Position lost. Breathe. The race is long and the rain is coming.' },
  ],
  pitCall: [
    { who: 'BIMA', text: 'YOUR CALL, ARYA. Pit now: fresh wets, 150 CR, 5 seconds. Or press on with 25% less grip to the flag.' },
    { who: 'RARA', text: 'Pit window is open. Decide before the next braking zone.' },
  ],
  pitTaken: [
    { who: 'BIMA', text: 'Box box box. Fresh wets going on — you will have the grip when it matters.' },
    { who: 'SARI', text: 'Pit crew were quick. Now use those tyres — the field is right there.' },
  ],
  pitSkipped: [
    { who: 'BIMA', text: 'Pressing on. Worn tyres to the flag — be gentle on corner exit.' },
    { who: 'SARI', text: 'No pit. Brave or stubborn — we will find out at the chequered flag.' },
  ],
  shortcut: [
    { who: 'SARI', text: 'SHORTCUT IS OPEN — nitro above 50%. Deep water, big reward. Your call.' },
    { who: 'BIMA', text: 'The cut is there if you want it. It is wet, it is risky, it is fast.' },
  ],
  shortcutTaken: [
    { who: 'SARI', text: 'You took the cut! Through the deep water and out the other side — gained!' },
    { who: 'BIMA', text: 'Shortcut paid off. That is the kind of gamble that wins championships.' },
  ],
  landmark: [
    { who: 'SARI', text: 'Passing {NAME} — the crowd is out in the rain for this one.' },
    { who: 'SARI', text: '{NAME} on your {SIDE}. Jakarta is watching tonight.' },
  ],
  duel: [
    { who: 'BIMA', text: 'It is you and RAKA now. Forget the rest of the field — beat HIM.' },
    { who: 'SARI', text: 'RAKA is {GAP} ahead. He brakes late and hates the wet. Use that.' },
    { who: 'RARA', text: 'Duel for the win. No team orders, no excuses — fastest driver wins.' },
  ],
  win: [
    { who: 'RARA', text: 'CHEQUERED FLAG — ARYA WINS the {GP}! In the rain, in the dark, in Jakarta!' },
    { who: 'BIMA', text: 'You did it. The whole pit wall is on its feet. Champions drive like that.' },
    { who: 'SARI', text: 'WINNER! The monsoon could not stop you. Nobody could.' },
  ],
  objective: [
    { who: 'BIMA', text: 'Objective complete at the {GP} — bonus banked. That is how championships are won.' },
    { who: 'SARI', text: 'You hit the objective AND the finish. The pit wall is taking notes.' },
    { who: 'RARA', text: 'Objective done at the {GP} — ARYA is playing the long game tonight.' },
  ],
  podium: [
    { who: 'BIMA', text: 'Podium. Not the win, but the points are banked and the title is alive.' },
    { who: 'SARI', text: 'P{P} — solid. The championship is a long game, and you are in it.' },
  ],
  lose: [
    { who: 'BIMA', text: 'Not our night. The points still count — we go again at the next GP.' },
    { who: 'SARI', text: 'Tough one. The rain does not care about reputations. Next race, we answer.' },
  ],
  feat: [
    { who: 'BIMA', text: 'FEAT UNLOCKED: {FEAT}. That one pays {CR} CR — spend it wisely.' },
    { who: 'SARI', text: 'Did you see that? FEAT: {FEAT}. The crowd saw it too.' },
  ],
  stormCountdown: [
    { who: 'RARA', text: 'STORM LANDFALL in {T}. When it hits, rain level jumps and grip drops.' },
    { who: 'BIMA', text: 'Storm in {T}. Plan your braking now — after landfall the track changes.' },
  ],
  lowTyre: [
    { who: 'BIMA', text: 'Tyres are going off — grip is fading. The pit call is coming, be ready.' },
    { who: 'SARI', text: 'Your rears are sliding on exit now. Tyre wear is talking to you.' },
  ],
  lowNitro: [
    { who: 'BIMA', text: 'Nitro is low. Near-misses and clean corners refill it — go and earn some.' },
  ],
  idle: [
    { who: 'SARI', text: 'Keep it tidy through here. The fast laps come from patience, not bravery.' },
    { who: 'BIMA', text: 'Engine temps fine, tyres holding. You are doing the hard part well.' },
    { who: 'RARA', text: 'Rain is steady, track is wet, racing is on. Enjoy it — carefully.' },
  ],
};

// ---------------------------------------------------------------------------
// In-game tutorial: shown before GP1 and as rotating hints. Steps advance
// when the player actually does the thing (not on a timer).
// ---------------------------------------------------------------------------
export const TUTORIAL_STEPS = [
  { id: 'steer', title: 'STEER', keys: '← → / A D', text: 'Steer with LEFT / RIGHT or A / D. The car follows the road — you place it on it.' },
  { id: 'throttle', title: 'THROTTLE', keys: '↑ / W', text: 'Hold UP / W to accelerate. Lift before corners — the car only brakes when you tell it to.' },
  { id: 'brake', title: 'BRAKE EARLY', keys: '↓ / S', text: 'Brake with DOWN / S BEFORE the corner. Brake early and clean: +10 NITRO. Brake late: speed ×0.58 and off you go.' },
  { id: 'nitro', title: 'NITRO', keys: 'SPACE', text: 'SPACE burns nitro for a big speed boost. Earn it: near-miss +15, clean corner +10. Watch the gauge.' },
  { id: 'drift', title: 'DRIFT', keys: 'STEER + LIFT', text: 'Steer hard while lifting off the throttle to slide. Controlled slides score drift points — and pay credits.' },
  { id: 'rain', title: 'RAIN + PUDDLES', keys: 'WATCH THE ROAD', text: 'Puddles are darker, shinier patches. Above 62% speed they aquaplane you. Lift, or slide through.' },
  { id: 'pit', title: 'YOUR CALL', keys: '1 / 2', text: 'On LAP 2 BIMA calls you in. Press 1 to PIT (fresh wets, −150 CR, −5s) or 2 to PRESS ON (grip −25% to the flag).' },
  { id: 'shortcut', title: 'SHORTCUT', keys: 'NITRO ≥ 50%', text: 'One risky shortcut per track. It only opens when your nitro is at 50% or more — through deep water, big time gain.' },
];

// ---------------------------------------------------------------------------
// Staging presets for the 4 screenshots. Each one is a fully deterministic
// scene (seeded) so the screenshots are reproducible: what you see is what
// the judge sees. window.__shotReady fires only after the scene renders.
// ---------------------------------------------------------------------------
export const SHOT_PRESETS = {
  staging: {
    label: 'SHOT 1 — COVER / MID-RACE',
    gp: 3, lap: 2, totalLaps: 4, position: 4, speed: 0.78,
    rain: 2, nitro: 0.62, tyre: 0.58, driftActive: true, nearMissToast: true,
    playerX: 0.05, distFrac: 0.88, rivalsAhead: 3, rivalsBehind: 2,
    stormIn: 96, score: 18450, credits: 2350,
    note: 'Mid-race, lap 2/4, P4, heavy rain, finish line visible ahead, HUD complete on all four edges.',
  },
  pit: {
    label: 'SHOT 2 — YOUR CALL (PIT DECISION)',
    gp: 3, lap: 2, totalLaps: 4, position: 3, speed: 0.0,
    rain: 2, nitro: 0.41, tyre: 0.31, driftActive: false, nearMissToast: false,
    playerX: 0, distFrac: 0.5, rivalsAhead: 2, rivalsBehind: 2,
    stormIn: 88, score: 17200, credits: 2100, yourCall: true,
    note: 'Numbered decision modal over a dimmed live race: PIT vs PRESS ON with costs.',
  },
  standings: {
    label: 'SHOT 3 — CHAMPIONSHIP STANDINGS + GARAGE',
    gp: 4, lap: 0, totalLaps: 0, position: 2, speed: 0,
    rain: 1, nitro: 0.5, tyre: 1.0, driftActive: false, nearMissToast: false,
    playerX: 0, distFrac: 0, rivalsAhead: 0, rivalsBehind: 0,
    stormIn: 0, score: 41200, credits: 3850,
    note: 'Full standings table after 4 GPs + garage with 12 upgrades, prices, effects and current car stats.',
  },
  storm: {
    label: 'SHOT 4 — MONSOON FINALE, LEVEL 4 STORM',
    gp: 4, lap: 4, totalLaps: 5, position: 2, speed: 0.71,
    rain: 3, nitro: 0.55, tyre: 0.42, driftActive: true, nearMissToast: false,
    playerX: -0.1, distFrac: 0.44, rivalsAhead: 1, rivalsBehind: 3,
    stormIn: 12, score: 52100, credits: 4100, lightning: true,
    note: 'Level 4 storm, lightning, aquaplaning spray, countdown 0:12, final lap of the Finale.',
  },
};

// ---------------------------------------------------------------------------
// Extra radio lines — second bank, so a long race never repeats itself.
// The radio engine picks from both banks (data.js RADIO + RADIO_EXTRA).
// ---------------------------------------------------------------------------
export const RADIO_EXTRA = {
  nearMiss: [
    { who: 'SARI', text: 'You went through a gap that did not exist a second ago.' },
    { who: 'BIMA', text: 'That is how you fill a nitro tank without spending a credit.' },
    { who: 'RARA', text: 'No contact, no investigation. Carry on.' },
  ],
  drift: [
    { who: 'SARI', text: 'The crowd is on its feet — they can see the slide from the stands.' },
    { who: 'BIMA', text: 'Keep the slide, keep the points. Straighten up only when it pays.' },
  ],
  cleanCorner: [
    { who: 'SARI', text: 'Braked at the boards, turned in, gone. That is the whole sport.' },
    { who: 'BIMA', text: 'Another clean one. The nitro gauge is smiling.' },
  ],
  lateBrake: [
    { who: 'SARI', text: 'You arrived at the corner like a rumour and left like a fact.' },
    { who: 'BIMA', text: 'The tyres are telling you the truth now. Listen earlier next time.' },
  ],
  aquaplane: [
    { who: 'SARI', text: 'You are surfing, not driving. Hands light, eyes up.' },
    { who: 'BIMA', text: 'The puddle owns the car until the tyres bite again. Wait for it.' },
  ],
  lap: [
    { who: 'SARI', text: 'The field is still a train — nobody has broken away yet.' },
    { who: 'BIMA', text: 'Lap time is there or thereabouts. One clean sector changes everything.' },
  ],
  overtake: [
    { who: 'SARI', text: 'He left the door open a crack and you took the whole house.' },
    { who: 'BIMA', text: 'That move pays for itself twice — position and confidence.' },
  ],
  stormCountdown: [
    { who: 'SARI', text: 'The clouds over the harbour are black as tar. It is coming.' },
    { who: 'RARA', text: 'Landfall is a fact, not a forecast. Drive like it.' },
  ],
  idle: [
    { who: 'SARI', text: 'Rain on the visor, lights on the wet road. This is why we race.' },
    { who: 'BIMA', text: 'The car is talking to you through the wheel. Keep listening.' },
    { who: 'RARA', text: 'Jakarta is watching from every balcony on Sudirman tonight.' },
  ],
  record: [
    { who: 'RARA', text: 'RECORD! New fastest lap — {GP} has a new name on the board.' },
    { who: 'BIMA', text: 'That lap was a record. The timing screens just lit up.' },
    { who: 'SARI', text: 'Fastest lap of the night, and it was yours. Remember how it felt.' },
  ],
  sectorPurple: [
    { who: 'BIMA', text: 'PURPLE SECTOR — personal best. The lap is alive.' },
    { who: 'SARI', text: 'That sector was yours and yours alone. Keep it going.' },
  ],
  finishLine: [
    { who: 'SARI', text: 'The chequered flag is in sight — the line is right there.' },
    { who: 'BIMA', text: 'Finish straight. Everything you have left, now.' },
  ],
};

// ---------------------------------------------------------------------------
// Per-GP briefings: the full text BIMA reads over the radio before lights
// out, plus the track notes the player sees on the standings screen.
// ---------------------------------------------------------------------------
export const GP_BRIEFINGS = {
  sudirman: {
    briefing: 'Home turf. Wide boulevard, two hairpins, drizzle. RAKA starts on pole — take him before Semanggi or chase him all night.',
    notes: ['Braking zone 1: Semanggi hairpin, brake at the 100 board.', 'The SCBD straight is where the slipstream pays.', 'Watch the puddle on the Wisma 46 bend — it grows every lap.'],
    weatherNote: 'Drizzle, level 1 of 4. The storm is still out at sea.',
  },
  thamrin: {
    briefing: 'A duel, not a race. RAKA shadowed you all week — settle it around Monas. Rain level 1, grip still honest, pride on the line.',
    notes: ['The duel is scored head to head — the rest of the field is scenery.', 'Monas curve rewards the early braker.', 'Selamat Datang hairpin: late braking ends in the fountain spray.'],
    weatherNote: 'Steady rain, level 2 of 4. The track is wet but readable.',
  },
  kuningan: {
    briefing: 'Office towers, a tunnel, and fog thick enough to hide the braking boards. SINTA loves this. Do not let her.',
    notes: ['The tunnel is dry for six seconds — then the rain again.', 'Fog: trust the chevrons, not your eyes.', 'Setiabudi hairpin is the slowest corner of the season.'],
    weatherNote: 'Heavy rain + fog, level 3 of 4. Visibility is the enemy.',
  },
  gatot: {
    briefing: 'Four laps past Gelora Bung Karno in a downpour. The flyover is a river at speed. Pit on lap 2 or hold on — your call.',
    notes: ['The flyover descent is the fastest aquaplaning zone on the calendar.', 'DPR hairpin: brake before the dome comes into view.', 'Tyre wear is real here. The pit call decides the race.'],
    weatherNote: 'Downpour, level 3 of 4, rising. The storm is close now.',
  },
  finale: {
    briefing: 'The storm makes landfall over the old harbour. Level 4 rain, lightning, five laps. Whoever finishes first takes the crown.',
    notes: ['Five laps. No hiding. The harbour straight is a river.', 'Lightning is only light — the water is the danger.', 'Win here and the championship is yours, whatever came before.'],
    weatherNote: 'MONSOON, level 4 of 4. Lightning, standing water, survival racing.',
  },
};

// ---------------------------------------------------------------------------
// Billboard rotation: what the trackside boards say, per GP.
// ---------------------------------------------------------------------------
export const BILLBOARDS = {
  sudirman: ['MONSOON GP', 'SUDIRMAN 5.4 KM', 'BUNDARAN HI', 'NITRO +15', 'HUJAN DERAS', 'ARYA #07'],
  thamrin: ['MONSOON GP', 'DUEL vs RAKA', 'MONAS', 'THAMRIN 4.8 KM', 'BRAKE EARLY', 'SINTA #23'],
  kuningan: ['MONSOON GP', 'KABUT MALAM', 'TEROWONGAN', 'KUNINGAN 6.1 KM', 'TRUST THE LINE', 'FOG RUN'],
  gatot: ['MONSOON GP', 'GBK', 'FLYOVER RIVER', 'GATOT 6.8 KM', 'PIT LAP 2', 'HUJAN DERAS'],
  finale: ['MONSOON GP', 'KOTA TUA', 'SUNDA KELAPA', 'FINALE 8.2 KM', 'LEVEL 4 STORM', 'JUARA MONSUN'],
};

// ---------------------------------------------------------------------------
// Crowd chants: what the stands shout when you pass (shown as floating
// text near the crowd stands on the finish straight).
// ---------------------------------------------------------------------------
export const CROWD_CHANTS = [
  'ARYA! ARYA! ARYA!',
  'HUJAN! HUJAN! HUJAN!',
  'MONSOON! MONSOON!',
  'GAS TERUS!',
  'JAKARTA! JAKARTA!',
  'SATU LAGI! SATU LAGI!',
];

// ---------------------------------------------------------------------------
// Press quotes: shown on the championship screen after the Finale.
// ---------------------------------------------------------------------------
export const PRESS_QUOTES = [
  { paper: 'KOMPAS OLAHRAGA', quote: 'A champion made in the rain.' },
  { paper: 'JAKARTA POST SPORT', quote: 'The Monsoon GP delivered the season the city deserved.' },
  { paper: 'OTOMOTIF NIGHT', quote: 'Arya did not beat the storm. He out-drove it.' },
  { paper: 'SUDIRMAN GAZETTE', quote: 'Five Grands Prix, one crown, zero dry laps.' },
];

// ---------------------------------------------------------------------------
// Driver quotes: what each rival says about the championship. Shown on the
// standings screen as a rotating quote, and on the title screen.
// ---------------------------------------------------------------------------
export const DRIVER_QUOTES = {
  arya: '"The rain is not the enemy. The rain is the test." — ARYA',
  raka: '"I do not lose duels. I collect them." — RAKA',
  sinta: '"When the road disappears, I finally see it clearly." — SINTA',
  dewi: '"Same lap, every lap. The stopwatch does not lie." — DEWI',
  bimo: '"If there is a gap, I am in it. If there is not, I make one." — BIMO',
  nara: '"Nothing to lose is the fastest setup there is." — NARA',
  gilang: '"Senayan taught me everything. The monsoon is just louder." — GILANG',
  tara: '"Dry, I am careful. Wet, I am free." — TARA',
};

// ---------------------------------------------------------------------------
// More hints for the rotating hint line (second bank).
// ---------------------------------------------------------------------------
export const HINTS_EXTRA = [
  'SECTORS: purple means personal best — chase the purple',
  'THE RECORD for each GP is on the title screen. Beat the board.',
  'CROWD meter: big moments make the stands roar',
  'SETUP matters: wet setup in a downpour, dry setup in drizzle',
  'YOUR RIVALS make mistakes in the rain too — be there to profit',
  'THE SHORTCUT is deep water — enter it straight, or not at all',
  'FINISH LINE: the chequered band is where the lap is won',
  'PIT CREW waves you in on lap 2 — the call is yours, not theirs',
];

// ---------------------------------------------------------------------------
// GP trivia: one true-feeling fact per Grand Prix, shown on the setup
// screen and in the radio. Jakarta, monsoon, street racing.
// ---------------------------------------------------------------------------
export const GP_TRIVIA = {
  sudirman: [
    'Bundaran HI was built in 1962 for the Asian Games — the fountain has watched this city change for 64 years.',
    'Semanggi is the only interchange in Indonesia shaped like a cloverleaf — four loops, no traffic lights.',
    'Car Free Day closes Sudirman every Sunday. Tonight, it closes for us.',
  ],
  thamrin: [
    'Monas is 132 metres tall — the gold flame on top weighs 14.5 kilograms.',
    'Patung Selamat Datang was built to greet the athletes of the 1962 Asian Games.',
    'Thamrin is the oldest grand avenue in Jakarta — laid out in the 1950s.',
  ],
  kuningan: [
    'Rasuna Said is Jakarta\'s diplomatic quarter — 70 embassies line this road.',
    'The Kuningan tunnel is the longest underpass in the city — and the wettest when it rains.',
    'Kuningan means "yellow" — the colour of turmeric, and of RAKA\'s car.',
  ],
  gatot: [
    'Gelora Bung Karno hosted the 1962 Asian Games and the 2018 Asian Games — 56 years apart.',
    'The GBK stadium roof is a ring 300 metres across — visible from the whole track.',
    'Gatot Subroto is the busiest toll road in Indonesia. Tonight, it is ours.',
  ],
  finale: [
    'Kota Tua is 400 years old — the oldest streets in Jakarta, and the narrowest.',
    'Sunda Kelapa still loads wooden pinisi ships by hand, as it has for centuries.',
    'The Finale runs through the old harbour — where the monsoon first makes landfall.',
  ],
};

/** A random trivia line for a GP. */
export function gpTrivia(rng, gpId) {
  const lines = GP_TRIVIA[gpId];
  if (!lines || !lines.length) return null;
  return lines[Math.floor(rng() * lines.length)];
}
