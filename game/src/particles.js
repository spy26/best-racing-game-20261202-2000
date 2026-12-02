// ============================================================================
// MONSOON GP — particles.js
// Screen-space particles for wet-weather feel: spray kicked up behind
// tyres, splash rings where rain hits puddles, droplets thrown off the
// car in a drift, and the fine mist that hangs over the road in a
// downpour. Particles are cheap (a few hundred at most), deterministic
// per frame (seeded by their spawn time), and drawn after the road so
// they sit on top of the asphalt but under the HUD.
// ============================================================================

import { clamp, rngFrom } from './rng.js';

export const PARTICLE_KINDS = {
  SPRAY: 'spray',       // fine mist behind a tyre
  SPLASH: 'splash',     // a droplet arc off a puddle
  RING: 'ring',         // an expanding ring where rain hits water
  MIST: 'mist',         // slow ambient mist over the road
  SPARK: 'spark',       // nitro flame spark
  LEAF: 'leaf',         // debris blown across the road in the storm
};

function makeParticle(kind, x, y, vx, vy, life, size, alpha, color) {
  return {
    kind, x, y, vx, vy,
    life, maxLife: life,
    size, alpha, color,
    rot: 0, spin: 0,
  };
}

/** A particle system: spawn, update, draw. One per race. */
export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.maxParticles = 420;
    this.rng = rngFrom('particles');
    this.time = 0;
  }

  clear() {
    this.particles.length = 0;
  }

  /** Spray behind a tyre: small, fast, fading mist. */
  spray(x, y, strength, dirX) {
    const n = Math.floor(2 + strength * 4);
    for (let i = 0; i < n; i++) {
      if (this.particles.length >= this.maxParticles) return;
      const r = this.rng;
      this.particles.push(makeParticle(
        PARTICLE_KINDS.SPRAY,
        x + (r() - 0.5) * 26,
        y + (r() - 0.5) * 6,
        (r() - 0.5) * 40 + (dirX || 0) * 30,
        -30 - r() * 90,
        0.35 + r() * 0.45,
        2 + r() * 4,
        0.10 + r() * 0.22,
        '190,205,235',
      ));
    }
  }

  /** A splash where a tyre hits a puddle: droplets arc up and out. */
  splash(x, y, strength) {
    const n = Math.floor(4 + strength * 8);
    for (let i = 0; i < n; i++) {
      if (this.particles.length >= this.maxParticles) return;
      const r = this.rng;
      const angle = -Math.PI / 2 + (r() - 0.5) * 1.6;
      const speed = 60 + r() * 160 * strength;
      this.particles.push(makeParticle(
        PARTICLE_KINDS.SPLASH,
        x + (r() - 0.5) * 18,
        y,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        0.3 + r() * 0.4,
        1.5 + r() * 2.5,
        0.25 + r() * 0.35,
        '170,195,235',
      ));
    }
  }

  /** An expanding ring on a puddle where a raindrop lands. */
  ring(x, y) {
    if (this.particles.length >= this.maxParticles) return;
    this.particles.push(makeParticle(
      PARTICLE_KINDS.RING,
      x, y, 0, 0,
      0.7, 2, 0.30,
      '150,180,230',
    ));
  }

  /** Ambient mist drifting across the road (spawned periodically). */
  mist(x, y, width) {
    if (this.particles.length >= this.maxParticles) return;
    const r = this.rng;
    this.particles.push(makeParticle(
      PARTICLE_KINDS.MIST,
      x + (r() - 0.5) * width,
      y + (r() - 0.5) * 30,
      (r() - 0.5) * 12,
      -4 - r() * 6,
      1.6 + r() * 1.4,
      14 + r() * 26,
      0.04 + r() * 0.05,
      '180,190,215',
    ));
  }

  /** Nitro sparks: bright, fast, short-lived. */
  sparks(x, y, n) {
    for (let i = 0; i < (n || 6); i++) {
      if (this.particles.length >= this.maxParticles) return;
      const r = this.rng;
      this.particles.push(makeParticle(
        PARTICLE_KINDS.SPARK,
        x + (r() - 0.5) * 30,
        y + (r() - 0.5) * 8,
        (r() - 0.5) * 120,
        40 + r() * 140,
        0.18 + r() * 0.22,
        1 + r() * 2,
        0.5 + r() * 0.4,
        '120,200,255',
      ));
    }
  }

  /** Storm debris: leaves and litter blown across the road. */
  debris(x, y, wind) {
    if (this.particles.length >= this.maxParticles) return;
    const r = this.rng;
    const p = makeParticle(
      PARTICLE_KINDS.LEAF,
      x, y,
      (wind || 0.3) * 160 + (r() - 0.5) * 60,
      -20 - r() * 40,
      1.2 + r() * 1.2,
      3 + r() * 3,
      0.5 + r() * 0.3,
      '90,110,70',
    );
    p.rot = r() * Math.PI * 2;
    p.spin = (r() - 0.5) * 9;
    this.particles.push(p);
  }

  /** Advance all particles by dt seconds. Dead ones are removed. */
  update(dt) {
    this.time += dt;
    const list = this.particles;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      p.life -= dt;
      if (p.life <= 0) {
        list.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      // Gravity pulls splashes and debris down; spray and mist rise.
      if (p.kind === PARTICLE_KINDS.SPLASH) p.vy += 420 * dt;
      if (p.kind === PARTICLE_KINDS.SPRAY) p.vy -= 26 * dt;
      if (p.kind === PARTICLE_KINDS.LEAF) p.vy += 60 * dt;
      // Rings grow.
      if (p.kind === PARTICLE_KINDS.RING) p.size += 46 * dt;
      // Drag.
      p.vx *= (1 - dt * 1.4);
      p.vy *= (1 - dt * 0.6);
    }
  }

  /** Draw all particles. Alpha fades with remaining life. */
  draw(ctx) {
    for (const p of this.particles) {
      const t = clamp(p.life / p.maxLife, 0, 1);
      const a = p.alpha * t;
      if (a <= 0.01) continue;
      if (p.kind === PARTICLE_KINDS.RING) {
        ctx.strokeStyle = 'rgba(' + p.color + ',' + a.toFixed(3) + ')';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, p.size, p.size * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
        continue;
      }
      if (p.kind === PARTICLE_KINDS.LEAF) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = 'rgba(' + p.color + ',' + a.toFixed(3) + ')';
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
        continue;
      }
      ctx.fillStyle = 'rgba(' + p.color + ',' + a.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.6 + t * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** How many particles are alive (for the debug HUD). */
  get count() {
    return this.particles.length;
  }
}

// ---------------------------------------------------------------------------
// Rain-impact rings on the road: a helper the renderer calls per frame.
// It keeps a small pool of ring spawn points on the visible road surface
// so the asphalt looks alive even when the cars are far away.
// ---------------------------------------------------------------------------

export class RainRings {
  constructor() {
    this.rings = [];
    this.rng = rngFrom('rain-rings');
    this.spawnTimer = 0;
  }

  update(dt, system, roadRect, intensity) {
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    this.spawnTimer = 0.08 + this.rng() * 0.14;
    const n = Math.floor(1 + intensity * 3);
    for (let i = 0; i < n; i++) {
      const x = roadRect.x + this.rng() * roadRect.w;
      const y = roadRect.y + this.rng() * roadRect.h;
      system.ring(x, y);
    }
  }
}

// ---------------------------------------------------------------------------
// Spray emitter: given the player car + rivals on screen, emit spray at
// each tyre when the road is wet and the car is fast. Keeps the emission
// rate sane (a budget per frame) so the frame rate never suffers.
// ---------------------------------------------------------------------------

export function emitCarSpray(system, cars, wet, dt) {
  if (wet <= 0.05) return;
  let budget = 26;
  for (const car of cars) {
    if (budget <= 0) break;
    if (car.speedFrac < 0.35) continue;
    const strength = wet * car.speedFrac * (car.aquaplaning ? 1.6 : 1);
    const perWheel = Math.max(1, Math.floor(strength * 3));
    for (const side of [-1, 1]) {
      if (budget <= 0) break;
      const wx = car.screenX + side * car.screenW * 0.38;
      const wy = car.screenY + car.screenH * 0.05;
      system.spray(wx, wy, strength, side * 0.4);
      budget -= perWheel;
      if (car.aquaplaning) {
        system.splash(wx, wy, strength);
        budget -= 4;
      }
    }
    if (car.nitro) {
      system.sparks(car.screenX, car.screenY + car.screenH * 0.06, 4);
    }
  }
}
