// ============================================================================
// MONSOON GP — goals.js
// Per-GP objectives: each Grand Prix has one stated objective (GP1 finish,
// GP2 duel RAKA, GP3 fog, GP4 heavy rain, GP5 endurance). Finishing the
// objective pays a bonus (credits + a feat flag) — the objective is the
// reason the GP exists, not just the finishing position.
// ============================================================================

/** Evaluate a GP objective from the finished race. Returns {done, text, bonus}. */
export function checkObjective(gp, race) {
  const pos = race.summary ? race.summary.playerPos : 8;
  switch (gp.id) {
    case 'sudirman':
      return {
        done: pos <= 8,
        text: 'FINISH THE RACE',
        bonus: 100,
        detail: 'Finish your first Grand Prix in the monsoon.',
      };
    case 'thamrin':
      return {
        done: pos < race.rivalPosOf('raka'),
        text: 'BEAT RAKA — THE DUEL',
        bonus: 250,
        detail: 'Finish ahead of RAKA in the 1v1 duel.',
      };
    case 'kuningan':
      return {
        done: race.cleanCorners >= 3 && pos <= 6,
        text: 'SURVIVE THE FOG',
        bonus: 200,
        detail: '3+ clean corners in the night fog, top 6.',
      };
    case 'gatot':
      return {
        done: race.nearMisses >= 2 && pos <= 5,
        text: 'DANCE IN THE DOWNPOUR',
        bonus: 250,
        detail: '2+ near-misses in heavy rain, top 5.',
      };
    case 'finale':
      return {
        done: pos <= 4,
        text: 'ENDURE THE MONSOON',
        bonus: 400,
        detail: 'Top 4 in the 5-lap Finale, level-4 storm.',
      };
    default:
      return { done: false, text: 'FINISH', bonus: 0, detail: '' };
  }
}

/** Objective view model for the left panel (before the race). */
export function objectiveView(gp) {
  const map = {
    sudirman: { icon: '●', label: 'FINISH', detail: 'Bring the car home. Learn the track.' },
    thamrin: { icon: '⚔', label: 'DUEL RAKA', detail: 'Beat RAKA. He starts P2, you start P5.' },
    kuningan: { icon: '◐', label: 'NIGHT FOG', detail: '3+ clean corners in the fog, top 6.' },
    gatot: { icon: '≋', label: 'HEAVY RAIN', detail: '2+ near-misses in the downpour, top 5.' },
    finale: { icon: '★', label: '5-LAP ENDURANCE', detail: 'Top 4 in the level-4 storm.' },
  };
  return map[gp.id] || { icon: '●', label: 'FINISH', detail: 'Bring the car home.' };
}

/** Objective progress mid-race (0..1) for the HUD objective line. */
export function objectiveProgress(gp, race) {
  const pos = race.playerPos || 5;
  // The shot/staging race stores the lap on the player, not on the race.
  const lap = race.playerLap || (race.player && race.player.lap) || 1;
  switch (gp.id) {
    case 'sudirman':
      return lap / gp.laps;
    case 'thamrin':
      return race.playerPos < (race.rivalPosOf ? race.rivalPosOf('raka') : 2) ? 1 : 0.5;
    case 'kuningan':
      return Math.min(1, race.cleanCorners / 3);
    case 'gatot':
      return Math.min(1, race.nearMisses / 2);
    case 'finale':
      return lap / gp.laps;
    default:
      return 0;
  }
}
