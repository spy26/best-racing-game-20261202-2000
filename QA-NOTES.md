# MONSOON GP — QA notes (Fase 2 extended QA, 3 Des 2026)

Playtest run 1 (old code, throttle-only driver, GP1–GP4 done, GP5 interrupted
by a VM restart at ~04:35 WIB): 5 real bugs found in live play, all fixed
before run 2. Screenshots from run 1 were lost with /tmp in the restart.

## Bugs found in live play (all fixed, verified by syntax check; re-verified in run 2)

1. **Sector S3 never recorded** (sectors.js / main.js). `stepSectors` only fires
   when lapPos crosses the 3rd boundary (= track length), but lapPos wraps to
   ~0 at the line, so S3 was lost at every lap boundary; the sector table
   showed S3 "--" and lap totals ~30s short of the real lap time.
   Fix: new `completeLapSectors()` — the finish line IS the S3 boundary;
   it records the running sector, then resets for the new lap.
2. **Pit z-rollback broke lap counting + sectors** (main.js resolveYourCall).
   Pitting moved the player BACK ~1500+ units, across the start line:
   lap counter desynced (player.lap stuck), sector timer recorded spurious
   0:00.0 sectors (LAP 2 rows read 0:00.0 / 0:00.0 / 0:00.1).
   Fix: the RIVALS gain 5s of distance instead (same 5s cost, nothing moves
   backwards).
3. **Tyre wear 5x too fast** (physics.js wearTyres). 0.011/s base → 0% by lap 2
   in every race, so the YOUR CALL pit decision was never a dilemma.
   Fix: 0.0022 + rain*0.0012 + laps*0.0004 /s → ~80% left at the GP1 lap-2
   call, ~48% in a level-4 storm.
4. **Sector live delta meaningless mid-sector** (sectors.js sectorHud).
   It showed elapsed-minus-best, i.e. -28s (purple) for most of the sector.
   Fix: the strip now shows the LAST COMPLETED sector's delta.
5. **Near-miss threshold 4.5 segments** (physics.js isNearMiss). longGap < 900
   units fired 24 near-misses in GP1 (packed grid at lights-out). Fix: < 120
   units (~0.25s at race speed), genuinely alongside only.
6. **Race-end gaps fabricated** (main.js raceend view). The screen showed
   +0.4+i*0.7s for every position in every race, ignoring the real finish
   times that computeFinishOrder already computed. Fix: computeFinishOrder
   now returns per-driver times; the screen shows the leader's real time
   and real +gaps.

## Verified in run 1 (live, not staged)

- Full flow title → setup → countdown → racing → YOUR CALL (both branches:
  PIT on GP1/GP3, PRESS-ON on GP2/GP4) → raceend → standings → next GP.
- Upgrade purchase works live: MESIN TURBO V6 Lv0→Lv1, top speed 318→343 km/h.
- Garage stat bars leave headroom (frac vs 1.25–1.4 max), feats unlock live
  (3 in GP1), press quotes + season narrative render, sector toasts fire.
- Storm timing: landfall mid-race in every GP (stormIn 150/132/118/96/74s vs
  race lengths ~270/200/210/360/450s). GP1 live HUD showed 0:57 at lap 2,
  consistent with 150−93.
- AI pace: ~10s/lap faster than a throttle-only (no-steer, no-brake) driver;
  field spread P1–P8 +5.3s (run-1 gaps were the fabricated display — see bug 6;
  real gaps re-measured in run 2).

## Infra checks (passed)

- Dossier build: 27 game files, 1,784,570 bytes, 8,047 source lines; no
  Pillow/sharp/Python anywhere in the entry path (pure Node stdlib fs);
  build runs with a minimal PATH.
- Bundled fonts: DejaVuSans + DejaVuSans-Bold, valid TTF magic 00010000;
  document.fonts.check: MonsoonSans 400 + 700 both loaded in the browser.
- `makefun check` (commit 869e527f): 4 pass / 1 fail (transcripts_present —
  parent's re-bundle step) / 15 skipped.

## Run 2 (fixed code, throttle-only) — GP1+GP2 verified, GP3 crashed

- GP1 raceend: sectors LAP 1 27.9/32.4/31.6 = 1:32.0 = BEST LAP ✓ (S3 present,
  sums exact); LAP 2 37.2/35.1/31.8 = 1:44.1, no 0:00.0 rows ✓. Real gaps:
  RAKA 3:30.3, +8.1/+23.3/+32.3/+40.0/+42.6/+49.2/+89.3s ✓. Near-misses 6 ✓.
- GP2 raceend (press-on): sectors 18.8/27.6/26.2 = 1:12.6 ✓; laps 2–3 ~12s
  slower (press-on grip −25% works as designed); real gaps 2:49.1 +18.5…+74.0s.
- GP1 YOUR CALL live: "Tyres are at 80%" — the pit decision is now a real
  dilemma ✓. Sector strip reads "S1/3 Δ 0.00" (last completed sector) ✓.
- **Crash at ~12 min in GP3: "page.evaluate: Target crashed" (renderer
  died). Heap probe (5 min driving, samples every 30s): used JS heap FLAT
  at 2–3 MB, zero page errors — NO leak. Cause: VM memory pressure after
  the restart (only ~914 MB available of 7.9 GB). Run 3 re-attempts the
  full season.**

## Run 4 (final code) — EXIT 0, full season, no page errors

- GP1 P8 → GP2 P8 → GP3 P3 → GP4 P2 → GP5 P3 (throttle-only driver;
  upgrades + AI rain mistakes close the gap — a steering human can win).
- **Finish-order fix verified:** GP4 now P2 +32.1s +18 PTS (was P8/+4 PTS
  with the same pace). Positions match gaps monotonically in all 5 GPs.
- Championship math: RAKA 125 (5×25), ARYA 56 = 4+4+15+18+15 ✓.
- **Champion screen reached** (gpsDone=5, "SEASON COMPLETE — P5", full
  points table); R restart works (mode=countdown, gpsDone=0).
- Bug 7's stale `playerLap` also corrupted the objective % (run 2 showed
  33% at lap 2/3); run 4 shows the correct 67%.
- Log quirk (cosmetic, test hook only): `__monsoon.lap()` reads laps+1
  after the finish (lap 4/3, 6/5) — the HUD clamps it; not a game bug.
- **Persistence probe:** after a full page reload, career survives
  (credits 1725, gpsDone 1, feats 2; localStorage keys monsoon-gp-career
  + monsoon-gp-records, Sudirman record 92.91s held by ARYA). Zero
  page errors.
- **Smoke-test harness bug:** it read `window.__gameMode` (never existed —
  mode always null) and counted the favicon 404 as failure. Fixed: uses
  the real `__monsoon` hook, asserts mode === 'racing'; index.html got a
  data-URI favicon link. Smoke now exits 0, zero errors.
- Shortcut/drift statically verified: shortcut zone gives maxSpeed ×1.06
  with the gate open (nitro ≥50%) + toast/radio/announcer; drift banks
  points + nitro on steering input (throttle-only scores 0 by design).
- Final commit 9b77080 (pushed, public, About + topics verified via gh
  api, all 24 src files on GitHub). makefun check: 4 pass / 1 fail
  (transcripts_present — parent's re-bundle) / 15 skip. Dossier: 27 game
  files, 1,787,523 bytes, 8,101 source lines; wc -l total 8,357.
- 4 staging screenshots re-shot + viewed on the final code — unchanged
  and good; self-judge 69% stands.

## Bug 9 — feats line overflows the race-end panel (found 07:10 WIB)

- Autopilot probe (a decent-human proxy: steers to the racing line,
  brakes early, boosts on straights) **WON GP1: ARYA 3:44.0, RAKA +3.9s,
  +25 PTS** — best lap 1:14.2, 9 clean corners (early-braking reward works
  live), sectors sum exactly to lap times. **Balance confirmed: a steering
  driver can beat the AI; throttle-only cannot.** (Near-misses 23 for a
  line-hugging driver — the designed +15 reward for close racing, capped
  by the 100 nitro tank; not a bug.)
- **GP2 duel (autopilot-gp2.mjs): WON.** Thamrin vs RAKA: ARYA 2:55.2,
  RAKA +17.6s, +25 PTS; best lap 0:58.0; feat DUEL MENANG fired; led
  from lap 1 (P1 throughout). Balance fully confirmed: GP1 won twice +
  GP2 duel won by a steering driver; throttle-only finishes P8. The
  game is winnable, not easy.
- The win unlocked 8 feats at once and the race-end screen drew them on
  ONE line, cut off at the panel edge ("KETAGI..."). Fix: feats now wrap
  via the existing wrapText helper and the panel grows by 24px per extra
  line. Re-verified with a second autopilot win (P1, 3:44.4, feats wrap
  to 2 lines inside the panel).
- POLE TO FLAG feat condition (finish P1 having reached P1) is the only
  winnable reading — the player always starts P5, so a strict
  pole-to-flag would be unwinnable. Left as-is.
- The `__monsoon` test hook gained read-only `car()` + `road()` telemetry
  for the autopilot; it cannot change game state.
- KEYS.pit / KEYS.pause are dead config entries (never read; no pause
  feature exists) — harmless, left as-is.

- `raceGoals` hardcoded the Landmarks goal as /5; the Finale has 4
  landmarks (5/5/5/5/4 = 24 total), so it read "Landmarks 4/5" forever.
  Fix: denominator from `landmarksForGp(gpIndex).length`; shot 4 re-shot
  and viewed — now reads "Landmarks 0/4".
- Title numbers re-verified from source: 5 GPs, 8 drivers, 24 landmarks
  (24 unique ids), 12 upgrades, 20 feats, 4 rain levels. All true.
- **Input probe:** M (mute), C (camera), Escape, P, Space, arrows mid-race
  — still racing, zero errors. (KEYS.pit / KEYS.pause are dead config
  entries, never read — no pause feature exists; harmless, left as-is.)
- **README badges:** all 3 make.fun badge URLs return 200 SVG
  (competition 5,186 B; rank 1,405 B; reward 1,293 B).
- Final commit bea4628, 8,361 lines (dossier 8,105). makefun check on it:
  4 pass / 1 fail (transcripts_present) / 15 skip; snapshot 45 files,
  2,522,978 bytes.
## Run 5 (final code 428fc92) — EXIT 0, full season, no page errors

- GP1 P8 → GP2 P8 → GP3 P3 → GP4 P2 → GP5 P2 (throttle-only driver);
  upgrades + AI rain mistakes close the gap — a steering human can win.
- **Finish-order fix verified:** GP4 now P2 +32.1s +18 PTS (was P8/+4 PTS
  with the same pace). Positions match gaps monotonically in all 5 GPs.
- Championship math: RAKA 125 (5×25), ARYA 59 = 4+4+15+18+18 ✓.
- **Champion screen reached** (gpsDone=5, "SEASON COMPLETE — P5", full
  points table); R restart works (mode=countdown, gpsDone=0).
- GP5 YOUR CALL live: "Landmarks 4/4" ✓ (bug 8 fix, live), "Tyres are
  at 52%", "STORM HIT", TRACK RECORD toast, objective 40% (lap 2/5).
- Two VM restarts interrupted earlier run-5 attempts in GP5; the retry
  completed cleanly.

## Bug 10 — storm top-bar double-draw (found 07:00 WIB)

- drawTopBar drew the countdown text AND 'STORM HIT' at the same spot
  once the storm landed, so the two strings printed over each other
  (visible in the run-5 GP5 YOUR CALL screenshot). Fix: exactly one
  draw per state, verified by storm-bar-test.mjs (mock ctx: 1 draw each).
- Final commit 421e0f7, 8,384 lines (dossier 8,128). makefun check:
  4 pass / 1 fail (transcripts_present) / 15 skip; snapshot 48 files,
  2,533,678 bytes. Smoke test on the final code: exit 0, mode racing,
  zero errors.
