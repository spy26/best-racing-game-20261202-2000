# MONSOON GP — 5 Grand Prix, 8 drivers, 24 Jakarta landmarks, 4 rain levels, 12 upgrades, 20 feats — night street racing through Sudirman before the storm hits

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/spy26/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/spy26/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A free entry by [@spy26](https://github.com/spy26) for make.fun's
[best-racing-game-20261202-2000](https://make.fun/bounty/best-racing-game-20261202-2000)
— "Make the best racing game". Pot $100 USDC (top 50, 1st $20).

## The game

Night street racing through Jakarta in the monsoon. Five Grands Prix on real
streets — Sudirman, Thamrin, Kuningan, Gatot Subroto, and a storm-lashed
Monsoon Finale through Kota Tua and Sunda Kelapa harbour — against seven
named rivals, with rain that rises every race and a storm that makes landfall
on a countdown.

**What is actually in the game:**

- **Driving that rewards braking early** — clean corners pay +10 nitro; brake
  late and your speed is cut ×0.58 and you run wide. Controlled slides score
  drift points with a multiplier up to ×3.4.
- **A nitro economy** — earn it from near-misses (+15), clean corners (+10)
  and banked drift; spend it on Space for a boost. At ≥50% nitro a risky
  shortcut opens on every track (through deep standing water).
- **Rain in 4 levels, with teeth** — drizzle, rain, downpour, monsoon. Puddles
  aquaplane the car above 62% speed, tyres wear through a race, and on lap 2
  BIMA calls you in: **YOUR CALL** — pit for fresh wets (−150 CR, −5s) or
  press on with −25% grip to the flag.
- **A championship** — points 25-18-15-12-10-8-6-4, credits from finishes,
  near-misses and drift, **12 garage upgrades** with prices and real stat
  effects, and **20 feats** with real triggers.
- **A world, not a backdrop** — living sky (moving clouds, lightning),
  Jakarta skyline with lit windows, wet asphalt that mirrors the sky and the
  headlights, a headlight beam, spray, and **24 named Jakarta landmarks**
  (Monas, Bundaran HI, GBK, pinisi schooners at Sunda Kelapa…) that SARI calls
  out as you pass them.
- **Radio** — RARA (race control), BIMA (pit wall) and SARI (spotter) talk
  through the race, and a storm countdown ticks down to landfall.
- **Procedural audio** — engine hum that follows RPM, rain noise, tyre
  screech, near-miss whooshes, nitro roar and a bassline. M to mute.
- **Tutorial in the game** — 8 steps that complete when you actually do the
  thing, plus rotating hints. Objectives differ per GP: finish, a 1v1 duel
  vs RAKA, a night fog run, heavy rain, a 5-lap endurance finale.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No network, no build step — fonts are bundled under
`game/fonts/`.

| Key | Action |
| --- | ------ |
| ↑ / W | Accelerate |
| ↓ / S | Brake — brake *early* before corners |
| ← → / A D | Steer |
| Space | Nitro boost |
| 1 / 2 | YOUR CALL — pit or press on (lap 2) |
| C | Camera | M | Mute | Enter | Confirm / next |

## Structure

- `game/index.html` — page, bundled fonts, canvas
- `game/src/main.js` — state machine, race controller, frame loop, staging
- `game/src/config.js` — 5 GPs, 8 drivers, 24 landmarks, 12 upgrades, 20 feats
- `game/src/data.js` — track layouts, radio script, tutorial, shot presets
- `game/src/track.js` — segment builder, landmarks, roadside props
- `game/src/render.js` — pseudo-3D road, living sky, skyline, cars, landmarks
- `game/src/physics.js` — driving model: braking, drift, aquaplaning, tyres
- `game/src/ai.js` — 7 rivals with personalities, rubber-band, rain mistakes
- `game/src/nitro.js` — the nitro economy
- `game/src/weather.js` — 4 rain levels, storm countdown, lightning
- `game/src/career.js` — championship, credits, garage, feats
- `game/src/hud.js` — four-edge HUD, YOUR CALL modal, standings + garage
- `game/src/particles.js` — spray, splash rings, mist, nitro sparks, debris
- `game/src/sectors.js` — 3 sectors per lap, live delta, purple/green sectors
- `game/src/liveries.js` — 8 driver liveries (patterns, numbers, colours)
- `game/src/records.js` — per-GP track records, persisted in localStorage
- `game/src/commentary.js` — trackside announcer + crowd excitement meter
- `game/src/setup.js` — pre-race setup (wet/balanced/dry) + difficulty + briefing
- `game/src/goals.js` — per-GP objective evaluation + bonus credits
- `game/src/rivalry.js` — rival season arcs + press quotes + season narrative
- `game/src/radio.js` — RARA / BIMA / SARI chatter engine

## Testing

- `shoot-jpg.mjs` — renders the 4 staging screenshots (1280×800 JPEG).
- `smoke-test.mjs` — loads the real game, drives title → setup → race, fails on any page error.
- `playtest-season.mjs` — full-season auto-drive: all 5 GPs, both YOUR CALL branches, one garage purchase per standings visit, champion screen + restart. Logs every mode transition to `/tmp/playtest-log.txt`.
- `font-check.mjs` — verifies the bundled MonsoonSans faces load in the browser.
- The game exposes a read-only testing hook, `window.__monsoon` (`mode()`, `gp()`, `lap()`, `laps()`, `pos()`, `credits()`, `gpsDone()`, `feats()`), for automated playtests. It cannot change game state.
- `game/src/audio.js` — procedural WebAudio
- `game/src/tutorial.js` — in-game tutorial + hints
- `game/src/shots.js` — screenshot staging (`?shot=staging|pit|standings|storm`)
- `game/src/rng.js` — seeded RNG + formatting helpers
- `main.ts` — hands `game/` + `screenshots/` in via the vendored library
- `vendor/makefun-game.ts` — make.fun library, as shipped in the kit

## Screenshots

Staged with `?shot=…` (deterministic, seeded) at 1280×800:

1. `1-staging.jpg` — mid-race, lap 2/4, P4, heavy rain, finish line ahead
2. `2-pit.jpg` — YOUR CALL: pit vs press on, costs on the table
3. `3-standings.jpg` — championship standings + garage after 4 GPs
4. `4-storm.jpg` — Monsoon Finale, level 4 storm, lightning, final lap

## License

MIT — see [LICENSE](LICENSE).
