// ============================================================================
// MONSOON GP — render.js
// The pseudo-3D renderer. This is where the "visual world" fix lives:
//   * a living sky — moving clouds, lightning flashes, dusk-to-storm gradient
//   * a Jakarta skyline per GP, windows lit, drawn with parallax
//   * wet asphalt — puddles that mirror the sky and the headlights
//   * a headlight beam cone, car shadows, spray behind every car
//   * real car sprites — drawn bodies with glass, lights and spoilers,
//     not flat polygons
//   * landmarks as named silhouettes (Monas, GBK, pinisi masts, ...)
// The road itself is the classic segment-projection racer: each segment is
// projected from world space to screen space, then drawn back to front.
// ============================================================================

import {
  VIEW_W, VIEW_H, CAMERA_HEIGHT, CAMERA_DEPTH, DRAW_DISTANCE,
  SEGMENT_LENGTH, ROAD_WIDTH, RUMBLE_LENGTH, PLAYER_Z,
} from './config.js';
import { clamp, lerp, rngFrom } from './rng.js';
import { skyColors } from './weather.js';
import { drawLiveryPattern } from './liveries.js';

// ---------------------------------------------------------------------------
// Small canvas helpers
// ---------------------------------------------------------------------------

export function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function poly(ctx, points, fill) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
}

/** Exponential fog factor for a segment at camera depth z.
 *  fogDensity ~0.7 (drizzle) .. 1.4 (monsoon): 1 at the camera, fading to
 *  near 0 at the draw distance. A quadratic falloff keeps the near road
 *  crisp while the far road dissolves into the rain. */
export function fogFactor(z, fogDensity) {
  const d = 15000 / Math.max(0.3, fogDensity);
  const t = z / d;
  return 1 / (1 + t * t);
}

function shade(hex, f) {
  // Darken/lighten a #rrggbb colour by factor f (0..1.6).
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

function mixHex(a, b, t) {
  const na = parseInt(a.slice(1), 16);
  const nb = parseInt(b.slice(1), 16);
  const r = Math.round(lerp((na >> 16) & 255, (nb >> 16) & 255, t));
  const g = Math.round(lerp((na >> 8) & 255, (nb >> 8) & 255, t));
  const bl = Math.round(lerp(na & 255, nb & 255, t));
  return 'rgb(' + r + ',' + g + ',' + bl + ')';
}

// ---------------------------------------------------------------------------
// Projection
// ---------------------------------------------------------------------------

export function projectPoint(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(width / 2 + p.screen.scale * p.camera.x * (width / 2));
  p.screen.y = Math.round(height / 2 - p.screen.scale * p.camera.y * (height / 2));
  p.screen.w = Math.round(p.screen.scale * ROAD_WIDTH * (width / 2));
}

// ---------------------------------------------------------------------------
// Sky: gradient, sun/moon glow, moving clouds, lightning wash
// ---------------------------------------------------------------------------

const CLOUDS = [];
for (let i = 0; i < 26; i++) {
  const rng = rngFrom('cloud:' + i);
  CLOUDS.push({
    x: rng(), y: 0.04 + rng() * 0.24, w: 0.10 + rng() * 0.22, h: 0.02 + rng() * 0.035,
    speed: 0.004 + rng() * 0.010, alpha: 0.10 + rng() * 0.16, dark: rng() < 0.6,
  });
}

export function renderSky(ctx, weather, time, horizonY) {
  const [top, mid, bot] = skyColors(weather);
  const g = ctx.createLinearGradient(0, 0, 0, horizonY + 40);
  g.addColorStop(0, top);
  g.addColorStop(0.55, mid);
  g.addColorStop(1, bot);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, horizonY + 40);

  // Low sun glow on the horizon — the last light before the storm eats it.
  // It fades as the rain level rises: in a level 4 storm there is no sun.
  const sunVis = 1 - (weather.level / 3) * 0.85;
  const sunX = VIEW_W * 0.68;
  const sunY = horizonY - 26;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255, 176, 92, ' + (0.55 * sunVis).toFixed(2) + ')');
  glow.addColorStop(0.4, 'rgba(255, 120, 70, ' + (0.22 * sunVis).toFixed(2) + ')');
  glow.addColorStop(1, 'rgba(255, 120, 70, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = 'rgba(255, 214, 150, ' + (0.85 * sunVis).toFixed(2) + ')';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 17, 0, Math.PI * 2);
  ctx.fill();

  // Moving clouds — dark bellies, lit rims, drifting with the wind.
  for (const c of CLOUDS) {
    const cx = (((c.x + time * c.speed + weather.wind * 0.01) % 1.15) - 0.07) * VIEW_W;
    const cy = c.y * horizonY;
    const cw = c.w * VIEW_W;
    const ch = c.h * horizonY * 2.2;
    ctx.fillStyle = c.dark
      ? 'rgba(12, 14, 30, ' + c.alpha + ')'
      : 'rgba(94, 74, 96, ' + (c.alpha * 0.8) + ')';
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw / 2, ch, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + cw * 0.28, cy + ch * 0.3, cw * 0.32, ch * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Lightning wash over the whole sky.
  if (weather.flash > 0.02) {
    ctx.fillStyle = 'rgba(210, 220, 255, ' + (weather.flash * 0.28).toFixed(3) + ')';
    ctx.fillRect(0, 0, VIEW_W, horizonY + 40);
  }
}

// ---------------------------------------------------------------------------
// Skyline: one silhouette set per GP, windows lit, parallax by player x.
// Buildings are drawn from a seeded list so each GP's horizon is distinct.
// ---------------------------------------------------------------------------

function skylineBuildings(kind) {
  // Returns an array of {x (0..1 across the screen), w, h, lit (0..1)}.
  const rng = rngFrom('skyline:' + kind);
  const out = [];
  let x = -0.05;
  while (x < 1.05) {
    const w = 0.03 + rng() * 0.07;
    let h = 0.10 + rng() * 0.22;
    if (kind === 'monas' && x > 0.42 && x < 0.58) {
      out.push({ x, w: 0.035, h: 0.42, kind: 'monas', lit: 1 });
      x += 0.06;
      continue;
    }
    if (kind === 'gbk' && x > 0.15 && x < 0.4) {
      out.push({ x, w: 0.24, h: 0.14, kind: 'stadium', lit: 0.9 });
      x += 0.26;
      continue;
    }
    if (kind === 'harbour' && rng() < 0.3) {
      out.push({ x, w: 0.02, h: 0.30 + rng() * 0.12, kind: 'crane', lit: 0.7 });
      x += 0.045;
      continue;
    }
    if (kind === 'towers') h = 0.20 + rng() * 0.24;
    if (kind === 'hi') h = 0.14 + rng() * 0.26;
    out.push({ x, w, h, kind: 'tower', lit: 0.35 + rng() * 0.65 });
    x += w + 0.004 + rng() * 0.012;
  }
  return out;
}

const SKYLINE_CACHE = {};

export function renderSkyline(ctx, gp, horizonY, playerX, time, flash) {
  const kind = gp.skyline;
  if (!SKYLINE_CACHE[kind]) SKYLINE_CACHE[kind] = skylineBuildings(kind);
  const buildings = SKYLINE_CACHE[kind];
  const parallax = playerX * 14 + Math.sin(time * 0.05) * 2;
  const baseY = horizonY;
  for (const b of buildings) {
    const bx = b.x * VIEW_W - parallax * (0.4 + b.h);
    const bw = b.w * VIEW_W;
    const bh = b.h * horizonY * 1.9;
    const by = baseY - bh;
    if (b.kind === 'monas') {
      // Monas obelisk + flame.
      ctx.fillStyle = '#0a0d18';
      ctx.fillRect(bx, by, bw, bh);
      ctx.beginPath();
      ctx.moveTo(bx + bw / 2 - 3, by);
      ctx.lineTo(bx + bw / 2 + 3, by);
      ctx.lineTo(bx + bw / 2, by - 14);
      ctx.closePath();
      ctx.fillStyle = '#ffd76a';
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 215, 106, ' + (0.6 + 0.4 * Math.sin(time * 6)) + ')';
      ctx.beginPath();
      ctx.arc(bx + bw / 2, by - 16, 5, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    if (b.kind === 'stadium') {
      // GBK bowl: dark arc + floodlight glow.
      ctx.fillStyle = '#0b0e1a';
      ctx.beginPath();
      ctx.ellipse(bx + bw / 2, baseY, bw / 2, bh * 0.9, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 240, 200, 0.5)';
      ctx.fillRect(bx + bw * 0.1, baseY - bh * 0.55, bw * 0.8, 3);
      continue;
    }
    if (b.kind === 'crane') {
      // Harbour crane: mast + jib + red beacon.
      ctx.fillStyle = '#0a0d18';
      ctx.fillRect(bx + bw / 2 - 2, by, 4, bh);
      ctx.fillRect(bx, by + 6, bw * 3.2, 4);
      ctx.fillStyle = 'rgba(255, 60, 60, ' + (0.5 + 0.5 * Math.sin(time * 3 + bx)) + ')';
      ctx.beginPath();
      ctx.arc(bx + bw / 2, by - 4, 3, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    // Generic tower: dark body, lit windows in a grid.
    ctx.fillStyle = '#0a0d1a';
    ctx.fillRect(bx, by, bw, bh);
    const cols = Math.max(2, Math.floor(bw / 12));
    const rows = Math.max(3, Math.floor(bh / 16));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const lit = ((r * 7 + c * 13 + Math.floor(b.x * 997)) % 10) < b.lit * 8;
        if (!lit) continue;
        const warm = (r + c) % 3 === 0;
        ctx.fillStyle = warm
          ? 'rgba(255, 196, 110, 0.85)'
          : 'rgba(150, 210, 255, 0.75)';
        ctx.fillRect(bx + 4 + c * ((bw - 8) / cols), by + 6 + r * ((bh - 10) / rows), 4, 6);
      }
    }
    // Rooftop beacon on the tallest towers.
    if (bh > horizonY * 0.32) {
      ctx.fillStyle = 'rgba(255, 70, 70, ' + (0.4 + 0.4 * Math.sin(time * 2 + bx)) + ')';
      ctx.fillRect(bx + bw / 2 - 1, by - 4, 3, 3);
    }
  }
  // Lightning lights the skyline edge-on.
  if (flash > 0.02) {
    ctx.fillStyle = 'rgba(200, 210, 255, ' + (flash * 0.10).toFixed(3) + ')';
    ctx.fillRect(0, baseY - 60, VIEW_W, 60);
  }
}

// ---------------------------------------------------------------------------
// Road: one segment as a trapezoid, with rumble strips, lane lines, wet
// sheen, puddle mirrors and the racing-line chevrons. The road is drawn
// back to front; each segment clips the one behind it via maxy.
// ---------------------------------------------------------------------------

const ROAD_LIGHT = '#3d3a4a';
const ROAD_DARK = '#353242';
const RUMBLE_LIGHT = '#c33';
const RUMBLE_DARK = '#eee';
const GRASS_LIGHT = '#1d2b26';
const GRASS_DARK = '#182420';

export function renderSegment(ctx, segment, width, height, opts) {
  const p1 = segment.p1.screen;
  const p2 = segment.p2.screen;
  const alt = Math.floor(segment.index / RUMBLE_LENGTH) % 2 === 0;
  const fog = segment.fog;

  // Grass / ground.
  ctx.fillStyle = alt ? GRASS_LIGHT : GRASS_DARK;
  ctx.fillRect(0, p2.y, width, p1.y - p2.y);

  // Road trapezoid.
  const x1 = p1.x - p1.w;
  const x2 = p1.x + p1.w;
  const x3 = p2.x + p2.w;
  const x4 = p2.x - p2.w;
  poly(ctx, [[x1, p1.y], [x2, p1.y], [x3, p2.y], [x4, p2.y]], alt ? ROAD_LIGHT : ROAD_DARK);

  // Wet sheen: a translucent blue-grey wash that catches the sky.
  ctx.fillStyle = 'rgba(120, 150, 210, ' + (0.05 + opts.wet * 0.10).toFixed(3) + ')';
  poly(ctx, [[x1, p1.y], [x2, p1.y], [x3, p2.y], [x4, p2.y]]);

  // Rumble strips.
  const r1 = p1.w * 1.18;
  const r2 = p2.w * 1.18;
  ctx.fillStyle = alt ? RUMBLE_LIGHT : RUMBLE_DARK;
  poly(ctx, [[p1.x - p1.w - r1 * 0.06, p1.y], [p1.x - p1.w, p1.y], [p2.x - p2.w, p2.y], [p2.x - p2.w - r2 * 0.06, p2.y]]);
  poly(ctx, [[p1.x + p1.w, p1.y], [p1.x + p1.w + r1 * 0.06, p1.y], [p2.x + p2.w + r2 * 0.06, p2.y], [p2.x + p2.w, p2.y]]);

  // Lane markers.
  if (Math.floor(segment.index / RUMBLE_LENGTH) % 2 === 0) {
    const laneW = p1.w * 0.02;
    const laneW2 = p2.w * 0.02;
    ctx.fillStyle = 'rgba(230, 230, 200, 0.75)';
    for (const lx of [-0.33, 0.33]) {
      poly(ctx, [
        [p1.x + p1.w * lx - laneW, p1.y],
        [p1.x + p1.w * lx + laneW, p1.y],
        [p2.x + p2.w * lx + laneW2, p2.y],
        [p2.x + p2.w * lx - laneW2, p2.y],
      ]);
    }
  }

  // Racing-line chevrons (green) on approach to corners.
  if (segment.chevron) {
    const cx = p1.x + p1.w * segment.chevronX;
    const cy = p1.y - (p1.y - p2.y) * 0.5;
    const s = Math.max(3, p1.w * 0.05);
    ctx.fillStyle = 'rgba(74, 222, 128, 0.9)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - s);
    ctx.lineTo(cx + s, cy + s * 0.6);
    ctx.lineTo(cx - s, cy + s * 0.6);
    ctx.closePath();
    ctx.fill();
  }

  // Puddles: dark mirror patches that reflect the sky + headlights.
  if (segment.puddle > 0.22) {
    const pw = p1.w * 0.55 * segment.puddle;
    const px = p1.x + p1.w * 0.42 * segment.puddleSide;
    const py = p1.y - (p1.y - p2.y) * 0.45;
    const pr = Math.max(2, p1.w * 0.10 * segment.puddle);
    const pg = ctx.createRadialGradient(px, py, 1, px, py, pr * 2.2);
    pg.addColorStop(0, 'rgba(150, 180, 235, ' + (0.35 + segment.puddle * 0.25).toFixed(2) + ')');
    pg.addColorStop(0.6, 'rgba(90, 120, 190, 0.22)');
    pg.addColorStop(1, 'rgba(90, 120, 190, 0)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.ellipse(px, py, pw, pr, 0, 0, Math.PI * 2);
    ctx.fill();
    // A glint line across the puddle — the headlight reflection.
    ctx.fillStyle = 'rgba(255, 240, 190, ' + (0.25 + segment.puddle * 0.3).toFixed(2) + ')';
    ctx.fillRect(px - pw * 0.4, py - 1, pw * 0.8, 2);
  }

  // Start/finish: checkered band across the road.
  if (segment.isFinish) {
    const cols = 10;
    for (let c = 0; c < cols; c++) {
      const t0 = c / cols;
      const t1 = (c + 1) / cols;
      const ax = lerp(x1, x2, t0);
      const bx = lerp(x1, x2, t1);
      const ax2 = lerp(x4, x3, t0);
      const bx2 = lerp(x4, x3, t1);
      ctx.fillStyle = c % 2 === 0 ? '#f5f5f5' : '#111';
      poly(ctx, [[ax, p1.y], [bx, p1.y], [bx2, p2.y], [ax2, p2.y]]);
    }
    // FINISH gantry text on the near edge.
    if (segment.index % 2 === 0) {
      ctx.fillStyle = '#f5f5f5';
      ctx.font = '700 ' + Math.max(11, Math.round(p1.w * 0.09)) + 'px MonsoonSans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FINISH', p1.x, p1.y - Math.max(6, p1.w * 0.05));
    }
  }

  // Pit lane entry: amber chevrons on the right shoulder.
  if (segment.isPit) {
    ctx.fillStyle = 'rgba(255, 180, 0, 0.85)';
    const px = p1.x + p1.w * 0.92;
    ctx.beginPath();
    ctx.moveTo(px, p1.y - 8);
    ctx.lineTo(px + 10, p1.y);
    ctx.lineTo(px, p1.y + 2);
    ctx.closePath();
    ctx.fill();
  }

  // Fog wash for this segment (near segments stay clear).
  if (fog < 1) {
    ctx.fillStyle = 'rgba(28, 34, 52, ' + ((1 - fog) * 0.85).toFixed(3) + ')';
    ctx.fillRect(0, p2.y, width, p1.y - p2.y);
  }
}

// ---------------------------------------------------------------------------
// Sprites: roadside props + landmarks. Each sprite is drawn at its
// projected scale; far sprites are skipped when they are sub-pixel.
// ---------------------------------------------------------------------------

export function renderSprite(ctx, sprite, scale, destX, destY, clipY, opts) {
  if (scale < 0.02) return;
  const kind = sprite.kind;
  // Clip to above the nearer road's crest so hills hide the sprite base.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, VIEW_W, clipY);
  ctx.clip();
  if (kind.startsWith('landmark:')) {
    renderLandmark(ctx, sprite, scale, destX, destY, clipY, opts);
    ctx.restore();
    return;
  }
  switch (kind) {
    case 'lamp': drawLamp(ctx, destX, destY, scale, opts); break;
    case 'barrier': drawBarrier(ctx, destX, destY, scale); break;
    case 'billboard': drawBillboard(ctx, destX, destY, scale, sprite.text, opts); break;
    case 'tree': drawTree(ctx, destX, destY, scale); break;
    case 'crowd': drawCrowd(ctx, destX, destY, scale, opts.time); break;
    default: break;
  }
  ctx.restore();
}

function drawLamp(ctx, x, y, s, opts) {
  const h = 130 * s;
  const w = 4 * s;
  ctx.strokeStyle = '#1a1d29';
  ctx.lineWidth = Math.max(1, w);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.lineTo(x + 26 * s, y - h);
  ctx.stroke();
  // Lamp head glow.
  const gx = x + 26 * s;
  const gy = y - h;
  const glow = ctx.createRadialGradient(gx, gy, 1, gx, gy, 46 * s);
  glow.addColorStop(0, 'rgba(255, 210, 130, 0.75)');
  glow.addColorStop(1, 'rgba(255, 210, 130, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(gx - 46 * s, gy - 46 * s, 92 * s, 92 * s);
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath();
  ctx.arc(gx, gy, 3.5 * s, 0, Math.PI * 2);
  ctx.fill();
  // Pool of light on the wet road.
  ctx.fillStyle = 'rgba(255, 210, 130, ' + (0.10 + (opts ? opts.wet * 0.08 : 0)).toFixed(2) + ')';
  ctx.beginPath();
  ctx.ellipse(gx, y + 2, 40 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBarrier(ctx, x, y, s) {
  const w = 90 * s;
  const h = 14 * s;
  ctx.fillStyle = '#8a2f2f';
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = '#e8e8e8';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(x - w / 2 + (i * w) / 5 + 2, y - h, w / 10, h);
  }
  ctx.fillStyle = '#222';
  ctx.fillRect(x - w / 2 + 4, y - h - 2, 3, h + 2);
  ctx.fillRect(x + w / 2 - 7, y - h - 2, 3, h + 2);
}

function drawBillboard(ctx, x, y, s, text, opts) {
  const w = 190 * s;
  const h = 64 * s;
  ctx.fillStyle = '#14161f';
  ctx.fillRect(x - 5 * s, y - h - 60 * s, 10 * s, 60 * s);
  ctx.fillStyle = '#0d0f16';
  ctx.fillRect(x - w / 2, y - h - 60 * s, w, h);
  ctx.strokeStyle = '#2c3145';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - w / 2, y - h - 60 * s, w, h);
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 ' + Math.max(8, Math.round(17 * s)) + 'px MonsoonSans, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text || 'MONSOON GP', x, y - h / 2 - 52 * s);
  ctx.fillStyle = 'rgba(255, 209, 102, 0.9)';
  ctx.fillRect(x - w / 2, y - 60 * s - 4, w, 3);
}

function drawTree(ctx, x, y, s) {
  const h = 90 * s;
  ctx.fillStyle = '#10160f';
  ctx.fillRect(x - 2 * s, y - h * 0.35, 4 * s, h * 0.35);
  ctx.fillStyle = '#16281a';
  ctx.beginPath();
  ctx.arc(x, y - h * 0.6, 26 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1d3a22';
  ctx.beginPath();
  ctx.arc(x - 12 * s, y - h * 0.45, 16 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrowd(ctx, x, y, s, time) {
  const n = 7;
  for (let i = 0; i < n; i++) {
    const px = x + (i - n / 2) * 12 * s;
    const bounce = Math.sin(time * 5 + i * 1.7) * 2 * s;
    const hue = (i * 47) % 360;
    ctx.fillStyle = 'hsl(' + hue + ', 60%, 55%)';
    ctx.beginPath();
    ctx.arc(px, y - 16 * s + bounce, 4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(px - 3 * s, y - 12 * s + bounce, 6 * s, 12 * s);
  }
  // A camera flash every now and then.
  if (Math.sin(time * 0.7 + x) > 0.96) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(x, y - 24 * s, 4 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// Landmarks: named silhouettes. Each kind has its own drawer so the track
// never shows a generic block where a Jakarta landmark should be.
// ---------------------------------------------------------------------------

export function renderLandmark(ctx, sprite, scale, destX, destY, clipY, opts) {
  const lm = sprite.landmark;
  const kind = lm.kind;
  const s = scale * sprite.scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, VIEW_W, clipY);
  ctx.clip();
  switch (kind) {
    case 'monas': drawMonas(ctx, destX, destY, s, opts); break;
    case 'fountain': drawFountain(ctx, destX, destY, s, opts); break;
    case 'cloverleaf': drawCloverleaf(ctx, destX, destY, s); break;
    case 'tower46': drawTower46(ctx, destX, destY, s); break;
    case 'tower': drawTower(ctx, destX, destY, s); break;
    case 'district': drawDistrict(ctx, destX, destY, s); break;
    case 'mall': drawMall(ctx, destX, destY, s); break;
    case 'hotel': drawHotel(ctx, destX, destY, s); break;
    case 'statue': drawStatue(ctx, destX, destY, s); break;
    case 'tunnel': drawTunnel(ctx, destX, destY, s); break;
    case 'embassy': drawEmbassy(ctx, destX, destY, s); break;
    case 'stadium': drawStadium(ctx, destX, destY, s, opts); break;
    case 'flyover': drawFlyover(ctx, destX, destY, s); break;
    case 'dome': drawDome(ctx, destX, destY, s); break;
    case 'colonial': drawColonial(ctx, destX, destY, s); break;
    case 'harbour': drawHarbour(ctx, destX, destY, s, opts); break;
    case 'cranes': drawCranes(ctx, destX, destY, s); break;
    default: drawTower(ctx, destX, destY, s); break;
  }
  // Name plate under the landmark, always legible.
  if (s > 0.12) {
    ctx.font = '700 ' + Math.max(10, Math.round(13 * s)) + 'px MonsoonSans, sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(lm.name).width;
    ctx.fillStyle = 'rgba(5, 8, 16, 0.72)';
    rr(ctx, destX - tw / 2 - 7, destY - 4, tw + 14, 20, 4);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillText(lm.name, destX, destY + 11);
  }
  ctx.restore();
}

function drawMonas(ctx, x, y, s, opts) {
  const w = 26 * s;
  const h = 300 * s;
  ctx.fillStyle = '#0b0e1a';
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = '#10142a';
  ctx.fillRect(x - w, y - 40 * s, w * 2, 40 * s);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(x - 6 * s, y - h);
  ctx.lineTo(x + 6 * s, y - h);
  ctx.lineTo(x, y - h - 22 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 215, 106, ' + (0.55 + 0.35 * Math.sin((opts ? opts.time : 0) * 5)) + ')';
  ctx.beginPath();
  ctx.arc(x, y - h - 24 * s, 7 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawFountain(ctx, x, y, s, opts) {
  const w = 120 * s;
  ctx.fillStyle = '#0d1220';
  ctx.beginPath();
  ctx.ellipse(x, y - 4, w / 2, 10 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  const t = opts ? opts.time : 0;
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.35;
    const len = (46 + Math.sin(t * 3 + i) * 8) * s;
    ctx.strokeStyle = 'rgba(140, 200, 255, 0.7)';
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.beginPath();
    ctx.moveTo(x, y - 8 * s);
    ctx.lineTo(x + Math.cos(a) * len, y - 8 * s + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(x, y - 52 * s, 8 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawCloverleaf(ctx, x, y, s) {
  ctx.strokeStyle = '#141828';
  ctx.lineWidth = 10 * s;
  ctx.beginPath();
  ctx.arc(x - 30 * s, y - 40 * s, 34 * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + 30 * s, y - 40 * s, 34 * s, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 210, 120, 0.8)';
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.arc(x - 30 * s, y - 40 * s, 34 * s, -0.6, 1.2);
  ctx.stroke();
}

function drawTower46(ctx, x, y, s) {
  const w = 34 * s;
  const h = 320 * s;
  ctx.fillStyle = '#0a0d1a';
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.lineTo(x - w / 2 + 4 * s, y - h);
  ctx.lineTo(x + w / 2 - 4 * s, y - h);
  ctx.lineTo(x + w / 2, y);
  ctx.closePath();
  ctx.fill();
  for (let r = 0; r < 14; r++) {
    for (let c = 0; c < 3; c++) {
      if ((r * 3 + c) % 4 === 0) continue;
      ctx.fillStyle = 'rgba(255, 196, 110, 0.8)';
      ctx.fillRect(x - w / 2 + 6 * s + c * 9 * s, y - h + 10 * s + r * 20 * s, 4 * s, 7 * s);
    }
  }
}

function drawTower(ctx, x, y, s) {
  const w = 56 * s;
  const h = 200 * s;
  ctx.fillStyle = '#0a0d1a';
  ctx.fillRect(x - w / 2, y - h, w, h);
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 5; c++) {
      if ((r * 5 + c * 3) % 5 === 0) continue;
      ctx.fillStyle = (r + c) % 3 === 0 ? 'rgba(255,196,110,0.75)' : 'rgba(150,210,255,0.65)';
      ctx.fillRect(x - w / 2 + 5 * s + c * 10 * s, y - h + 8 * s + r * 18 * s, 5 * s, 8 * s);
    }
  }
}

function drawDistrict(ctx, x, y, s) {
  for (let i = -2; i <= 2; i++) {
    const w = 40 * s;
    const h = (120 + Math.abs(i) * -18 + 60) * s;
    ctx.fillStyle = '#0a0d1a';
    ctx.fillRect(x + i * 46 * s - w / 2, y - h, w, h);
    ctx.fillStyle = 'rgba(255,196,110,0.6)';
    for (let r = 0; r < 6; r++) {
      ctx.fillRect(x + i * 46 * s - w / 2 + 5 * s, y - h + 8 * s + r * 16 * s, w - 10 * s, 3 * s);
    }
  }
}

function drawMall(ctx, x, y, s) {
  const w = 150 * s;
  const h = 70 * s;
  ctx.fillStyle = '#101322';
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = 'rgba(255, 180, 90, 0.85)';
  ctx.fillRect(x - w / 2 + 8 * s, y - h + 10 * s, w - 16 * s, 26 * s);
  ctx.fillStyle = '#0d0f16';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(x - w / 2 + 12 * s + i * 22 * s, y - 26 * s, 14 * s, 26 * s);
  }
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 ' + Math.max(8, Math.round(12 * s)) + 'px MonsoonSans, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MALL', x, y - h + 26 * s);
}

function drawHotel(ctx, x, y, s) {
  const w = 130 * s;
  const h = 150 * s;
  ctx.fillStyle = '#0d1020';
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = '#141828';
  ctx.fillRect(x - w / 2 - 10 * s, y - h - 14 * s, w + 20 * s, 14 * s);
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 6; c++) {
      ctx.fillStyle = 'rgba(255, 210, 140, 0.8)';
      ctx.fillRect(x - w / 2 + 8 * s + c * 19 * s, y - h + 10 * s + r * 19 * s, 8 * s, 10 * s);
    }
  }
  ctx.fillStyle = 'rgba(255, 210, 140, 0.9)';
  ctx.fillRect(x - w / 2, y - 8 * s, w, 8 * s);
}

function drawStatue(ctx, x, y, s) {
  ctx.fillStyle = '#0b0e1a';
  ctx.fillRect(x - 14 * s, y - 30 * s, 28 * s, 30 * s);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(x, y - 44 * s, 7 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 3 * s, y - 44 * s, 6 * s, 18 * s);
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(x + 4 * s, y - 40 * s);
  ctx.lineTo(x + 22 * s, y - 58 * s);
  ctx.stroke();
}

function drawTunnel(ctx, x, y, s) {
  ctx.fillStyle = '#0a0c14';
  ctx.beginPath();
  ctx.moveTo(x - 90 * s, y);
  ctx.lineTo(x - 90 * s, y - 60 * s);
  ctx.quadraticCurveTo(x, y - 110 * s, x + 90 * s, y - 60 * s);
  ctx.lineTo(x + 90 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#05060a';
  ctx.beginPath();
  ctx.moveTo(x - 60 * s, y);
  ctx.lineTo(x - 60 * s, y - 44 * s);
  ctx.quadraticCurveTo(x, y - 76 * s, x + 60 * s, y - 44 * s);
  ctx.lineTo(x + 60 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 220, 150, 0.9)';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(x + i * 26 * s, y - 66 * s, 3 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEmbassy(ctx, x, y, s) {
  const w = 120 * s;
  const h = 60 * s;
  ctx.fillStyle = '#10131f';
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = '#c33';
  ctx.fillRect(x - 1 * s, y - h - 44 * s, 2 * s, 44 * s);
  ctx.fillStyle = '#e33';
  ctx.beginPath();
  ctx.moveTo(x + 1 * s, y - h - 44 * s);
  ctx.lineTo(x + 22 * s, y - h - 36 * s);
  ctx.lineTo(x + 1 * s, y - h - 28 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 210, 140, 0.8)';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(x - w / 2 + 10 * s + i * 22 * s, y - h + 10 * s, 12 * s, 16 * s);
  }
}

function drawStadium(ctx, x, y, s, opts) {
  const w = 260 * s;
  const h = 90 * s;
  ctx.fillStyle = '#0b0e1a';
  ctx.beginPath();
  ctx.ellipse(x, y, w / 2, h, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#10142a';
  ctx.beginPath();
  ctx.ellipse(x, y - 6 * s, w / 2 - 14 * s, h - 18 * s, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 240, 200, 0.55)';
  ctx.fillRect(x - w / 2 + 10 * s, y - h + 8 * s, w - 20 * s, 4);
  const t = opts ? opts.time : 0;
  ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.5 + 0.4 * Math.sin(t * 7)) + ')';
  ctx.beginPath();
  ctx.arc(x - w / 2 - 8 * s, y - h - 10 * s, 5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + w / 2 + 8 * s, y - h - 10 * s, 5 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawFlyover(ctx, x, y, s) {
  ctx.fillStyle = '#0b0e1a';
  ctx.fillRect(x - 110 * s, y - 26 * s, 220 * s, 12 * s);
  for (let i = -2; i <= 2; i++) {
    ctx.fillRect(x + i * 44 * s - 4 * s, y - 26 * s, 8 * s, 26 * s);
  }
  ctx.fillStyle = 'rgba(255, 210, 130, 0.85)';
  for (let i = -2; i <= 2; i++) {
    ctx.fillRect(x + i * 44 * s - 1 * s, y - 30 * s, 2 * s, 4 * s);
  }
}

function drawDome(ctx, x, y, s) {
  ctx.fillStyle = '#10131f';
  ctx.fillRect(x - 70 * s, y - 40 * s, 140 * s, 40 * s);
  ctx.fillStyle = '#1d5c3f';
  ctx.beginPath();
  ctx.arc(x, y - 40 * s, 52 * s, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(x, y - 96 * s, 4 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 210, 140, 0.8)';
  for (let i = -3; i <= 3; i++) {
    ctx.fillRect(x + i * 18 * s - 4 * s, y - 30 * s, 8 * s, 14 * s);
  }
}

function drawColonial(ctx, x, y, s) {
  const w = 130 * s;
  const h = 80 * s;
  ctx.fillStyle = '#12141d';
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillStyle = '#1a1d2a';
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - h);
  ctx.lineTo(x, y - h - 26 * s);
  ctx.lineTo(x + w / 2, y - h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 210, 140, 0.8)';
  for (let i = -2; i <= 2; i++) {
    ctx.fillRect(x + i * 24 * s - 5 * s, y - h + 14 * s, 10 * s, 20 * s);
    ctx.fillRect(x + i * 24 * s - 5 * s, y - 34 * s, 10 * s, 20 * s);
  }
}

function drawHarbour(ctx, x, y, s, opts) {
  const t = opts ? opts.time : 0;
  // Pinisi schooner: hull + two masts, swaying.
  const sway = Math.sin(t * 0.8) * 2 * s;
  ctx.fillStyle = '#0b0e18';
  ctx.beginPath();
  ctx.moveTo(x - 70 * s, y - 20 * s);
  ctx.lineTo(x + 70 * s, y - 20 * s);
  ctx.lineTo(x + 50 * s, y);
  ctx.lineTo(x - 50 * s, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#0b0e18';
  ctx.lineWidth = 4 * s;
  ctx.beginPath();
  ctx.moveTo(x - 26 * s, y - 20 * s);
  ctx.lineTo(x - 26 * s + sway, y - 110 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 24 * s, y - 20 * s);
  ctx.lineTo(x + 24 * s - sway, y - 96 * s);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 210, 130, 0.9)';
  ctx.beginPath();
  ctx.arc(x - 26 * s + sway, y - 114 * s, 3 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 24 * s - sway, y - 100 * s, 3 * s, 0, Math.PI * 2);
  ctx.fill();
  // Water shimmer at the hull.
  ctx.fillStyle = 'rgba(140, 180, 235, 0.35)';
  ctx.fillRect(x - 70 * s, y - 2, 140 * s, 2);
}

function drawCranes(ctx, x, y, s) {
  for (let i = -1; i <= 1; i++) {
    const cx = x + i * 70 * s;
    ctx.fillStyle = '#0b0e18';
    ctx.fillRect(cx - 3 * s, y - 150 * s, 6 * s, 150 * s);
    ctx.fillRect(cx - 3 * s, y - 150 * s, 90 * s, 5 * s);
    ctx.strokeStyle = '#0b0e18';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(cx + 86 * s, y - 148 * s);
    ctx.lineTo(cx, y - 60 * s);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 60, 60, 0.9)';
    ctx.beginPath();
    ctx.arc(cx, y - 154 * s, 3 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// Cars. Rear view, drawn with gradients, glass, spoiler, lights and wheels
// — a car you can recognise, not a flat polygon. The player car is big and
// centred; rivals shrink with distance and show brake lights when slowing.
// ---------------------------------------------------------------------------

export function drawPlayerCar(ctx, x, y, w, color, state) {
  const h = w * 0.52;
  ctx.save();
  ctx.translate(x, y);

  // Shadow on the wet road.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.06, w * 0.52, h * 0.10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Spray behind the car when it is wet and fast.
  if (state.spray > 0.05) {
    const n = Math.floor(state.spray * 26);
    for (let i = 0; i < n; i++) {
      const rng = rngFrom('spray:' + i + ':' + Math.floor(state.time * 20));
      const sx = (rng() - 0.5) * w * 0.9;
      const sy = h * 0.08 + rng() * h * 0.22;
      const sr = (1 + rng() * 3) * (w / 200);
      ctx.fillStyle = 'rgba(180, 200, 235, ' + (0.10 + rng() * 0.22) + ')';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tilt = (state.slide || 0) * 0.06;
  ctx.rotate(tilt);

  // Body: main shell with a vertical gradient (lit top, dark skirt).
  const bodyGrad = ctx.createLinearGradient(0, -h, 0, h * 0.08);
  bodyGrad.addColorStop(0, shade(color, 1.25));
  bodyGrad.addColorStop(0.45, color);
  bodyGrad.addColorStop(1, shade(color, 0.55));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.46, h * 0.02);
  ctx.quadraticCurveTo(-w * 0.5, -h * 0.28, -w * 0.38, -h * 0.52);
  ctx.lineTo(-w * 0.30, -h * 0.86);
  ctx.quadraticCurveTo(0, -h * 0.98, w * 0.30, -h * 0.86);
  ctx.lineTo(w * 0.38, -h * 0.52);
  ctx.quadraticCurveTo(w * 0.5, -h * 0.28, w * 0.46, h * 0.02);
  ctx.lineTo(w * 0.42, h * 0.08);
  ctx.lineTo(-w * 0.42, h * 0.08);
  ctx.closePath();
  ctx.fill();

  // Rear window (glass, rain-streaked).
  const glassGrad = ctx.createLinearGradient(0, -h * 0.86, 0, -h * 0.5);
  glassGrad.addColorStop(0, '#1c2733');
  glassGrad.addColorStop(1, '#0a1018');
  ctx.fillStyle = glassGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.28, -h * 0.84);
  ctx.lineTo(w * 0.28, -h * 0.84);
  ctx.lineTo(w * 0.34, -h * 0.54);
  ctx.lineTo(-w * 0.34, -h * 0.54);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(180, 210, 240, 0.25)';
  ctx.fillRect(-w * 0.10, -h * 0.84, w * 0.03, h * 0.3);
  ctx.fillRect(w * 0.06, -h * 0.84, w * 0.02, h * 0.3);

  // Livery pattern on the rear deck (flame / stripe / check / fade).
  if (state.livery) drawLiveryPattern(ctx, state.livery, w, h);

  // Spoiler.
  ctx.fillStyle = shade(color, 0.7);
  ctx.fillRect(-w * 0.44, -h * 0.62, w * 0.88, h * 0.07);
  ctx.fillStyle = shade(color, 1.1);
  ctx.fillRect(-w * 0.44, -h * 0.62, w * 0.88, h * 0.025);

  // Taillight bar — glowing, brighter when braking.
  const brake = state.braking ? 1 : 0.55;
  const tlGlow = ctx.createLinearGradient(-w * 0.4, 0, w * 0.4, 0);
  tlGlow.addColorStop(0, 'rgba(255, 40, 40, ' + brake + ')');
  tlGlow.addColorStop(0.5, 'rgba(255, 90, 60, ' + brake + ')');
  tlGlow.addColorStop(1, 'rgba(255, 40, 40, ' + brake + ')');
  ctx.fillStyle = tlGlow;
  rr(ctx, -w * 0.40, -h * 0.30, w * 0.80, h * 0.10, h * 0.04);
  ctx.fill();
  if (state.braking) {
    const bg = ctx.createRadialGradient(0, -h * 0.25, 2, 0, -h * 0.25, w * 0.5);
    bg.addColorStop(0, 'rgba(255, 60, 60, 0.35)');
    bg.addColorStop(1, 'rgba(255, 60, 60, 0)');
    ctx.fillStyle = bg;
    ctx.fillRect(-w * 0.55, -h * 0.8, w * 1.1, h * 1.1);
  }

  // Rear bumper + diffuser + exhausts.
  ctx.fillStyle = shade(color, 0.45);
  ctx.fillRect(-w * 0.42, -h * 0.08, w * 0.84, h * 0.16);
  ctx.fillStyle = '#111';
  ctx.fillRect(-w * 0.30, -h * 0.02, w * 0.14, h * 0.05);
  ctx.fillRect(w * 0.16, -h * 0.02, w * 0.14, h * 0.05);
  ctx.fillStyle = '#888';
  ctx.beginPath();
  ctx.arc(-w * 0.20, h * 0.02, h * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(w * 0.20, h * 0.02, h * 0.045, 0, Math.PI * 2);
  ctx.fill();

  // Nitro flame when boosting.
  if (state.nitro) {
    const fl = h * (0.25 + Math.sin(state.time * 40) * 0.08);
    const fg = ctx.createLinearGradient(0, h * 0.05, 0, h * 0.05 + fl);
    fg.addColorStop(0, 'rgba(120, 200, 255, 0.9)');
    fg.addColorStop(0.5, 'rgba(80, 140, 255, 0.6)');
    fg.addColorStop(1, 'rgba(80, 140, 255, 0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-w * 0.24, h * 0.04);
    ctx.lineTo(-w * 0.16, h * 0.04 + fl);
    ctx.lineTo(-w * 0.12, h * 0.04);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.12, h * 0.04);
    ctx.lineTo(w * 0.16, h * 0.04 + fl);
    ctx.lineTo(w * 0.24, h * 0.04);
    ctx.closePath();
    ctx.fill();
  }

  // Wheels.
  ctx.fillStyle = '#0a0a0a';
  rr(ctx, -w * 0.50, -h * 0.06, w * 0.09, h * 0.22, 3);
  ctx.fill();
  rr(ctx, w * 0.41, -h * 0.06, w * 0.09, h * 0.22, 3);
  ctx.fill();

  // Number plate.
  ctx.fillStyle = '#f2f2f2';
  rr(ctx, -w * 0.09, -h * 0.16, w * 0.18, h * 0.09, 2);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = '700 ' + Math.max(9, Math.round(h * 0.075)) + 'px MonsoonSans, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('07', 0, -h * 0.085);

  ctx.restore();
}

export function drawRivalCar(ctx, x, y, w, color, opts) {
  const h = w * 0.52;
  ctx.save();
  ctx.translate(x, y);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.ellipse(0, h * 0.06, w * 0.5, h * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  const bodyGrad = ctx.createLinearGradient(0, -h, 0, h * 0.08);
  bodyGrad.addColorStop(0, shade(color, 1.2));
  bodyGrad.addColorStop(0.5, color);
  bodyGrad.addColorStop(1, shade(color, 0.55));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.46, h * 0.02);
  ctx.quadraticCurveTo(-w * 0.5, -h * 0.28, -w * 0.38, -h * 0.52);
  ctx.lineTo(-w * 0.30, -h * 0.84);
  ctx.quadraticCurveTo(0, -h * 0.96, w * 0.30, -h * 0.84);
  ctx.lineTo(w * 0.38, -h * 0.52);
  ctx.quadraticCurveTo(w * 0.5, -h * 0.28, w * 0.46, h * 0.02);
  ctx.closePath();
  ctx.fill();
  // Glass.
  ctx.fillStyle = '#0d141f';
  ctx.beginPath();
  ctx.moveTo(-w * 0.27, -h * 0.82);
  ctx.lineTo(w * 0.27, -h * 0.82);
  ctx.lineTo(w * 0.33, -h * 0.54);
  ctx.lineTo(-w * 0.33, -h * 0.54);
  ctx.closePath();
  ctx.fill();
  // Livery pattern on the rear deck.
  if (opts.livery) drawLiveryPattern(ctx, opts.livery, w, h);
  // Spoiler.
  ctx.fillStyle = shade(color, 0.7);
  ctx.fillRect(-w * 0.43, -h * 0.60, w * 0.86, h * 0.06);
  // Taillights (bright when braking).
  const brake = opts.braking ? 1 : 0.5;
  ctx.fillStyle = 'rgba(255, 45, 45, ' + brake + ')';
  rr(ctx, -w * 0.40, -h * 0.30, w * 0.80, h * 0.09, h * 0.04);
  ctx.fill();
  // Driver name tag above the car (readable at a glance).
  if (opts.name && w > 60) {
    ctx.font = '700 ' + Math.max(10, Math.round(w * 0.11)) + 'px MonsoonSans, sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(opts.name).width;
    ctx.fillStyle = 'rgba(5, 8, 16, 0.75)';
    rr(ctx, -tw / 2 - 6, -h * 1.18, tw + 12, h * 0.20, 4);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(opts.name, 0, -h * 1.02);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Headlight beam: a translucent cone from the player car into the rain.
// ---------------------------------------------------------------------------

export function renderHeadlights(ctx, carX, carY, carW, wet, time) {
  const beamLen = 300;
  const g = ctx.createLinearGradient(0, carY - 40, 0, carY - 40 - beamLen);
  g.addColorStop(0, 'rgba(255, 240, 200, ' + (0.11 + wet * 0.05) + ')');
  g.addColorStop(1, 'rgba(255, 240, 200, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(carX - carW * 0.30, carY - 30);
  ctx.lineTo(carX - carW * 0.68, carY - 40 - beamLen);
  ctx.lineTo(carX + carW * 0.68, carY - 40 - beamLen);
  ctx.lineTo(carX + carW * 0.30, carY - 30);
  ctx.closePath();
  ctx.fill();
}

// ---------------------------------------------------------------------------
// Rain overlay: streaks + splashes on the "lens".
// ---------------------------------------------------------------------------

export function renderRain(ctx, drops, time) {
  ctx.save();
  ctx.lineWidth = 1.2;
  for (const d of drops) {
    ctx.strokeStyle = 'rgba(180, 200, 240, ' + d.alpha.toFixed(2) + ')';
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - 3, d.y + d.len);
    ctx.stroke();
  }
  ctx.restore();
}

export function renderSplashes(ctx, points) {
  for (const p of points) {
    ctx.fillStyle = 'rgba(170, 195, 235, ' + p.alpha.toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------------------
// The road pass: project every visible segment, draw the road, then the
// sprites and cars back to front. Returns the horizon Y for the sky.
// ---------------------------------------------------------------------------

export function renderRoad(ctx, track, player, camera, opts) {
  const width = VIEW_W;
  const height = VIEW_H;
  const n = track.segments.length;
  // The camera z grows without bound across laps; wrap it into one lap so
  // every segment's depth ahead of the camera stays positive and correct.
  const camZ = ((camera.z % track.length) + track.length) % track.length;
  const baseSegment = track.segments[Math.floor(camZ / SEGMENT_LENGTH) % n];
  const basePercent = (camZ % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSegment = track.segments[Math.floor((camZ + PLAYER_Z) / SEGMENT_LENGTH) % n];
  const playerPercent = ((camZ + PLAYER_Z) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerY = playerSegment.y + CAMERA_HEIGHT * 0 + (playerSegment.y - track.segments[(playerSegment.index - 1 + n) % n].y) * playerPercent;

  const horizonY = height / 2;
  let maxy = height;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const drawn = [];

  for (let i = 0; i < DRAW_DISTANCE; i++) {
    const seg = track.segments[(baseSegment.index + i) % n];
    const looped = seg.index < baseSegment.index;
    const zOffset = looped ? track.length : 0;
    seg.looped = looped;
    seg.fog = fogFactor(i * SEGMENT_LENGTH, opts.fogDensity);
    seg.clip = maxy;

    // World positions: x accumulates the curve, y is the hill height.
    // Looped segments (wrapped past the lap line) sit one track length
    // ahead in world space so their depth stays positive.
    seg.p1.world.x = 0;
    seg.p1.world.y = seg.y;
    seg.p1.world.z = seg.z1 + zOffset;
    seg.p2.world.x = 0;
    seg.p2.world.y = track.segments[(seg.index + 1) % n].y;
    seg.p2.world.z = seg.z2 + zOffset;

    projectPoint(seg.p1, camera.x - x, playerY + CAMERA_HEIGHT, camZ, width, height);
    projectPoint(seg.p2, camera.x - x - dx, playerY + CAMERA_HEIGHT, camZ, width, height);

    x += dx;
    dx += seg.curve;

    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) {
      continue;
    }
    // Chevron on the racing line when a corner is coming.
    seg.chevron = Math.abs(seg.curve) > 2.0;
    seg.chevronX = clamp(-seg.curve * 0.16, -0.6, 0.6);
    renderSegment(ctx, seg, width, height, opts);
    maxy = seg.p1.screen.y;
    drawn.push(seg);
  }

  // Sprites + cars, far to near. pxPerUnit converts world units to screen
  // pixels vertically (screen.y uses height/2); horizontally one world
  // unit is scale * width/2 px, which is exactly p1.screen.w / ROAD_WIDTH.
  const cars = opts.cars || [];
  for (let i = drawn.length - 1; i >= 0; i--) {
    const seg = drawn[i];
    const pxPerUnit = seg.p1.screen.scale * (VIEW_H / 2);
    // Roadside sprites.
    for (const sprite of seg.sprites) {
      const spriteX = seg.p1.screen.x + sprite.offset * seg.p1.screen.w;
      const destY = seg.p1.screen.y;
      renderSprite(ctx, sprite, pxPerUnit, spriteX, destY, seg.clip, opts);
    }
    // Cars on this segment.
    for (const car of cars) {
      if (car.segmentIndex !== seg.index) continue;
      if (car.isPlayer) continue; // player car is drawn last, on top
      const carW = seg.p1.screen.scale * 640 * (VIEW_W / 2);
      const carX = seg.p1.screen.x + car.x * seg.p1.screen.w;
      const carY = seg.p1.screen.y;
      // Stash screen geometry back on the car object for spray emission.
      car.screenX = carX;
      car.screenY = carY;
      car.screenW = Math.max(20, carW);
      car.screenH = Math.max(10, carW * 0.52);
      drawRivalCar(ctx, carX, carY, Math.max(20, carW), car.color, {
        name: car.name, braking: car.braking, livery: car.livery,
      });
    }
  }

  return { horizonY, maxy, drawn, playerY };
}

// ---------------------------------------------------------------------------
// Start gantry: the light gantry over the start/finish straight — five red
// lights that go out one by one at the start, plus the checkered arch.
// Drawn as a roadside sprite at the finish segment.
// ---------------------------------------------------------------------------

export function drawStartGantry(ctx, x, y, s, lightsOut, time) {
  const w = 420 * s;
  const h = 150 * s;
  // Posts.
  ctx.fillStyle = '#14161f';
  ctx.fillRect(x - w / 2, y - h, 10 * s, h);
  ctx.fillRect(x + w / 2 - 10 * s, y - h, 10 * s, h);
  // Beam.
  ctx.fillStyle = '#0d0f16';
  ctx.fillRect(x - w / 2, y - h, w, 22 * s);
  ctx.strokeStyle = '#2c3145';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - w / 2, y - h, w, 22 * s);
  // MONSOON GP on the beam.
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 ' + Math.max(8, Math.round(13 * s)) + 'px MonsoonSans, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MONSOON GP', x, y - h + 16 * s);
  // Five start lights.
  for (let i = 0; i < 5; i++) {
    const lx = x - 60 * s + i * 30 * s;
    const ly = y - h + 34 * s;
    const lit = lightsOut > i;
    ctx.fillStyle = lit ? '#ff2d2d' : '#3a0d0d';
    ctx.beginPath();
    ctx.arc(lx, ly, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    if (lit) {
      ctx.fillStyle = 'rgba(255, 45, 45, 0.35)';
      ctx.beginPath();
      ctx.arc(lx, ly, 14 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Checkered strip under the beam.
  const cols = 12;
  for (let c = 0; c < cols; c++) {
    ctx.fillStyle = c % 2 === 0 ? '#f5f5f5' : '#111';
    ctx.fillRect(x - w / 2 + (c * w) / cols, y - h + 48 * s, w / cols, 8 * s);
  }
}

// ---------------------------------------------------------------------------
// Pit crew: four figures with a tyre stack at the pit entry, waving the
// car in on lap 2. They wave faster when the player is coming in.
// ---------------------------------------------------------------------------

export function drawPitCrew(ctx, x, y, s, time, excited) {
  // Tyre stack.
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#0a0a0a';
    ctx.beginPath();
    ctx.ellipse(x - 46 * s, y - (6 + i * 9) * s, 16 * s, 5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // Four crew figures: hi-vis vests, waving.
  const cols = ['#f59e0b', '#4ade80', '#38bdf8', '#f472b6'];
  for (let i = 0; i < 4; i++) {
    const px = x + (i - 1.5) * 22 * s;
    const wave = Math.sin(time * (excited ? 9 : 4) + i * 1.3) * 6 * s;
    // Legs.
    ctx.fillStyle = '#1a1d29';
    ctx.fillRect(px - 4 * s, y - 16 * s, 3 * s, 16 * s);
    ctx.fillRect(px + 1 * s, y - 16 * s, 3 * s, 16 * s);
    // Body (hi-vis).
    ctx.fillStyle = cols[i];
    ctx.fillRect(px - 6 * s, y - 34 * s, 12 * s, 19 * s);
    // Head.
    ctx.fillStyle = '#e8b98a';
    ctx.beginPath();
    ctx.arc(px, y - 40 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();
    // Waving arm.
    ctx.strokeStyle = cols[i];
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(px + 5 * s, y - 30 * s);
    ctx.lineTo(px + 12 * s, y - 44 * s + wave);
    ctx.stroke();
  }
  // PIT board.
  ctx.fillStyle = '#111';
  ctx.fillRect(x - 30 * s, y - 66 * s, 60 * s, 16 * s);
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 ' + Math.max(8, Math.round(10 * s)) + 'px MonsoonSans, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PIT →', x, y - 54 * s);
}

// ---------------------------------------------------------------------------
// Photo finish: the slow-motion banner shown when the top 2 cross the line
// within 0.1s of each other. A frame-perfect moment deserves a banner.
// ---------------------------------------------------------------------------

export function drawPhotoFinish(ctx, gapSeconds, time) {
  const w = 560;
  const h = 92;
  const x = (VIEW_W - w) / 2;
  const y = 120;
  const blink = 0.7 + 0.3 * Math.sin(time * 6);
  ctx.save();
  ctx.globalAlpha = blink;
  ctx.fillStyle = 'rgba(6, 10, 20, 0.88)';
  rr(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = '700 30px MonsoonSans, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PHOTO FINISH', x + w / 2, y + 40);
  ctx.fillStyle = '#fff';
  ctx.font = '400 15px MonsoonSans, sans-serif';
  ctx.fillText('Gap at the line: ' + gapSeconds.toFixed(3) + 's — the timing beam decides', x + w / 2, y + 68);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Wet-road reflections: streaks of skyline light mirrored on the asphalt.
// Drawn per segment as a few vertical light streaks under the skyline,
// so the road feels wet even where there is no puddle.
// ---------------------------------------------------------------------------

export function renderReflections(ctx, segment, opts) {
  const p1 = segment.p1.screen;
  const p2 = segment.p2.screen;
  if (!p1 || !p2 || p1.w < 8) return;
  const wet = opts.wet || 0;
  if (wet < 0.15) return;
  const streaks = 3;
  for (let i = 0; i < streaks; i++) {
    const t = (i + 0.5) / streaks;
    const x = p1.x + (t - 0.5) * p1.w * 1.4;
    const y0 = p1.y - (p1.y - p2.y) * 0.2;
    const y1 = p1.y - (p1.y - p2.y) * 0.75;
    const warm = i % 2 === 0;
    const g = ctx.createLinearGradient(0, y1, 0, y0);
    g.addColorStop(0, 'rgba(255, 196, 110, 0)');
    g.addColorStop(1, warm
      ? 'rgba(255, 196, 110, ' + (0.10 + wet * 0.12).toFixed(2) + ')'
      : 'rgba(150, 210, 255, ' + (0.08 + wet * 0.10).toFixed(2) + ')');
    ctx.fillStyle = g;
    const sw = Math.max(2, p1.w * 0.02);
    ctx.fillRect(x - sw / 2, y1, sw, y0 - y1);
  }
}

// ---------------------------------------------------------------------------
// Countdown light pole: the pole beside the road that shows the storm
// countdown in lights — green, amber, red as landfall approaches.
// ---------------------------------------------------------------------------

export function drawStormPole(ctx, x, y, s, stormIn, time) {
  const h = 120 * s;
  ctx.fillStyle = '#14161f';
  ctx.fillRect(x - 3 * s, y - h, 6 * s, h);
  const col = stormIn > 60 ? '#4ade80' : stormIn > 30 ? '#f59e0b' : '#ef4444';
  const blink = stormIn <= 30 ? 0.5 + 0.5 * Math.sin(time * 6) : 1;
  ctx.fillStyle = col;
  ctx.globalAlpha = blink;
  ctx.beginPath();
  ctx.arc(x, y - h - 6 * s, 7 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 ' + Math.max(8, Math.round(11 * s)) + 'px MonsoonSans, sans-serif';
  ctx.textAlign = 'center';
  const mm = Math.floor(stormIn / 60);
  const ss = Math.floor(stormIn % 60);
  ctx.fillText(mm + ':' + (ss < 10 ? '0' : '') + ss, x, y - h - 18 * s);
}
