// ============================================================================
// MONSOON GP — hud.js
// The heads-up display: four dense edges, like the top-3 flight entries.
//   TOP: GP name, storm countdown, score, credits, position, lap
//   LEFT: objectives checklist, stage goals, radio chatter
//   RIGHT: car systems (tyre, engine temp, nitro, grip), live standings
//   BOTTOM: speed + RPM gauges, nitro meter, drift meter, minimap,
//           content strip (5 GP · 8 drivers · 24 landmarks · ...)
// Plus: toasts (NEAR-MISS / DRIFT / CLEAN CORNER), the YOUR CALL modal,
// the standings + garage screens, the title screen and the countdown.
// Everything is drawn on the canvas so screenshots capture it whole.
// ============================================================================

import { VIEW_W, VIEW_H, GRANDS_PRIX, DRIVERS, UPGRADES, FEATS, STAT_LABELS } from './config.js';
import { fmtTime, fmtGap, fmtCredits, clamp } from './rng.js';
import { rr } from './render.js';

export const FONT = "'MonsoonSans', 'DejaVu Sans', sans-serif";

export function panel(ctx, x, y, w, h, opts) {
  const o = opts || {};
  // Near-opaque: rival name tags on the road behind must not bleed through
  // the side panels (seen in the storm shot: RAKA's tag over the ladder).
  ctx.fillStyle = o.fill || 'rgba(6, 10, 20, 0.94)';
  rr(ctx, x, y, w, h, o.r || 6);
  ctx.fill();
  ctx.strokeStyle = o.border || 'rgba(255, 209, 102, 0.45)';
  ctx.lineWidth = o.lw || 1.5;
  ctx.stroke();
  if (o.title) {
    ctx.fillStyle = o.titleColor || '#ffd166';
    ctx.font = '700 ' + (o.titleSize || 12) + 'px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(o.title, x + 10, y + (o.titleSize || 12) + 6);
  }
}

export function bar(ctx, x, y, w, h, frac, color, bg) {
  ctx.fillStyle = bg || 'rgba(255,255,255,0.14)';
  rr(ctx, x, y, w, h, 3);
  ctx.fill();
  const f = clamp(frac, 0, 1);
  if (f > 0.003) {
    ctx.fillStyle = color;
    rr(ctx, x, y, Math.max(4, w * f), h, 3);
    ctx.fill();
  }
}

export function text(ctx, s, x, y, size, color, align, weight) {
  ctx.font = (weight || 700) + ' ' + size + 'px ' + FONT;
  ctx.fillStyle = color || '#fff';
  ctx.textAlign = align || 'left';
  ctx.fillText(s, x, y);
}

// ---------------------------------------------------------------------------
// TOP BAR — GP, storm countdown, score, credits, position, lap, rain level
// ---------------------------------------------------------------------------

export function drawTopBar(ctx, s) {
  const gp = GRANDS_PRIX[s.gpIndex];
  panel(ctx, 8, 8, VIEW_W - 16, 54, { fill: 'rgba(6, 10, 20, 0.82)', border: 'rgba(255,209,102,0.5)' });

  // Left: GP name + street.
  text(ctx, gp.name, 22, 30, 20, '#ffd166');
  text(ctx, gp.street + ' · ' + gp.area, 22, 50, 11, '#9fb2d8', 'left', 400);

  // Storm countdown, centre-left. After landfall the value is 'STORM HIT'
  // drawn ONCE — the first build drew the countdown text AND 'STORM HIT'
  // at the same spot, so the two strings printed over each other.
  const stormUrgent = s.stormIn < 30;
  text(ctx, 'STORM LANDFALL', 330, 26, 11, stormUrgent ? '#ff5a5a' : '#ffb400');
  if (s.stormHit) text(ctx, 'STORM HIT', 330, 50, 20, '#ff5a5a');
  else text(ctx, s.stormText, 330, 50, 20, stormUrgent ? '#ff5a5a' : '#fff');

  // Rain level badge.
  const rainNames = ['DRIZZLE', 'RAIN', 'DOWNPOUR', 'MONSOON'];
  const rainCols = ['#7dd3fc', '#38bdf8', '#f59e0b', '#ef4444'];
  ctx.fillStyle = rainCols[s.rainLevel];
  rr(ctx, 470, 18, 118, 34, 5);
  ctx.fill();
  text(ctx, 'RAIN LV ' + (s.rainLevel + 1), 529, 33, 13, '#0b0e1a', 'center');
  text(ctx, rainNames[s.rainLevel], 529, 48, 10, '#0b0e1a', 'center');

  // Centre: position + lap, big.
  text(ctx, 'P' + s.position + '/8', 700, 46, 30, s.position <= 3 ? '#4ade80' : '#fff', 'center');
  text(ctx, 'LAP ' + s.lap + '/' + s.totalLaps, 800, 30, 15, '#fff', 'center');
  text(ctx, 'BEST ' + fmtTime(s.bestLap), 800, 50, 11, '#9fb2d8', 'center', 400);

  // Right: score, credits, feats — three columns, no overlap.
  text(ctx, 'SCORE', 912, 26, 11, '#9fb2d8');
  text(ctx, fmtCredits(s.score), 912, 50, 20, '#fff');
  text(ctx, 'CREDITS', 1036, 26, 11, '#9fb2d8');
  text(ctx, fmtCredits(s.credits) + ' CR', 1036, 50, 20, '#ffd166');
  text(ctx, 'FEATS ' + s.featsUnlocked + '/20', 1268, 30, 12, '#c084fc', 'right');
  text(ctx, 'GP ' + (s.gpIndex + 1) + '/5', 1268, 50, 12, '#9fb2d8', 'right', 400);
}

// ---------------------------------------------------------------------------
// LEFT PANEL — objectives checklist + stage goals + radio
// ---------------------------------------------------------------------------

export function drawLeftPanel(ctx, s) {
  const gp = GRANDS_PRIX[s.gpIndex];
  panel(ctx, 8, 70, 268, 218, { title: '● OBJECTIVES — ' + gp.short, titleSize: 12 });
  let y = 100;
  text(ctx, '▸ ' + gp.objective, 20, y, 13, '#ffd166');
  y += 20;
  text(ctx, gp.objectiveDetail, 20, y, 10, '#c8d4ea', 'left', 400);
  y += 26;
  // Objective progress bar (from goals.js — 0..1 toward the GP objective).
  if (typeof s.objectiveProgress === 'number') {
    text(ctx, 'OBJECTIVE PROGRESS', 20, y, 10, '#9fb2d8');
    bar(ctx, 20, y + 6, 244, 8, s.objectiveProgress, s.objectiveProgress >= 1 ? '#4ade80' : '#ffd166');
    text(ctx, Math.round(s.objectiveProgress * 100) + '%', 264, y, 11, '#ffd166', 'right');
    y += 26;
  }
  // Checklist of race goals, checked as they happen.
  const goals = s.goals || [];
  for (const g of goals) {
    const done = g.done;
    ctx.fillStyle = done ? '#4ade80' : 'rgba(255,255,255,0.25)';
    ctx.fillRect(20, y - 10, 12, 12);
    if (done) {
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(22, y - 4);
      ctx.lineTo(25, y - 1);
      ctx.lineTo(30, y - 9);
      ctx.stroke();
    }
    text(ctx, g.label, 38, y, 11, done ? '#4ade80' : '#e8eefc', 'left', done ? 700 : 400);
    if (g.progress) text(ctx, g.progress, 264, y, 11, '#ffd166', 'right', 400);
    y += 20;
  }
  // Next landmark.
  if (s.nextLandmark) {
    y += 4;
    text(ctx, 'NEXT LANDMARK', 20, y, 10, '#9fb2d8');
    y += 16;
    text(ctx, '▸ ' + s.nextLandmark.name + ' — ' + s.nextLandmark.dist, 20, y, 12, '#7dd3fc');
  }
  // Duel tracker for Thamrin.
  if (s.duel) {
    y += 24;
    text(ctx, 'DUEL vs RAKA', 20, y, 11, '#ffb400');
    y += 16;
    text(ctx, s.duel, 20, y, 12, s.duelAhead ? '#4ade80' : '#ff5a5a');
  }

  // Radio box under the objectives.
  const radio = s.radio || [];
  panel(ctx, 8, 296, 268, 132, { title: '▸ RADIO — RARA · BIMA · SARI', titleSize: 11 });
  let ry = 322;
  for (let i = Math.max(0, radio.length - 3); i < radio.length; i++) {
    const line = radio[i];
    const whoCol = line.who === 'RARA' ? '#ff5a5a' : line.who === 'BIMA' ? '#4ade80' : '#7dd3fc';
    text(ctx, line.who, 20, ry, 11, whoCol);
    const wrapped = wrapText(ctx, line.text, 236, 11);
    let wy = ry + 13;
    for (const wl of wrapped.slice(0, 2)) {
      text(ctx, wl, 20, wy, 11, '#e8eefc', 'left', 400);
      wy += 13;
    }
    ry = wy + 8;
    if (ry > 420) break;
  }
  // Crowd chant strip (below the radio): the stands sing when it gets loud.
  if (s.chant) {
    panel(ctx, 8, 436, 268, 56, { title: '▸ CROWD', titleSize: 11 });
    const wrapped = wrapText(ctx, s.chant, 236, 12);
    let cy = 470;
    for (const wl of wrapped.slice(0, 2)) {
      text(ctx, wl, 20, cy, 12, '#ffd166', 'left', 400);
      cy += 15;
    }
  }
}

export function wrapText(ctx, str, maxW, size) {
  ctx.font = '400 ' + size + 'px ' + FONT;
  const words = String(str).split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ---------------------------------------------------------------------------
// RIGHT PANEL — car systems + live standings ladder
// ---------------------------------------------------------------------------

export function drawRightPanel(ctx, s) {
  panel(ctx, VIEW_W - 276, 70, 268, 218, { title: '● CAR SYSTEMS', titleSize: 12 });
  const rows = [
    { label: 'TYRES', val: Math.round(s.tyre * 100) + '%', frac: s.tyre, col: s.tyre > 0.5 ? '#4ade80' : s.tyre > 0.25 ? '#f59e0b' : '#ef4444', note: s.tyre < 0.35 ? 'WORN — PIT?' : 'FRESH' },
    { label: 'ENGINE', val: Math.round(s.engineTemp) + '°C', frac: 1 - s.engineTemp / 130, col: s.engineTemp > 110 ? '#ef4444' : '#38bdf8', note: s.engineTemp > 110 ? 'HOT' : 'OK' },
    { label: 'GRIP', val: Math.round(s.grip * 100) + '%', frac: s.grip, col: s.grip > 0.85 ? '#4ade80' : s.grip > 0.7 ? '#f59e0b' : '#ef4444', note: s.aquaplaning ? 'AQUAPLANING!' : 'WET' },
    { label: 'NITRO', val: Math.round(s.nitro) + ' / ' + s.nitroMax, frac: s.nitro / s.nitroMax, col: '#38bdf8', note: s.nitro >= s.nitroMax * 0.5 ? 'SHORTCUT OPEN' : 'EARN MORE' },
  ];
  let y = 100;
  for (const r of rows) {
    text(ctx, r.label, VIEW_W - 264, y, 11, '#9fb2d8');
    text(ctx, r.val, VIEW_W - 20, y, 12, '#fff', 'right');
    bar(ctx, VIEW_W - 264, y + 6, 180, 8, r.frac, r.col);
    text(ctx, r.note, VIEW_W - 76, y + 14, 10, r.col, 'right', 400);
    y += 30;
  }
  // Damage / condition line.
  text(ctx, 'CONDITION', VIEW_W - 264, y + 6, 11, '#9fb2d8');
  text(ctx, s.condition, VIEW_W - 20, y + 6, 12, s.condition === 'CLEAN' ? '#4ade80' : '#f59e0b', 'right');
  y += 22;
  text(ctx, 'DRIFT PTS ' + fmtCredits(s.driftPoints) + '  ·  x' + s.driftMult.toFixed(1), VIEW_W - 264, y + 6, 11, '#c084fc');
  // Crowd excitement meter (the announcer's crowd) — inside the panel now.
  if (s.excitement) {
    y += 20;
    text(ctx, 'CROWD', VIEW_W - 264, y + 6, 11, '#9fb2d8');
    bar(ctx, VIEW_W - 214, y - 2, 120, 8, s.excitement.frac, s.excitement.color);
    text(ctx, s.excitement.label, VIEW_W - 20, y + 6, 11, s.excitement.color, 'right');
  }

  // Live standings ladder.
  panel(ctx, VIEW_W - 276, 296, 268, 236, { title: '▸ LIVE STANDINGS', titleSize: 11 });
  let ly = 322;
  for (const row of s.ladder) {
    const isYou = row.you;
    if (isYou) {
      ctx.fillStyle = 'rgba(255, 45, 45, 0.25)';
      rr(ctx, VIEW_W - 268, ly - 13, 252, 20, 4);
      ctx.fill();
    }
    text(ctx, 'P' + row.pos, VIEW_W - 264, ly, 12, isYou ? '#ff5a5a' : '#9fb2d8');
    text(ctx, row.name, VIEW_W - 236, ly, 12, isYou ? '#fff' : '#e8eefc');
    text(ctx, row.gap, VIEW_W - 20, ly, 11, '#ffd166', 'right', 400);
    ly += 22;
    if (ly > 520) break;
  }
  text(ctx, 'GAP TO LEADER ' + s.gapToLeader, VIEW_W - 264, 526, 10, '#9fb2d8', 'left', 400);
}

// ---------------------------------------------------------------------------
// BOTTOM — gauges, nitro meter, minimap, content strip
// ---------------------------------------------------------------------------

export function drawBottomBar(ctx, s) {
  // Speed gauge (left), RPM arc (centre-left), nitro (centre), minimap (right).
  panel(ctx, 8, 640, 300, 112, { fill: 'rgba(6, 10, 20, 0.82)' });
  text(ctx, 'SPEED', 22, 664, 11, '#9fb2d8');  text(ctx, String(s.speedKmh), 22, 716, 44, '#fff');
  text(ctx, 'KM/H', 108, 716, 13, '#9fb2d8');
  text(ctx, 'RPM ' + s.rpm, 200, 664, 11, '#9fb2d8');
  bar(ctx, 200, 672, 92, 8, s.rpmFrac, s.rpmFrac > 0.85 ? '#ef4444' : '#4ade80');
  text(ctx, 'GEAR ' + s.gear, 200, 700, 13, '#ffd166');
  text(ctx, 'DRIFT x' + s.driftMult.toFixed(1), 200, 724, 12, '#c084fc');
  if (s.drifting) text(ctx, '◤ DRIFTING +' + Math.round(s.driftRate) + '/s', 22, 744, 12, '#c084fc');
  if (s.sector) {
    // Short form: the long form spills under the nitro panel next door.
    text(ctx, 'S' + s.sector.current + '/3  Δ ' + s.sector.liveText, 200, 744, 11, s.sector.liveColor);
  }

  panel(ctx, 316, 640, 340, 112, { fill: 'rgba(6, 10, 20, 0.82)' });
  text(ctx, 'NITRO — SPACE TO BOOST', 330, 664, 11, '#9fb2d8');
  bar(ctx, 330, 674, 312, 18, s.nitro / s.nitroMax, '#38bdf8');
  text(ctx, Math.round(s.nitro) + ' / ' + s.nitroMax, 330, 714, 13, '#fff');
  text(ctx, s.nitro >= s.nitroMax * 0.5 ? '◆ SHORTCUT OPEN (≥50%)' : '◇ SHORTCUT LOCKED — NEED 50%', 486, 714, 11, s.nitro >= s.nitroMax * 0.5 ? '#4ade80' : '#9fb2d8', 'center', 400);
  text(ctx, 'NEAR-MISS +15 · CLEAN CORNER +10 · DRIFT BANKS', 330, 740, 10, '#9fb2d8', 'left', 400);

  // Minimap (right of centre).
  panel(ctx, 664, 640, 240, 112, { fill: 'rgba(6, 10, 20, 0.82)' });
  text(ctx, 'TRACK — ' + s.gpShort, 676, 664, 11, '#9fb2d8');
  drawMinimap(ctx, s, 676, 672, 216, 72);

  // Finish distance + position (far right).
  panel(ctx, 912, 640, 360, 112, { fill: 'rgba(6, 10, 20, 0.82)' });
  text(ctx, 'FINISH', 926, 664, 11, '#9fb2d8');
  text(ctx, s.finishDist, 926, 700, 26, '#ffd166');
  text(ctx, s.finishNote, 926, 724, 11, '#e8eefc', 'left', 400);
  text(ctx, 'LAP TIME ' + fmtTime(s.lapTime), 926, 744, 11, '#9fb2d8', 'left', 400);

  // Content strip — the numbers, like top-1's bottom strip.
  ctx.fillStyle = 'rgba(6, 10, 20, 0.9)';
  ctx.fillRect(0, 760, VIEW_W, 40);
  ctx.strokeStyle = 'rgba(255,209,102,0.5)';
  ctx.beginPath();
  ctx.moveTo(0, 760);
  ctx.lineTo(VIEW_W, 760);
  ctx.stroke();
  const strip = '5 GRAND PRIX   ·   8 DRIVERS   ·   24 JAKARTA LANDMARKS   ·   4 RAIN LEVELS   ·   12 UPGRADES   ·   20 FEATS   ·   5 SHORTCUTS   ·   3 RADIO VOICES';
  text(ctx, strip, VIEW_W / 2, 786, 15, '#ffd166', 'center');
}

/** Simple track minimap: the GP outline + dots for the 8 cars. */
export function drawMinimap(ctx, s, x, y, w, h) {
  const pts = s.minimapPoints || [];
  if (pts.length < 4) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  pts.forEach((p, i) => {
    const px = x + p[0] * w;
    const py = y + p[1] * h;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  // Finish line tick.
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(x + pts[0][0] * w - 2, y + pts[0][1] * h - 2, 5, 5);
  // Cars.
  for (const c of s.minimapCars || []) {
    ctx.fillStyle = c.you ? '#ff2d2d' : c.color;
    ctx.beginPath();
    ctx.arc(x + c.px * w, y + c.py * h, c.you ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (c.you) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Toasts — big mid-screen callouts: NEAR-MISS, DRIFT, CLEAN CORNER, FEAT.
// ---------------------------------------------------------------------------

export function drawToasts(ctx, toasts, time) {
  let y = 150;
  for (const t of toasts) {
    const age = time - t.born;
    if (age > 2.4) continue;
    const alpha = age < 0.3 ? age / 0.3 : age > 1.8 ? (2.4 - age) / 0.6 : 1;
    const pop = age < 0.25 ? 1 + (0.25 - age) * 1.2 : 1;
    const hasSub = !!t.sub;
    const boxH = hasSub ? 56 : 40;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(VIEW_W / 2, y);
    ctx.scale(pop, pop);
    ctx.font = '700 30px ' + FONT;
    const tw = ctx.measureText(t.title).width;
    ctx.fillStyle = 'rgba(6, 10, 20, 0.8)';
    rr(ctx, -tw / 2 - 16, -28, tw + 32, boxH, 8);
    ctx.fill();
    ctx.strokeStyle = t.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = t.color;
    ctx.textAlign = 'center';
    ctx.fillText(t.title, 0, 2);
    if (hasSub) {
      ctx.font = '400 13px ' + FONT;
      ctx.fillStyle = '#fff';
      ctx.fillText(t.sub, 0, 22);
    }
    ctx.restore();
    y += 70;
  }
}

// ---------------------------------------------------------------------------
// YOUR CALL — the decision modal. Numbered options, real costs, live race
// dimmed behind it. This is the pattern top-1 uses; the call must be made
// before the next braking zone.
// ---------------------------------------------------------------------------

export function drawYourCall(ctx, s) {
  // Dim the race behind.
  ctx.fillStyle = 'rgba(4, 6, 12, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const w = 640;
  const h = 340;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2 - 20;
  panel(ctx, x, y, w, h, { fill: 'rgba(8, 12, 24, 0.96)', border: '#ffb400', lw: 2.5 });
  text(ctx, '⚠  YOUR CALL — LAP 2 PIT DECISION', x + 24, y + 40, 22, '#ffb400');
  text(ctx, 'BIMA · PIT WALL: "Tyres are at ' + Math.round(s.tyre * 100) + '%. The rain is getting worse.', x + 24, y + 68, 13, '#e8eefc', 'left', 400);
  text(ctx, 'Pit now for fresh wets — or press on and lose grip to the flag."', x + 24, y + 88, 13, '#e8eefc', 'left', 400);

  // Option 1 — PIT.
  const o1y = y + 112;
  ctx.fillStyle = s.yourCallHover === 1 ? 'rgba(74, 222, 128, 0.22)' : 'rgba(74, 222, 128, 0.10)';
  rr(ctx, x + 20, o1y, w - 40, 84, 8);
  ctx.fill();
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#4ade80';
  rr(ctx, x + 36, o1y + 22, 40, 40, 6);
  ctx.fill();
  text(ctx, '1', x + 56, o1y + 50, 22, '#052e16', 'center');
  text(ctx, 'PIT NOW — FRESH WET TYRES', x + 92, o1y + 34, 17, '#fff');
  text(ctx, 'Cost: −150 CR  ·  −5.0s in the pits  ·  full grip to the flag', x + 92, o1y + 58, 12, '#9fb2d8', 'left', 400);
  text(ctx, 'BEST WHEN: rain is rising or tyres are below 40%', x + 92, o1y + 76, 11, '#4ade80', 'left', 400);

  // Option 2 — PRESS ON.
  const o2y = y + 208;
  ctx.fillStyle = s.yourCallHover === 2 ? 'rgba(245, 158, 11, 0.22)' : 'rgba(245, 158, 11, 0.10)';
  rr(ctx, x + 20, o2y, w - 40, 84, 8);
  ctx.fill();
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#f59e0b';
  rr(ctx, x + 36, o2y + 22, 40, 40, 6);
  ctx.fill();
  text(ctx, '2', x + 56, o2y + 50, 22, '#451a03', 'center');
  text(ctx, 'PRESS ON — NO PIT', x + 92, o2y + 34, 17, '#fff');
  text(ctx, 'Cost: grip −25% to the flag  ·  tyres keep wearing  ·  0 CR, 0s lost', x + 92, o2y + 58, 12, '#9fb2d8', 'left', 400);
  text(ctx, 'BEST WHEN: you are leading and the rain is steady', x + 92, o2y + 76, 11, '#f59e0b', 'left', 400);

  text(ctx, 'PRESS 1 OR 2 — DECIDE BEFORE THE NEXT BRAKING ZONE', x + w / 2, y + h - 16, 12, '#ffb400', 'center');
}

// ---------------------------------------------------------------------------
// STANDINGS + GARAGE — the between-GP screen. Full championship table,
// current car stats, 12 upgrades with prices and effects, 20 feats.
// ---------------------------------------------------------------------------

export function drawStandings(ctx, s) {
  ctx.fillStyle = '#070a12';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Header.
  text(ctx, 'MONSOON GP — CHAMPIONSHIP', 40, 56, 26, '#ffd166');
  text(ctx, 'AFTER ' + s.gpsDone + ' OF 5 GRAND PRIX  ·  ' + s.credits + ' CR  ·  NEXT: ' + s.nextGp, 40, 84, 14, '#9fb2d8', 'left', 400);
  if (s.seasonHeadline) text(ctx, s.seasonHeadline, 40, 104, 12, '#ffd166', 'left', 400);
  ctx.fillStyle = 'rgba(255,209,102,0.5)';
  ctx.fillRect(40, 116, VIEW_W - 80, 1);

  // Standings table (left).
  panel(ctx, 40, 132, 560, 404, { title: '● CHAMPIONSHIP STANDINGS', titleSize: 14 });
  let y = 168;
  text(ctx, 'POS', 60, y, 11, '#9fb2d8');
  text(ctx, 'DRIVER', 110, y, 11, '#9fb2d8');
  text(ctx, 'WINS', 330, y, 11, '#9fb2d8', 'center');
  text(ctx, 'PODIUMS', 400, y, 11, '#9fb2d8', 'center');
  text(ctx, 'FORM', 472, y, 11, '#9fb2d8', 'center');
  text(ctx, 'POINTS', 560, y, 11, '#9fb2d8', 'right');
  y += 26;
  for (const row of s.standings) {
    if (row.you) {
      ctx.fillStyle = 'rgba(255, 45, 45, 0.22)';
      rr(ctx, 52, y - 15, 536, 26, 5);
      ctx.fill();
    }
    const form = (s.forms || []).find((f) => f.name === row.name);
    text(ctx, 'P' + row.pos, 60, y, 14, row.you ? '#ff5a5a' : '#fff');
    text(ctx, row.name + (row.you ? '  (YOU)' : ''), 110, y, 14, row.you ? '#fff' : '#e8eefc');
    text(ctx, String(row.wins), 330, y, 13, '#fff', 'center');
    text(ctx, String(row.podiums), 400, y, 13, '#fff', 'center');
    text(ctx, form ? form.form : '—', 472, y, 11, '#c8d4ea', 'center');
    text(ctx, String(row.points), 560, y, 14, '#ffd166', 'right');
    y += 28;
  }
  y += 10;
  text(ctx, 'POINTS: 25-18-15-12-10-8-6-4  ·  CHAMPION TAKES THE CROWN AT THE FINALE', 60, y, 11, '#9fb2d8', 'left', 400);
  y += 22;
  if (s.duelText) {
    text(ctx, s.duelText, 60, y, 12, '#ff8a80');
    y += 20;
  }
  if (s.battleText) {
    text(ctx, s.battleText, 60, y, 12, '#7dd3fc');
    y += 20;
  }
  text(ctx, 'YOUR RESULTS SO FAR', 60, y, 12, '#ffd166');
  y += 20;
  // Only the last two results fit under the duel/battle lines — the full
  // season story is on the race-end screens.
  for (const r of (s.results || []).slice(-2)) {
    text(ctx, r, 60, y, 12, '#e8eefc', 'left', 400);
    y += 18;
  }

  // Garage (right): current stats + upgrades in two columns so all 12 fit.
  panel(ctx, 624, 132, 616, 404, { title: '● GARAGE — YOUR CAR RIGHT NOW', titleSize: 14 });
  let gy = 166;
  const stats = (s.carStats || []).slice(0, 6);
  for (const st of stats) {
    text(ctx, st.label, 644, gy, 11, '#9fb2d8');
    bar(ctx, 780, gy - 9, 180, 9, st.frac, '#38bdf8');
    text(ctx, st.value, 1220, gy, 12, '#fff', 'right');
    gy += 21;
  }
  gy += 6;
  text(ctx, 'UPGRADES — ALL 12 — CLICK TO BUY (OR PRESS 1-9, 0, -, =)', 644, gy, 12, '#ffd166');
  gy += 20;
  const ups = s.upgrades || [];
  const colW = 292;
  for (let col = 0; col < 2; col++) {
    let uy = gy;
    for (let row = 0; row < 6; row++) {
      const u = ups[col * 6 + row];
      if (!u) break;
      const ux = 640 + col * colW;
      const owned = u.level >= u.maxLv;
      const afford = s.creditsNum >= u.price;
      ctx.fillStyle = owned ? 'rgba(74, 222, 128, 0.12)' : afford ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.02)';
      rr(ctx, ux, uy - 13, colW - 8, 28, 5);
      ctx.fill();
      text(ctx, String(col * 6 + row + 1), ux + 12, uy + 6, 11, '#ffd166', 'center');
      text(ctx, u.name + ' Lv' + u.level + '/' + u.maxLv, ux + 24, uy + 6, 11, owned ? '#4ade80' : '#fff');
      text(ctx, owned ? 'MAXED' : u.price + ' CR', ux + colW - 16, uy + 6, 11, owned ? '#4ade80' : afford ? '#ffd166' : '#ff5a5a', 'right');
      uy += 31;
    }
  }
  gy += 6 * 31 + 4;
  text(ctx, 'EFFECTS: ' + ups.slice(0, 2).map((u) => u.name + ' ' + u.effect).join('  ·  '), 644, gy, 10, '#9fb2d8', 'left', 400);

  // Footer: feats + continue.
  panel(ctx, 40, 552, 1200, 196, { title: '● FEATS — ' + s.featsUnlocked + ' / 20 UNLOCKED', titleSize: 14 });
  let fy = 588;
  let fx = 60;
  for (const f of s.feats) {
    const unlocked = f.unlocked;
    ctx.fillStyle = unlocked ? 'rgba(74, 222, 128, 0.14)' : 'rgba(255,255,255,0.04)';
    rr(ctx, fx, fy - 14, 276, 26, 5);
    ctx.fill();
    text(ctx, (unlocked ? '✓ ' : '○ ') + f.name, fx + 10, fy + 4, 11, unlocked ? '#4ade80' : '#8a94a8');
    text(ctx, '+' + f.reward + ' CR', fx + 266, fy + 4, 10, '#ffd166', 'right', 400);
    fx += 288;
    if (fx > 1150) {
      fx = 60;
      fy += 30;
    }
  }
  text(ctx, 'PRESS ENTER — NEXT GRAND PRIX: ' + s.nextGp, VIEW_W / 2, 772, 15, '#ffd166', 'center');
}

// ---------------------------------------------------------------------------
// TITLE SCREEN — the menu. Never used as screenshot 1.
// ---------------------------------------------------------------------------

export function drawTitle(ctx, s, time) {
  // Rainy Jakarta backdrop: gradient + skyline silhouette + wet road glow.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#141a30');
  g.addColorStop(0.6, '#2c2742');
  g.addColorStop(1, '#070a12');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Title.
  text(ctx, 'MONSOON GP', VIEW_W / 2, 190, 84, '#ffd166', 'center');
  text(ctx, '5 GRAND PRIX · 8 DRIVERS · 24 JAKARTA LANDMARKS · 4 RAIN LEVELS', VIEW_W / 2, 240, 18, '#fff', 'center');
  text(ctx, '12 UPGRADES · 20 FEATS · NIGHT STREET RACING THROUGH SUDIRMAN', VIEW_W / 2, 268, 18, '#fff', 'center');
  text(ctx, 'BEFORE THE STORM HITS', VIEW_W / 2, 300, 16, '#7dd3fc', 'center');
  // Controls.
  const lines = [
    '↑ / W — ACCELERATE      ↓ / S — BRAKE (EARLY!)      ← → / A D — STEER',
    'SPACE — NITRO      1 / 2 — YOUR CALL (LAP 2 PIT)      C — CAMERA      M — MUTE',
    'NEAR-MISS +15 NITRO · CLEAN CORNER +10 · DRIFT PAYS · PUDDLES AQUAPLANE',
  ];
  let y = 380;
  for (const l of lines) {
    text(ctx, l, VIEW_W / 2, y, 14, '#c8d4ea', 'center', 400);
    y += 26;
  }
  const blink = 0.6 + 0.4 * Math.sin(time * 4);
  ctx.globalAlpha = blink;
  text(ctx, 'PRESS ENTER TO RACE — GP 1: SUDIRMAN', VIEW_W / 2, 500, 22, '#4ade80', 'center');
  ctx.globalAlpha = 1;
  // Track records, so the first thing a player sees is a target.
  if (s.records && s.records.length) {
    text(ctx, 'TRACK RECORDS — BEAT THE BOARD', VIEW_W / 2, 560, 14, '#ffd166', 'center');
    let ry = 588;
    for (const r of s.records) {
      text(ctx, r.gp + '  ·  ' + r.holder + '  ' + r.time + (r.beaten ? '  ★ YOURS' : ''), VIEW_W / 2, ry, 13, r.beaten ? '#4ade80' : '#c8d4ea', 'center', 400);
      ry += 22;
    }
  }
  text(ctx, 'A free entry for make.fun — best-racing-game-20261202-2000 · @spy26', VIEW_W / 2, 760, 12, '#8a94a8', 'center', 400);
}

// ---------------------------------------------------------------------------
// COUNTDOWN — 3, 2, 1, GO over the grid.
// ---------------------------------------------------------------------------

export function drawCountdown(ctx, n) {
  ctx.fillStyle = 'rgba(4, 6, 12, 0.45)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const label = n <= 0 ? 'GO!' : String(n);
  const col = n <= 0 ? '#4ade80' : '#ffd166';
  text(ctx, label, VIEW_W / 2, VIEW_H / 2 - 40, 120, col, 'center');
  text(ctx, n <= 0 ? 'LIGHTS OUT — RACE!' : 'LIGHTS OUT IN ' + n, VIEW_W / 2, VIEW_H / 2 + 40, 20, '#fff', 'center');
}

// ---------------------------------------------------------------------------
// RACE END — results table for one GP.
// ---------------------------------------------------------------------------

export function drawRaceEnd(ctx, s) {
  ctx.fillStyle = 'rgba(4, 6, 12, 0.88)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 760;
  // The panel grows when there is a sector table to show.
  const sectorRows = s.sectorTable && s.sectorTable.length ? Math.min(4, s.sectorTable.length) : 0;
  // Feats wrap: a big win unlocks 8 names at once — one line overflows the
  // panel (the first build drew them on a single line, cut off at the edge).
  const featLines = s.featsNew && s.featsNew.length
    ? wrapText(ctx, 'FEATS UNLOCKED: ' + s.featsNew.join(' · '), w - 80, 13)
    : [];
  const h = 520 + (sectorRows > 0 ? 40 + sectorRows * 18 : 0) + Math.max(0, featLines.length - 1) * 24;
  const x = (VIEW_W - w) / 2;
  const y = Math.max(8, (VIEW_H - h) / 2);
  panel(ctx, x, y, w, h, { fill: 'rgba(8, 12, 24, 0.97)', border: '#ffd166', lw: 2 });
  text(ctx, s.title, x + w / 2, y + 46, 28, s.win ? '#4ade80' : '#ffd166', 'center');
  text(ctx, s.subtitle, x + w / 2, y + 74, 14, '#c8d4ea', 'center', 400);
  let ry = y + 116;
  for (const row of s.results) {
    if (row.you) {
      ctx.fillStyle = 'rgba(255, 45, 45, 0.25)';
      rr(ctx, x + 20, ry - 16, w - 40, 26, 5);
      ctx.fill();
    }
    text(ctx, 'P' + row.pos, x + 40, ry, 14, row.you ? '#ff5a5a' : '#fff');
    text(ctx, row.name, x + 90, ry, 14, row.you ? '#fff' : '#e8eefc');
    text(ctx, row.time, x + w - 160, ry, 13, '#9fb2d8', 'right', 400);
    text(ctx, '+' + row.points + ' PTS', x + w - 40, ry, 13, '#ffd166', 'right');
    ry += 30;
  }
  ry += 8;
  text(ctx, 'CREDITS EARNED: ' + s.creditsEarned + ' CR  ·  BEST LAP ' + fmtTime(s.bestLap), x + 40, ry, 13, '#fff');
  ry += 24;
  text(ctx, 'DRIFT ' + fmtCredits(s.driftPoints) + ' PTS  ·  NEAR-MISSES ' + s.nearMisses + '  ·  CLEAN CORNERS ' + s.cleanCorners, x + 40, ry, 13, '#c8d4ea', 'left', 400);
  ry += 24;
  if (featLines.length) {
    for (const line of featLines) {
      text(ctx, line, x + 40, ry, 13, '#4ade80');
      ry += 24;
    }
  }
  if (s.pressQuote) {
    text(ctx, s.pressQuote, x + 40, ry, 12, '#9fb2d8', 'left', 400);
    ry += 22;
  }
  // Sector table (per-lap S1/S2/S3) when the race ran sectors.
  if (s.sectorTable && s.sectorTable.length) {
    text(ctx, 'SECTORS', x + 40, ry, 12, '#ffd166');
    ry += 18;
    text(ctx, 'LAP', x + 40, ry, 11, '#9fb2d8');
    text(ctx, 'S1', x + 200, ry, 11, '#9fb2d8', 'center');
    text(ctx, 'S2', x + 330, ry, 11, '#9fb2d8', 'center');
    text(ctx, 'S3', x + 460, ry, 11, '#9fb2d8', 'center');
    text(ctx, 'LAP TIME', x + w - 40, ry, 11, '#9fb2d8', 'right');
    ry += 18;
    for (const row of s.sectorTable.slice(-4)) {
      text(ctx, 'LAP ' + row.lap, x + 40, ry, 12, '#e8eefc');
      text(ctx, row.s1, x + 200, ry, 12, '#fff', 'center');
      text(ctx, row.s2, x + 330, ry, 12, '#fff', 'center');
      text(ctx, row.s3, x + 460, ry, 12, '#fff', 'center');
      text(ctx, row.total, x + w - 40, ry, 12, '#ffd166', 'right');
      ry += 18;
    }
  }
  text(ctx, 'PRESS ENTER — ' + s.next, x + w / 2, y + h - 24, 15, '#ffd166', 'center');
}

// ---------------------------------------------------------------------------
// HINT BAR — rotating tutorial hint above the content strip.
// ---------------------------------------------------------------------------

export function drawHint(ctx, hint, time) {
  const alpha = 0.75 + 0.25 * Math.sin(time * 2);
  ctx.globalAlpha = alpha;
  text(ctx, '💡 ' + hint, VIEW_W / 2, 632, 13, '#c8d4ea', 'center', 400);
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------
// SETUP SCREEN — pick a car setup + difficulty, read the briefing, see the
// record. Shown between the standings and the next GP's countdown.
// ---------------------------------------------------------------------------

export function drawSetup(ctx, s, time) {
  ctx.fillStyle = '#070a12';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const b = s.briefing;
  text(ctx, 'PRE-RACE SETUP — ' + b.gpName, 40, 56, 26, '#ffd166');
  text(ctx, b.street + ' · ' + b.area + ' · ' + b.lengthKm + ' KM · ' + b.laps + ' LAPS', 40, 84, 14, '#9fb2d8', 'left', 400);
  ctx.fillStyle = 'rgba(255,209,102,0.5)';
  ctx.fillRect(40, 96, VIEW_W - 80, 1);

  // Briefing (left).
  panel(ctx, 40, 116, 560, 300, { title: '● BIMA’S BRIEFING', titleSize: 14 });
  const wrapped = wrapText(ctx, b.briefing, 520, 14);
  let y = 152;
  for (const line of wrapped) {
    text(ctx, line, 60, y, 14, '#e8eefc', 'left', 400);
    y += 20;
  }
  y += 10;
  text(ctx, 'OBJECTIVE: ' + b.objective, 60, y, 13, '#ffd166');
  y += 22;
  text(ctx, b.objectiveDetail, 60, y, 12, '#c8d4ea', 'left', 400);
  y += 26;
  for (const note of b.notes) {
    text(ctx, '▸ ' + note, 60, y, 12, '#c8d4ea', 'left', 400);
    y += 20;
  }
  y += 10;
  text(ctx, 'WEATHER: ' + b.weatherNote, 60, y, 12, '#7dd3fc', 'left', 400);
  y += 22;
  text(ctx, 'TRACK RECORD: ' + b.record, 60, y, 12, '#ffd166');

  // Setup + difficulty (right).
  panel(ctx, 624, 116, 616, 300, { title: '● CAR SETUP', titleSize: 14 });
  let sy = 152;
  const rows = [
    { label: 'SETUP', value: s.setupLine, cursor: 0 },
    { label: 'DIFFICULTY', value: s.difficultyLine, cursor: 1 },
    { label: 'RACE', value: 'START ' + b.gpName + ' — ' + b.laps + ' LAPS', cursor: 2 },
  ];
  for (const row of rows) {
    const active = s.cursor === row.cursor;
    if (active) {
      ctx.fillStyle = 'rgba(255, 209, 102, 0.14)';
      rr(ctx, 640, sy - 16, 584, 34, 6);
      ctx.fill();
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    text(ctx, (active ? '▸ ' : '  ') + row.label, 656, sy + 6, 13, active ? '#ffd166' : '#9fb2d8');
    text(ctx, row.value, 1220, sy + 6, 12, '#fff', 'right');
    sy += 44;
  }
  sy += 8;
  text(ctx, '↑ ↓ — CHOOSE ROW      ← → — CHANGE      ENTER — RACE', 644, sy, 12, '#9fb2d8', 'left', 400);
  sy += 26;
  const advice = s.advice;
  text(ctx, advice.text, 644, sy, 13, advice.level === 'bad' ? '#ff5a5a' : advice.level === 'warn' ? '#f59e0b' : '#4ade80', 'left', 400);
  sy += 26;
  text(ctx, 'RAIN: ' + b.rainName + ' (LEVEL ' + (b.rain + 1) + '/4)', 644, sy, 12, '#7dd3fc');

  // Footer: driver quote.
  if (s.quote) {
    text(ctx, s.quote, VIEW_W / 2, 470, 14, '#c8d4ea', 'center', 400);
  }
  text(ctx, 'PRESS ENTER TO RACE', VIEW_W / 2, 540, 18, '#4ade80', 'center');
}
