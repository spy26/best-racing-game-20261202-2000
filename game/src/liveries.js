// ============================================================================
// MONSOON GP — liveries.js
// Car liveries: each of the 8 drivers has a distinct paint job — body
// colour, accent stripe, spoiler colour, number and pattern — so the field
// is readable at a glance even in the spray. The renderer draws the
// livery's stripe and number on every car; the HUD ladder uses the same
// colours. Liveries are data, not code: adding a driver is one entry.
// ============================================================================

import { DRIVERS } from './config.js';

// Pattern names the renderer understands:
//   'flame'  — a flame flick across the rear quarters
//   'stripe' — a centre racing stripe over the roof
//   'check'  — a checkered band across the rear
//   'fade'   — body colour fading to black at the skirt
//   'solid'  — plain paint, accent only on the spoiler
export const LIVERIES = {
  arya: {
    driver: 'arya', body: '#ff2d2d', accent: '#ffd166', spoiler: '#b91c1c',
    number: '07', pattern: 'flame',
    name: 'MERAH MONSUN',
    desc: 'Red with a gold flame flick. The car the crowd came to see.',
  },
  raka: {
    driver: 'raka', body: '#ffb400', accent: '#111111', spoiler: '#92400e',
    number: '11', pattern: 'stripe',
    name: 'KUNING CHAMPION',
    desc: 'Champion yellow, black centre stripe. Brakes late, never lifts.',
  },
  sinta: {
    driver: 'sinta', body: '#22d3ee', accent: '#ffffff', spoiler: '#0e7490',
    number: '23', pattern: 'fade',
    name: 'CYAN HUJAN',
    desc: 'Rain cyan fading to black. Quickest when the road disappears.',
  },
  dewi: {
    driver: 'dewi', body: '#c084fc', accent: '#fde68a', spoiler: '#7e22ce',
    number: '05', pattern: 'solid',
    name: 'UNGU METRONOM',
    desc: 'Purple, unadorned. Same lap, every lap, rain or shine.',
  },
  bimo: {
    driver: 'bimo', body: '#4ade80', accent: '#052e16', spoiler: '#15803d',
    number: '31', pattern: 'check',
    name: 'HIJAU DIVE-BOMB',
    desc: 'Green with a checkered rear band. Sends it up the inside.',
  },
  nara: {
    driver: 'nara', body: '#f472b6', accent: '#ffffff', spoiler: '#be185d',
    number: '17', pattern: 'stripe',
    name: 'PINK DEBUTAN',
    desc: 'Pink with a white stripe. Nothing to lose, heavy right foot.',
  },
  gilang: {
    driver: 'gilang', body: '#f97316', accent: '#1c1917', spoiler: '#9a3412',
    number: '44', pattern: 'flame',
    name: 'ORANYE SENAYAN',
    desc: 'Orange flame. Veteran of the old illegal Senayan nights.',
  },
  tara: {
    driver: 'tara', body: '#94a3b8', accent: '#0f172a', spoiler: '#475569',
    number: '02', pattern: 'fade',
    name: 'PERAK BADAI',
    desc: 'Silver fading to slate. Cautious in the dry, fearless in the wet.',
  },
};

/** Livery for a driver id (falls back to ARYA's). */
export function liveryFor(driverId) {
  return LIVERIES[driverId] || LIVERIES.arya;
}

/** All liveries, in grid order, for the garage / driver select. */
export function allLiveries() {
  return DRIVERS.map((d) => LIVERIES[d.id]);
}

/**
 * Draw a livery's pattern on a car body. Called by the renderer after the
 * body shell is painted: `w`/`h` are the car's screen size, the origin is
 * the car's centre-bottom. Only the rear face is visible, so patterns are
 * drawn on the rear deck, the spoiler and the bumper.
 */
export function drawLiveryPattern(ctx, livery, w, h) {
  const pattern = livery.pattern;
  const accent = livery.accent;
  if (pattern === 'stripe') {
    // Centre stripe over the roof and down the rear deck.
    ctx.fillStyle = accent;
    ctx.fillRect(-w * 0.07, -h * 0.98, w * 0.14, h * 0.55);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-w * 0.07, -h * 0.98, w * 0.03, h * 0.55);
  } else if (pattern === 'flame') {
    // Gold flame flick across the lower rear quarters.
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-w * 0.46, -h * 0.10);
    ctx.quadraticCurveTo(-w * 0.30, -h * 0.34, -w * 0.12, -h * 0.16);
    ctx.quadraticCurveTo(-w * 0.22, -h * 0.05, -w * 0.10, -h * 0.02);
    ctx.quadraticCurveTo(-w * 0.28, -h * 0.06, -w * 0.46, -h * 0.10);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.46, -h * 0.10);
    ctx.quadraticCurveTo(w * 0.30, -h * 0.34, w * 0.12, -h * 0.16);
    ctx.quadraticCurveTo(w * 0.22, -h * 0.05, w * 0.10, -h * 0.02);
    ctx.quadraticCurveTo(w * 0.28, -h * 0.06, w * 0.46, -h * 0.10);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'check') {
    // Checkered band across the rear deck.
    const cols = 8;
    const bw = (w * 0.84) / cols;
    for (let i = 0; i < cols; i++) {
      ctx.fillStyle = i % 2 === 0 ? accent : '#111111';
      ctx.fillRect(-w * 0.42 + i * bw, -h * 0.46, bw, h * 0.10);
    }
  } else if (pattern === 'fade') {
    // Dark fade at the skirt.
    const g = ctx.createLinearGradient(0, -h * 0.3, 0, h * 0.08);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(-w * 0.46, -h * 0.3, w * 0.92, h * 0.38);
  }
  // Number roundel on the rear window corner (all liveries).
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(w * 0.30, -h * 0.68, h * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = '700 ' + Math.max(8, Math.round(h * 0.11)) + 'px MonsoonSans, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(livery.number, w * 0.30, -h * 0.64);
}
