// ============================================================================
// MONSOON GP — track.js
// Turns a GP's hand-authored sections (data.js) into the segment list the
// pseudo-3D renderer walks. Each segment knows its curve, its height, its
// zone name, its puddles, its landmarks and whether it is the shortcut.
// The track is a loop: the last segment connects back to the first, and
// the start/finish line sits at segment 0. Segments also carry the racing
// line (green chevrons) and the pit lane on lap 2.
// ============================================================================

import { clamp, lerp, rngFrom, range } from './rng.js';
import { SEGMENT_LENGTH, RUMBLE_LENGTH, ROAD_WIDTH } from './config.js';
import { TRACK_SECTIONS, BILLBOARDS } from './data.js';
import { landmarksForGp } from './config.js';

/** One road segment. */
export function createSegment(index) {
  return {
    index,
    curve: 0,          // -6..6, lateral bend
    y: 0,              // world height (hills)
    z1: index * SEGMENT_LENGTH,
    z2: (index + 1) * SEGMENT_LENGTH,
    // World-space projection, filled per frame by the renderer.
    p1: { world: { x: 0, y: 0, z: 0 }, camera: { x: 0, y: 0, z: 0 }, screen: { x: 0, y: 0, w: 0 } },
    p2: { world: { x: 0, y: 0, z: 0 }, camera: { x: 0, y: 0, z: 0 }, screen: { x: 0, y: 0, w: 0 } },
    // Content.
    zone: '',
    puddle: 0,         // 0..1 standing-water density
    puddleSide: 1,     // which side the water sits on
    landmark: null,    // landmark object drawn at this segment
    shortcut: false,   // part of the risky shortcut cut
    isFinish: false,   // the start/finish line
    isPit: false,      // pit lane entry segment
    fog: 0,
    clip: 0,
    // Sprites: roadside props {kind, offset, scale} drawn by the renderer.
    sprites: [],
  };
}

/**
 * Build the full track for a GP.
 * @param {object} gp - GRANDS_PRIX entry
 * @returns {object} {segments, length (world units), trackLengthKm, finishIndex, pitIndex, shortcutRange}
 */
export function buildTrack(gp) {
  const sections = TRACK_SECTIONS[gp.id];
  const rng = rngFrom('track:' + gp.id + ':' + gp.curveSeed);
  const segments = [];
  let totalLength = 0;
  let y = 0;
  let lastY = 0;

  // Expand sections into segments, easing curve and height at boundaries.
  for (const sec of sections) {
    const secLen = sec.len;
    for (let i = 0; i < secLen; i++) {
      const t = i / secLen; // 0..1 through the section
      const seg = createSegment(segments.length);
      // Ease the curve in over the first 40% of the section so corners
      // arrive progressively instead of snapping.
      const ease = t < 0.4 ? t / 0.4 : 1;
      const prevCurve = segments.length > 0 ? segments[segments.length - 1].curve : 0;
      seg.curve = lerp(prevCurve, sec.curve, ease * 0.55 + 0.05);
      // Hills: integrate the section's slope.
      const hillStep = sec.hill * SEGMENT_LENGTH * 0.06;
      y = lastY + hillStep * (0.4 + 0.6 * t);
      seg.y = y;
      lastY = y;
      seg.zone = sec.zone;
      // Puddles: base density from the section, jittered per segment.
      seg.puddle = clamp(sec.puddle * range(rng, 0.55, 1.25), 0, 1);
      seg.puddleSide = rng() < 0.5 ? -1 : 1;
      seg.shortcut = !!sec.shortcut;
      segments.push(seg);
      totalLength += SEGMENT_LENGTH;
    }
  }

  // Smooth the height profile so the road never has a visible step.
  smoothHeights(segments);

  // Start/finish line at segment 0 (and again at the lap wrap).
  segments[0].isFinish = true;
  segments[1].isFinish = true;

  // Pit lane entry: 8 segments after the finish line, used on lap 2.
  const pitIndex = 10;
  for (let i = 0; i < 6; i++) segments[pitIndex + i].isPit = true;

  // Place the GP's landmarks along the lap by their `at` fraction.
  const lms = landmarksForGp(gp.index);
  for (const lm of lms) {
    const idx = Math.floor(lm.at * segments.length);
    const seg = segments[idx % segments.length];
    seg.landmark = lm;
    // Landmark sprites sit off the road on the landmark's side.
    seg.sprites.push({
      kind: 'landmark:' + lm.kind,
      offset: lm.side === 0 ? 0 : lm.side * 1.9,
      scale: 1.6,
      landmark: lm,
    });
  }

  // Roadside props: lamp posts, barriers, billboards, trees — seeded so
  // every GP has its own rhythm of street furniture.
  addRoadsideProps(segments, rng, gp);

  // Shortcut range: the contiguous run of shortcut segments.
  let shortcutStart = -1;
  let shortcutEnd = -1;
  segments.forEach((s, i) => {
    if (s.shortcut) {
      if (shortcutStart < 0) shortcutStart = i;
      shortcutEnd = i;
    }
  });

  return {
    segments,
    length: totalLength,
    trackLengthKm: (totalLength / 1000) * 0.014, // scaled to the GP's stated km
    finishIndex: 0,
    pitIndex,
    shortcutStart,
    shortcutEnd,
    gp,
  };
}

/** Moving-average smooth over segment heights (3 passes, window 5). */
export function smoothHeights(segments) {
  for (let pass = 0; pass < 3; pass++) {
    const n = segments.length;
    const ys = segments.map((s) => s.y);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      let count = 0;
      for (let k = -2; k <= 2; k++) {
        const j = (i + k + n) % n;
        sum += ys[j];
        count++;
      }
      segments[i].y = sum / count;
    }
  }
}

/** Lamp posts, barriers, billboards and trees along both sides. */
export function addRoadsideProps(segments, rng, gp) {
  const n = segments.length;
  for (let i = 0; i < n; i++) {
    const seg = segments[i];
    // Lamp posts every 4 segments, alternating sides.
    if (i % 4 === 0) {
      seg.sprites.push({
        kind: 'lamp',
        offset: i % 8 === 0 ? -1.45 : 1.45,
        scale: 1.0,
      });
    }
    // Barriers on corner exits.
    if (Math.abs(seg.curve) > 2.5 && i % 3 === 0) {
      seg.sprites.push({
        kind: 'barrier',
        offset: seg.curve > 0 ? 1.35 : -1.35,
        scale: 1.0,
      });
    }
    // Billboards every ~17 segments, big and lit.
    if (i % 17 === 6) {
      seg.sprites.push({
        kind: 'billboard',
        offset: rng() < 0.5 ? -2.1 : 2.1,
        scale: 1.3,
        text: pickBillboard(rng, gp),
      });
    }
    // Trees in the straights, sparse.
    if (Math.abs(seg.curve) < 0.8 && i % 9 === 4) {
      seg.sprites.push({
        kind: 'tree',
        offset: rng() < 0.5 ? -1.8 : 1.8,
        scale: range(rng, 0.7, 1.1),
      });
    }
    // Crowd stands near the finish straight.
    if (i < 14 || i > n - 6) {
      if (i % 2 === 0) {
        seg.sprites.push({
          kind: 'crowd',
          offset: i % 4 === 0 ? -1.7 : 1.7,
          scale: 1.0,
        });
      }
    }
  }
}

function pickBillboard(rng, gp) {
  const ads = BILLBOARDS[gp.id] || ['MONSOON GP'];
  return ads[Math.floor(rng() * ads.length)];
}

/** Find the segment at a world z (looping). */
export function segmentAt(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEGMENT_LENGTH) % n;
  return track.segments[(idx + n) % n];
}

/** The segment `count` ahead of the one at z. */
export function segmentAhead(track, z, count) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEGMENT_LENGTH) % n;
  return track.segments[((idx + count) % n + n) % n];
}

/** Fraction of the lap completed at world z (0..1). */
export function lapFraction(track, z) {
  return ((z % track.length) + track.length) % track.length / track.length;
}

/** Distance from z to the finish line, in world units (0..length). */
export function distanceToFinish(track, z) {
  const lapPos = ((z % track.length) + track.length) % track.length;
  return track.length - lapPos;
}

/** Is z inside the shortcut range? */
export function inShortcut(track, z) {
  if (track.shortcutStart < 0) return false;
  const idx = Math.floor(z / SEGMENT_LENGTH) % track.segments.length;
  return idx >= track.shortcutStart && idx <= track.shortcutEnd;
}

/** The racing line x-offset at a segment (inside of the corner). */
export function racingLineX(seg) {
  return clamp(-seg.curve * 0.18, -0.6, 0.6);
}

/** Checkered start/finish: is this the segment the player crosses? */
export function isFinishSegment(track, z) {
  return segmentAt(track, z).isFinish;
}
