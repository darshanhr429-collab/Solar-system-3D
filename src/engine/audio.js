// Procedural Space Audio Engine: pure harmonic deep-space ambient pad,
// noise-free kinetic warp/thruster glide on movement, plus surface/atmosphere/entry physics SFX.
//
// Zero static noise/hiss in space or galaxy zoom: ambient & movement layers use
// warm filtered oscillators only, toggled anytime via the top-right audio icon or M key.

/** Footstep surface acoustic profiles: filter freq, decay rate, noise gain, low thump */
const FOOTSTEP_PROFILES = {
  rock:  { freq: 340,  q: 1.5, decay: 0.08, noiseGain: 0.16, thumpFreq: 68 },
  ice:   { freq: 1100, q: 2.6, decay: 0.06, noiseGain: 0.18, thumpFreq: 140 },
  sand:  { freq: 240,  q: 0.8, decay: 0.14, noiseGain: 0.13, thumpFreq: 48 },
  metal: { freq: 720,  q: 4.0, decay: 0.11, noiseGain: 0.15, thumpFreq: 110 },
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this._enabled = true;
    this._volume = 0.85;
    this._vacuumEnabled = false;

    // Web Audio nodes
    this._master = null;
    this._compressor = null;
    this._bus = null;
    this._panner = null; // 3D stereo panning (-1..+1)
    this._engine = null;
    this._atmo = null;
    this._reentry = null;
    this._drone = null;
    this._warpOsc = null;
    this._lfo = null;
    this._underwaterFilter = null;

    // Noise buffers (used strictly for landing/footstep/reentry physics, NEVER in deep space/galaxy)
    this._whiteBuf = null;
    this._pinkBuf = null;

    // State
    this._mode = 'orbit';
    this._opts = {};
    this._state = { speed: 0, walking: false, submerged: false, surfaceType: 'rock' };
    this._footTimer = 0;
    this._bubbleTimer = 0;
    this._motionSmooth = 0;
    this._onToggleCallbacks = [];
  }

  get enabled() { return this._enabled; }

  onChange(cb) {
    if (typeof cb === 'function') this._onToggleCallbacks.push(cb);
  }

  _notify() {
    for (const cb of this._onToggleCallbacks) {
      try { cb(this._enabled); } catch { /* ignore listener errors */ }
    }
  }

  /** Initialize AudioContext (call on user gesture to bypass autoplay block). */
  init() {
    if (this.ctx) return true;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return false;

    const ctx = new AC();
    this.ctx = ctx;

    this._whiteBuf = this._makeNoiseBuffer(2.0, 'white');
    this._pinkBuf = this._makeNoiseBuffer(2.0, 'pink');

    // Clean mix chain with gentle compressor
    this._master = ctx.createGain();
    this._master.gain.value = this._enabled ? this._volume : 0;
    this._master.connect(ctx.destination);

    this._underwaterFilter = ctx.createBiquadFilter();
    this._underwaterFilter.type = 'lowpass';
    this._underwaterFilter.frequency.value = 20000;
    this._underwaterFilter.connect(this._master);

    this._compressor = ctx.createDynamicsCompressor();
    this._compressor.threshold.value = -16;
    this._compressor.knee.value = 14;
    this._compressor.ratio.value = 4;
    this._compressor.attack.value = 0.01;
    this._compressor.release.value = 0.16;
    this._compressor.connect(this._underwaterFilter);

    this._bus = ctx.createGain();
    this._bus.gain.value = 1.05;
    this._bus.connect(this._compressor);

    this._panner = ctx.createStereoPanner();
    this._panner.pan.value = 0;
    this._panner.connect(this._bus);

    // 1. Physics noise layers (kept silent unless flying inside a planetary atmosphere or walking)
    this._engine = this._createNoiseLayer(this._pinkBuf, 'lowpass', 90, 0);
    this._atmo = this._createNoiseLayer(this._pinkBuf, 'bandpass', 420, 0.8);
    this._reentry = this._createNoiseLayer(this._whiteBuf, 'bandpass', 620, 0);

    // 2. Pure harmonic Deep Space Cosmic Pad (warm filtered oscillators, ZERO noise hiss)
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 165;
    droneFilter.Q.value = 0.7;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.22;
    droneFilter.connect(droneGain);
    droneGain.connect(this._bus);

    const oscRoot = ctx.createOscillator();
    oscRoot.type = 'sine';
    oscRoot.frequency.value = 55; // Deep A1 bass bed
    oscRoot.connect(droneFilter);
    oscRoot.start();

    const oscFifth = ctx.createOscillator();
    oscFifth.type = 'triangle';
    oscFifth.frequency.value = 82.41; // Warm E2 fifth
    const fifthGain = ctx.createGain();
    fifthGain.gain.value = 0.30;
    oscFifth.connect(fifthGain);
    fifthGain.connect(droneFilter);
    oscFifth.start();

    const oscOctave = ctx.createOscillator();
    oscOctave.type = 'sine';
    oscOctave.frequency.value = 110; // Soft A2 cosmic shimmer
    const octGain = ctx.createGain();
    octGain.gain.value = 0.18;
    oscOctave.connect(octGain);
    octGain.connect(droneFilter);
    oscOctave.start();

    // Slow breathing LFO (~0.11 Hz) modulating filter warmth gently
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.11;
    lfoGain.gain.value = 35;
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);
    lfo.start();
    this._lfo = lfo;

    this._drone = { filter: droneFilter, gain: droneGain, osc1: oscRoot, osc2: oscFifth, osc3: oscOctave };

    // 3. Smooth noise-free Space Movement Glide (pure soft filtered harmonic swell, never static noise)
    const warpFilter = ctx.createBiquadFilter();
    warpFilter.type = 'lowpass';
    warpFilter.frequency.value = 260;
    warpFilter.Q.value = 1.2;
    const warpGain = ctx.createGain();
    warpGain.gain.value = 0;
    warpFilter.connect(warpGain);
    warpGain.connect(this._panner);

    const warpOsc1 = ctx.createOscillator();
    warpOsc1.type = 'sine';
    warpOsc1.frequency.value = 98;
    warpOsc1.connect(warpFilter);
    warpOsc1.start();

    const warpOsc2 = ctx.createOscillator();
    warpOsc2.type = 'triangle';
    warpOsc2.frequency.value = 146.83;
    const warpHarmGain = ctx.createGain();
    warpHarmGain.gain.value = 0.25;
    warpOsc2.connect(warpHarmGain);
    warpHarmGain.connect(warpFilter);
    warpOsc2.start();

    this._warpOsc = { filter: warpFilter, gain: warpGain, osc1: warpOsc1, osc2: warpOsc2 };

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return true;
  }

  /** Unlock and start Space Audio on user gesture when enabled. */
  unlock() {
    if (!this._enabled) return false;
    if (!this.ctx && !this.init()) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this._master) {
      this._master.gain.setTargetAtTime(this._volume, this.ctx.currentTime, 0.05);
    }
    return true;
  }

  /** Create noise AudioBuffer (white or pink Voss-McCartney approximation). */
  _makeNoiseBuffer(seconds, kind) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);

    if (kind === 'white') {
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    } else {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        ch[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }
    }
    return buf;
  }

  _createNoiseLayer(buffer, filterType, freq, q) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = freq;
    filter.Q.value = q || 1.0;

    const gain = ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this._panner ?? this._bus);
    src.start();

    return { src, filter, gain };
  }

  /** Set current scene mode + environment context. */
  setMode(mode, opts = {}) {
    this._mode = mode;
    this._opts = opts;
  }

  /** Update continuous audio parameters and transient triggers each frame. */
  update(dt, state = {}) {
    this._state = state;
    if (!this.ctx || !this._enabled) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const now = this.ctx.currentTime;
    const smooth = 0.12;

    // Smoothly cap motion response so leaving solar system / zooming at galaxy scale
    // creates a calm, steady cosmic swell instead of screaming or noisy artifacts.
    const rawMotion = Math.min(1, Math.max(0, state.motionIntensity ?? 0, state.flying ? 0.35 : 0));
    const lerpRate = Math.min(1, Math.max(dt, 0.008) * (rawMotion > this._motionSmooth ? 5.5 : 3.2));
    this._motionSmooth += (rawMotion - this._motionSmooth) * lerpRate;
    const m = this._motionSmooth;

    // 1. Underwater low-pass muffler
    const uw = !!state.submerged;
    this._underwaterFilter.frequency.setTargetAtTime(uw ? 360 : 20000, now, smooth);

    // 2. Pure harmonic cosmic pad (calm at rest, gently blooms while traveling)
    if (this._drone) {
      const droneLevel = uw ? 0.10 : (0.20 + m * 0.10);
      this._drone.gain.gain.setTargetAtTime(droneLevel, now, 0.25);
      this._drone.filter.frequency.setTargetAtTime(145 + m * 95, now, 0.25);
    }

    // 3. Smooth noise-free warp glide tone (zero static hiss anywhere in space/galaxy)
    if (this._warpOsc) {
      const warpGain = uw ? 0 : m * 0.11;
      const baseHz = 82 + m * 68;
      this._warpOsc.gain.gain.setTargetAtTime(warpGain, now, 0.14);
      this._warpOsc.osc1.frequency.setTargetAtTime(baseHz, now, 0.14);
      this._warpOsc.osc2.frequency.setTargetAtTime(baseHz * 1.5, now, 0.14);
      this._warpOsc.filter.frequency.setTargetAtTime(200 + m * 280, now, 0.14);
    }

    // 4. Low engine rumble ONLY during active Free-Flight mode thrusting (NEVER in Orbit/Galaxy zoom)
    let engineGainTarget = 0;
    let engineFreqTarget = 80;
    if (this._mode === 'fly' && (state.speed ?? 0) > 1e-5) {
      const frac = Math.min(1, Math.log10(1 + (state.speed ?? 0) * 1000) / 8);
      engineGainTarget = 0.03 + 0.07 * frac;
      engineFreqTarget = 80 + 95 * frac;
    }
    this._engine.gain.gain.setTargetAtTime(engineGainTarget, now, smooth);
    this._engine.filter.frequency.setTargetAtTime(engineFreqTarget, now, smooth);

    // 5. Gentle atmospheric breeze ONLY when walking inside an actual planetary atmosphere
    let atmoTarget = 0;
    let atmoFreq = 400;
    if (this._opts.inAtmosphere && !uw && this._mode === 'walk') {
      atmoTarget = 0.04;
      atmoFreq = 400 + (state.speed ?? 0) * 12;
    }
    this._atmo.gain.gain.setTargetAtTime(atmoTarget, now, smooth);
    this._atmo.filter.frequency.setTargetAtTime(atmoFreq, now, smooth);

    // 6. Atmospheric entry plasma roar (scales with density x velocity^2 -> dynamic pressure)
    let reentryTarget = 0;
    let reentryFreq = 620;
    if (this._opts.inAtmosphere && !uw && this._mode === 'fly') {
      const spd = state.speed ?? 0;
      const dens = this._opts.atmoDensity ?? 0.5;
      const vFrac = Math.min(1, spd / 15);
      reentryTarget = dens * vFrac * vFrac * 0.22;
      reentryFreq = 400 + vFrac * 1800;
    }
    this._reentry.gain.gain.setTargetAtTime(reentryTarget, now, smooth);
    this._reentry.filter.frequency.setTargetAtTime(reentryFreq, now, smooth);

    // 7. Walking footsteps
    if (this._mode === 'walk' && state.walking && !uw) {
      const spd = state.speed ?? 0;
      const period = Math.max(0.24, Math.min(0.65, 2.2 / Math.max(spd, 0.5)));
      this._footTimer -= dt;
      if (this._footTimer <= 0) {
        this._footTimer = period;
        this._playFootstep(state.surfaceType ?? this._opts.surface ?? 'rock');
      }
    } else {
      this._footTimer = 0.05;
    }

    // 8. Underwater bubbles
    if (this._mode === 'walk' && uw) {
      this._bubbleTimer -= dt;
      if (this._bubbleTimer <= 0) {
        this._bubbleTimer = 0.4 + Math.random() * 0.6;
        this._playBubble();
      }
    }
  }

  /** Play transient footstep crunch/thud for surface type. */
  _playFootstep(surfaceType) {
    if (!this.ctx || !this._enabled) return;
    const prof = FOOTSTEP_PROFILES[surfaceType] || FOOTSTEP_PROFILES.rock;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this._whiteBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = prof.freq * (0.9 + Math.random() * 0.2);
    filter.Q.value = prof.q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(prof.noiseGain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + prof.decay);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this._bus);
    src.start(now);
    src.stop(now + prof.decay + 0.02);

    const osc = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(prof.thumpFreq, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.08);
    tGain.gain.setValueAtTime(0.14, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(tGain);
    tGain.connect(this._bus);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /** Play soft harmonic warp chime on planetary flyTo transitions (no static noise). */
  playFlyWhoosh(strength = 0.7) {
    if (!this._enabled) return;
    this.unlock();
    if (!this.ctx) return;
    const s = Math.max(0.25, Math.min(1.0, strength));
    const now = this.ctx.currentTime;

    [164.81, 246.94].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.9, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.45);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime((i === 0 ? 0.07 : 0.045) * s, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
      osc.connect(gain);
      gain.connect(this._bus);
      osc.start(now);
      osc.stop(now + 0.7);
    });
  }

  /** Play crisp harmonic feedback chime for Space Quiz answers. */
  playQuizChime(correct = true) {
    if (!this._enabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = correct ? [523.25, 659.25, 783.99] : [311.13, 246.94];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.08;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(correct ? 0.16 : 0.11, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + (correct ? 0.32 : 0.25));
      osc.connect(gain);
      gain.connect(this._bus);
      osc.start(t0);
      osc.stop(t0 + 0.35);
    });
  }

  /** Play landing impact thud scaled by approach speed (0..1). */
  playLandingImpact(strength = 0.5) {
    if (!this._enabled || !this.ctx) return;
    const s = Math.max(0.15, Math.min(1, strength));
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(85 + 50 * s, now);
    osc.frequency.exponentialRampToValueAtTime(22, now + 0.22);
    oGain.gain.setValueAtTime(0.28 * s, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(oGain);
    oGain.connect(this._bus);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  _playBubble() {
    if (!this.ctx || !this._enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const f0 = 320 + Math.random() * 280;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 2.1, now + 0.1);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain);
    gain.connect(this._bus);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /** Enable or mute audio cleanly. */
  setEnabled(on) {
    this._enabled = !!on;
    if (this._enabled) {
      if (!this.ctx) this.init();
      if (this.ctx?.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this._master && this.ctx) {
        this._master.gain.setTargetAtTime(this._volume, this.ctx.currentTime, 0.05);
      }
    } else {
      if (this._master && this.ctx) {
        this._master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
    }
    this._notify();
  }

  /** Set stereo pan (-1..+1, clamped for roll audio feedback). */
  setPan(v) {
    if (!this._panner || !this.ctx) return;
    const clamped = Math.max(-1, Math.min(1, Number(v) || 0));
    this._panner.pan.setTargetAtTime(clamped, this.ctx.currentTime, 0.06);
  }

  setVolume(v) {
    this._volume = Math.max(0, Math.min(1, v));
    if (this._enabled && this._master && this.ctx) {
      this._master.gain.setTargetAtTime(this._volume, this.ctx.currentTime, 0.05);
    }
  }

  setVacuum(on) {
    this._vacuumEnabled = !!on;
  }

  /** Toggle audio on/off and return new enabled state. */
  toggle() {
    this.setEnabled(!this._enabled);
    return this._enabled;
  }
}
