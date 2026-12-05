// NASA Space Audio & Procedural Physics SFX Engine
// Plays real NASA Chandra X-ray Observatory "Universe of Sound" data sonification
// (public/audio/nasa-space.mp3) cleanly controlled by the top-right Audio On/Off icon,
// paired with physics-driven reentry/thruster/footstep/landing audio (without harsh noise hiss).

/** Footstep surface acoustic profiles: filter freq, decay rate, noise gain, low thump */
const FOOTSTEP_PROFILES = {
  rock:  { freq: 340,  q: 1.5, decay: 0.08, noiseGain: 0.18, thumpFreq: 68 },
  ice:   { freq: 1100, q: 2.6, decay: 0.06, noiseGain: 0.20, thumpFreq: 140 },
  sand:  { freq: 240,  q: 0.8, decay: 0.14, noiseGain: 0.15, thumpFreq: 48 },
  metal: { freq: 720,  q: 4.0, decay: 0.11, noiseGain: 0.16, thumpFreq: 110 },
};

const NASA_SPACE_TRACK_URL = './audio/nasa-space.mp3';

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
    this._underwaterFilter = null;

    // Real NASA Universe of Sound audio element
    this._nasaAudio = null;
    this._nasaGain = null;
    this._nasaSource = null;

    // Noise buffers (used only for brief physical transients: reentry, footsteps, wind)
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

  /** Ensure real NASA space audio element exists. */
  _ensureNasaTrack() {
    if (this._nasaAudio || typeof Audio === 'undefined') return;
    try {
      const el = new Audio(NASA_SPACE_TRACK_URL);
      el.loop = true;
      el.preload = 'auto';
      el.volume = 0.65;
      this._nasaAudio = el;
    } catch {
      this._nasaAudio = null;
    }
  }

  /** Initialize AudioContext (call on user gesture to bypass autoplay block). */
  init() {
    this._ensureNasaTrack();
    if (this.ctx) return true;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return false;

    const ctx = new AC();
    this.ctx = ctx;

    this._whiteBuf = this._makeNoiseBuffer(2.0, 'white');
    this._pinkBuf = this._makeNoiseBuffer(2.0, 'pink');

    this._master = ctx.createGain();
    this._master.gain.value = this._enabled ? this._volume : 0;
    this._master.connect(ctx.destination);

    this._underwaterFilter = ctx.createBiquadFilter();
    this._underwaterFilter.type = 'lowpass';
    this._underwaterFilter.frequency.value = 20000;
    this._underwaterFilter.connect(this._master);

    this._compressor = ctx.createDynamicsCompressor();
    this._compressor.threshold.value = -16;
    this._compressor.knee.value = 12;
    this._compressor.ratio.value = 4;
    this._compressor.connect(this._underwaterFilter);

    this._bus = ctx.createGain();
    this._bus.gain.value = 1.0;
    this._bus.connect(this._compressor);

    this._panner = ctx.createStereoPanner();
    this._panner.pan.value = 0;
    this._panner.connect(this._bus);

    // Connect real NASA Universe of Sound track through stereo panner + master gain when supported
    if (this._nasaAudio && !this._nasaSource) {
      try {
        this._nasaSource = ctx.createMediaElementSource(this._nasaAudio);
        this._nasaGain = ctx.createGain();
        this._nasaGain.gain.value = 0.72;
        this._nasaSource.connect(this._nasaGain);
        this._nasaGain.connect(this._panner);
      } catch {
        this._nasaSource = null;
      }
    }

    // Physical sound layers kept quiet & clean (zero constant static noise floor)
    this._engine = this._createNoiseLayer(this._pinkBuf, 'lowpass', 90, 0);
    this._atmo = this._createNoiseLayer(this._pinkBuf, 'bandpass', 480, 0.8);
    this._reentry = this._createNoiseLayer(this._whiteBuf, 'bandpass', 620, 0);

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return true;
  }

  /** Unlock and start NASA Space Audio on first gesture when enabled. */
  unlock() {
    if (!this._enabled) return false;
    if (!this.ctx && !this.init()) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this._master) {
      this._master.gain.setTargetAtTime(this._volume, this.ctx.currentTime, 0.05);
    }
    if (this._nasaAudio && this._nasaAudio.paused) {
      this._nasaAudio.play().catch(() => {});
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
        ch[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.12;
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
    const smooth = 0.1;

    const rawSpeedKmS = Math.max(0, state.speed ?? 0, state.spaceSpeedKmS ?? 0);
    const speedLog = rawSpeedKmS > 0 ? Math.min(1, Math.log10(1 + rawSpeedKmS * 4) / 6.5) : 0;
    const motionInput = Math.min(1, Math.max(state.motionIntensity ?? 0, speedLog, state.flying ? 0.35 : 0));
    const lerpRate = Math.min(1, Math.max(dt, 0.008) * 6);
    this._motionSmooth += (motionInput - this._motionSmooth) * lerpRate;
    const m = this._motionSmooth;

    // 1. Underwater low-pass muffler
    const uw = !!state.submerged;
    this._underwaterFilter.frequency.setTargetAtTime(uw ? 420 : 20000, now, smooth);

    // 2. NASA space music swell with motion (no static hiss in space)
    if (this._nasaGain) {
      const musicTarget = uw ? 0.35 : (0.62 + m * 0.33);
      this._nasaGain.gain.setTargetAtTime(musicTarget, now, 0.25);
    } else if (this._nasaAudio && !this._nasaAudio.paused) {
      this._nasaAudio.volume = Math.min(1, (uw ? 0.3 : 0.62 + m * 0.3) * this._volume);
    }

    // 3. Soft low thruster rumble ONLY during active Free-Flight mode thrusting (never hiss in Orbit mode)
    let engineGainTarget = 0;
    let engineFreqTarget = 85;
    if (this._mode === 'fly' && (state.speed ?? 0) > 1e-5) {
      const frac = Math.min(1, Math.log10(1 + (state.speed ?? 0) * 1000) / 8);
      engineGainTarget = 0.04 + 0.09 * frac;
      engineFreqTarget = 85 + 110 * frac;
    }
    this._engine.gain.gain.setTargetAtTime(engineGainTarget, now, smooth);
    this._engine.filter.frequency.setTargetAtTime(engineFreqTarget, now, smooth);

    // 4. Subtle atmospheric wind when inside a real planetary atmosphere
    let atmoTarget = 0;
    let atmoFreq = 420;
    if (this._opts.inAtmosphere && !uw && this._mode === 'walk') {
      atmoTarget = 0.06;
      atmoFreq = 420 + (state.speed ?? 0) * 14;
    }
    this._atmo.gain.gain.setTargetAtTime(atmoTarget, now, smooth);
    this._atmo.filter.frequency.setTargetAtTime(atmoFreq, now, smooth);

    // 5. Atmospheric entry plasma roar (scales with density x velocity^2 -> dynamic pressure)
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

    // 6. Walking footsteps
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

    // 7. Underwater bubbles
    if (this._mode === 'walk' && uw) {
      this._bubbleTimer -= dt;
      if (this._bubbleTimer <= 0) {
        this._bubbleTimer = 0.4 + Math.random() * 0.6;
        this._playBubble();
      }
    }
  }

  /** Play soft surface footstep thud. */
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

  /** Play gentle harmonic warp shimmer on flyTo transitions (no harsh noise). */
  playFlyWhoosh(strength = 0.7) {
    if (!this._enabled) return;
    this.unlock();
    if (!this.ctx) return;
    const s = Math.max(0.25, Math.min(1.0, strength));
    const now = this.ctx.currentTime;

    [220, 329.63].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 0.85, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 0.35);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime((i === 0 ? 0.08 : 0.05) * s, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(gain);
      gain.connect(this._bus);
      osc.start(now);
      osc.stop(now + 0.6);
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
      gain.gain.linearRampToValueAtTime(correct ? 0.18 : 0.12, t0 + 0.02);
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
      if (this._nasaAudio && this._nasaAudio.paused) {
        this._nasaAudio.play().catch(() => {});
      }
    } else {
      if (this._master && this.ctx) {
        this._master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.04);
      }
      if (this._nasaAudio && !this._nasaAudio.paused) {
        this._nasaAudio.pause();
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
