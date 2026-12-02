// ============================================================================
// MONSOON GP — audio.js
// Procedural WebAudio: no audio files, everything is synthesised.
// Engine hum follows RPM, rain is filtered noise, tyres screech on drift,
// near-miss and nitro get their own whooshes, and a small bassline loops
// under the race. Mute (M) kills the master gain. AudioContext is created
// lazily on the first user gesture — browsers forbid it before that — and
// staging/screenshot mode runs silent without ever creating one.
// ============================================================================

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.started = false;
    this.engineOsc = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.rainGain = null;
    this.rainFilter = null;
    this.rainSource = null;
    this.musicGain = null;
    this.musicTimer = null;
    this.musicStep = 0;
    this.musicOn = true;
    this.rpm = 0;
    this.rainLevel = 0;
    this.tempo = 112; // BPM of the bassline
    // A-minor-ish bassline, 16 steps, one bar. Dark, driving, rainy-night.
    this.bassNotes = [55, 0, 55, 0, 65.41, 0, 55, 0, 49, 0, 49, 0, 58.27, 0, 65.41, 0];
    this.padNotes = [110, 130.81, 164.81];
  }

  /** Create the context. Must be called from a user gesture. Safe to call twice. */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
    } catch (e) {
      return false;
    }
    this.buildGraph();
    this.started = true;
    return true;
  }

  buildGraph() {
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.85;
    this.master.connect(ctx.destination);

    // ---- Engine: two detuned saws through a lowpass, pitch follows RPM ----
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 700;
    this.engineFilter.Q.value = 2.5;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 70;
    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = 'sawtooth';
    this.engineOsc2.frequency.value = 70.5;
    this.engineOsc.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineOsc2.start();

    // ---- Rain: looped white noise through a bandpass, level follows rain ----
    const noiseBuf = this.makeNoiseBuffer(2);
    this.rainSource = ctx.createBufferSource();
    this.rainSource.buffer = noiseBuf;
    this.rainSource.loop = true;
    this.rainFilter = ctx.createBiquadFilter();
    this.rainFilter.type = 'bandpass';
    this.rainFilter.frequency.value = 1400;
    this.rainFilter.Q.value = 0.4;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.0;
    this.rainSource.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.master);
    this.rainSource.start();

    // ---- Music bus ----
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.16;
    this.musicGain.connect(this.master);
    this.startMusic();
  }

  makeNoiseBuffer(seconds) {
    const ctx = this.ctx;
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  /** Called every frame with the car's state. */
  update(dt, state) {
    if (!this.ctx || !this.started) return;
    const now = this.ctx.currentTime;
    // RPM: 0.15 idle .. 1.0 redline, from speed + throttle.
    const targetRpm = 0.15 + 0.85 * state.speedFrac * (state.throttle ? 1 : 0.55);
    this.rpm += (targetRpm - this.rpm) * Math.min(1, dt * 6);
    const freq = 55 + this.rpm * 165 + (state.nitro ? 38 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, now, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(freq * 1.007 + 2, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(500 + this.rpm * 2400, now, 0.08);
    const engVol = state.racing ? 0.055 + this.rpm * 0.075 : 0.0;
    this.engineGain.gain.setTargetAtTime(engVol, now, 0.1);
    // Rain level 0..3 -> gain 0.02..0.16, filter opens as it pours.
    const rainTarget = state.racing ? 0.02 + this.rainLevel * 0.045 : 0.0;
    this.rainGain.gain.setTargetAtTime(rainTarget, now, 0.4);
    this.rainFilter.frequency.setTargetAtTime(1100 + this.rainLevel * 500, now, 0.4);
    // Skid: bandpassed noise burst while drifting, gain follows slide.
    if (state.drifting && this.skidGain) {
      this.skidGain.gain.setTargetAtTime(0.05 + state.slide * 0.06, now, 0.05);
    } else if (this.skidGain) {
      this.skidGain.gain.setTargetAtTime(0.0, now, 0.08);
    }
  }

  /** Start the skid noise node lazily (only needed while drifting). */
  ensureSkid() {
    if (!this.ctx || this.skidGain) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.makeNoiseBuffer(1);
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2600;
    bp.Q.value = 3;
    this.skidGain = ctx.createGain();
    this.skidGain.gain.value = 0;
    src.connect(bp);
    bp.connect(this.skidGain);
    this.skidGain.connect(this.master);
    src.start();
  }

  setRainLevel(level) {
    this.rainLevel = level;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.85, this.ctx.currentTime, 0.05);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // ---- One-shot effects ---------------------------------------------------

  blip(freq, dur, type, vol, slideTo) {
    if (!this.ctx || !this.started) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
    g.gain.setValueAtTime(vol || 0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  noiseBurst(dur, filterFreq, vol, type) {
    if (!this.ctx || !this.started) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.makeNoiseBuffer(Math.max(0.1, dur));
    const f = ctx.createBiquadFilter();
    f.type = type || 'highpass';
    f.frequency.value = filterFreq || 1200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.25, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  nearMiss() {
    // Rising whoosh: filtered noise sweep up + a bright ping.
    this.noiseBurst(0.28, 900, 0.3, 'bandpass');
    this.blip(880, 0.18, 'sine', 0.16, 1760);
  }

  nitroBoost() {
    // Deep roar: noise lowpass + saw sweep down.
    this.noiseBurst(0.5, 500, 0.35, 'lowpass');
    this.blip(220, 0.5, 'sawtooth', 0.12, 55);
  }

  cleanCorner() {
    this.blip(660, 0.12, 'triangle', 0.18, 990);
  }

  lateBrake() {
    this.blip(180, 0.3, 'square', 0.12, 90);
    this.noiseBurst(0.25, 700, 0.2, 'lowpass');
  }

  aquaplane() {
    this.noiseBurst(0.6, 2000, 0.22, 'bandpass');
    this.blip(140, 0.5, 'sine', 0.14, 60);
  }

  featUnlock() {
    // Little three-note fanfare.
    this.blip(523.25, 0.14, 'triangle', 0.2);
    setTimeout(() => this.blip(659.25, 0.14, 'triangle', 0.2), 110);
    setTimeout(() => this.blip(783.99, 0.3, 'triangle', 0.22), 220);
  }

  countBeep(final) {
    this.blip(final ? 880 : 440, final ? 0.4 : 0.18, 'square', 0.14);
  }

  thunder() {
    // Distant rumble: low noise, long decay.
    this.noiseBurst(1.8, 180, 0.4, 'lowpass');
  }

  // ---- Music: a 16-step bassline + soft pad, scheduled on a timer --------
  startMusic() {
    if (this.musicTimer) return;
    const stepMs = (60 / this.tempo / 4) * 1000; // 16th notes
    this.musicTimer = setInterval(() => {
      if (!this.ctx || !this.started || !this.musicOn) return;
      const note = this.bassNotes[this.musicStep % 16];
      if (note) this.playBassNote(note, stepMs / 1000 * 0.9);
      if (this.musicStep % 16 === 0) this.playPad();
      this.musicStep++;
    }, stepMs);
  }

  playBassNote(freq, dur) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 500;
    osc.connect(f);
    f.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  playPad() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (const freq of this.padNotes) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = 4;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 700;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0, now);
      g.gain.linearRampToValueAtTime(0.12, now + 0.8);
      g.gain.linearRampToValueAtTime(0.0, now + 3.4);
      osc.connect(f);
      f.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 3.6);
    }
  }

  // ---- Crowd ambience: a second noise layer whose level follows the
  // crowd excitement meter. Swells on overtakes, roars on a photo finish.
  ensureCrowd() {
    if (!this.ctx || this.crowdGain) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.makeNoiseBuffer(2);
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 900;
    bp.Q.value = 0.6;
    const bp2 = ctx.createBiquadFilter();
    bp2.type = 'lowpass';
    bp2.frequency.value = 2400;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0;
    src.connect(bp);
    bp.connect(bp2);
    bp2.connect(this.crowdGain);
    this.crowdGain.connect(this.master);
    src.start();
    // A slow LFO on the crowd level so it breathes like a real stand.
    this.crowdLfo = ctx.createOscillator();
    this.crowdLfo.frequency.value = 0.13;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.012;
    this.crowdLfo.connect(lfoGain);
    lfoGain.connect(this.crowdGain.gain);
    this.crowdLfo.start();
  }

  /** Crowd level 0..1 (from the announcer's excitement meter). */
  setCrowd(level) {
    if (!this.ctx || !this.started) return;
    this.ensureCrowd();
    const target = 0.015 + level * 0.085;
    this.crowdGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.5);
  }

  /** A crowd roar: a swell that peaks and decays over ~2 seconds. */
  crowdRoar() {
    if (!this.ctx || !this.started) return;
    this.ensureCrowd();
    const now = this.ctx.currentTime;
    this.crowdGain.gain.cancelScheduledValues(now);
    this.crowdGain.gain.setValueAtTime(0.16, now);
    this.crowdGain.gain.exponentialRampToValueAtTime(0.03, now + 2.2);
  }

  // ---- Storm rumble: a sub-bass layer that only exists in level 3-4 rain.
  ensureStorm() {
    if (!this.ctx || this.stormOsc) return;
    const ctx = this.ctx;
    this.stormOsc = ctx.createOscillator();
    this.stormOsc.type = 'sine';
    this.stormOsc.frequency.value = 38;
    this.stormGain = ctx.createGain();
    this.stormGain.gain.value = 0;
    this.stormOsc.connect(this.stormGain);
    this.stormGain.connect(this.master);
    this.stormOsc.start();
  }

  /** Storm rumble level 0..1 (rain level 3+). */
  setStorm(level) {
    if (!this.ctx || !this.started) return;
    this.ensureStorm();
    this.stormGain.gain.setTargetAtTime(level * 0.05, this.ctx.currentTime, 0.8);
    this.stormOsc.frequency.setTargetAtTime(34 + level * 10, this.ctx.currentTime, 0.8);
  }

  // ---- Rain layers: two noise bands (hiss + patter) whose mix follows
  // the rain level, so drizzle and monsoon sound different, not just louder.
  ensureRainLayers() {
    if (!this.ctx || this.rainHiss) return;
    const ctx = this.ctx;
    const mk = (freq, q, type) => {
      const src = ctx.createBufferSource();
      src.buffer = this.makeNoiseBuffer(2);
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(f);
      f.connect(g);
      g.connect(this.master);
      src.start();
      return g;
    };
    this.rainHiss = mk(5200, 0.5, 'highpass'); // fine drizzle hiss
    this.rainPatter = mk(900, 0.8, 'bandpass'); // heavy drops on the roof
  }

  /** Mix the two rain layers by level (0..3). */
  setRainLayers(level) {
    if (!this.ctx || !this.started) return;
    this.ensureRainLayers();
    const now = this.ctx.currentTime;
    // Drizzle is mostly hiss; monsoon is mostly patter.
    this.rainHiss.gain.setTargetAtTime(0.05 - level * 0.008, now, 0.5);
    this.rainPatter.gain.setTargetAtTime(0.01 + level * 0.03, now, 0.5);
  }

  setMusicOn(on) {
    this.musicOn = on;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(on ? 0.16 : 0, this.ctx.currentTime, 0.2);
    }
  }

  dispose() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    if (this.ctx) this.ctx.close().catch(() => {});
    this.ctx = null;
    this.started = false;
  }
}
