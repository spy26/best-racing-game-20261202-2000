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

## Run 3 (fixed code) — GP1–GP4 clean, GP5 timeout, 1 more real bug

- Renderer survived 26 min (run-2 crash was VM memory pressure, confirmed).
- **Bug 7 — finish order wrong (main.js computeFinishOrder).** GP4 raceend
  showed P8 ARYA +55.1s behind a P7 TARA at +236.0s: the position
  contradicted the gaps. Cause: the sort mixed time-sort (finished pairs)
  with progress-sort (others) and fed the player a stale `race.playerLap`
  stuck at 1, so the player always sorted last. The live ladder was never
  affected (it uses `player.lap`). Fix: sort purely by finish time (real
  for finished cars, projected for the rest); removed dead `playerLap`.
  GP4's honest result is P2 (+55.1s), not P8 — the championship points in
  runs 1–3 are wrong for any GP where the player was not genuinely last.
- GP5: throttle-only driver reached lap 5/5 in P3 (upgrades + AI rain
  mistakes close the gap in the Finale — good for human balance), but the
  script's flat 420s/GP deadline fired before the finish (~450s needed).
  Test artifact, not a game bug: deadline raised to 720s for run 4.
- **Run 4 (in progress):** full season on the final code — validates the
  finish-order fix in all 5 GPs + the champion screen + R restart.
