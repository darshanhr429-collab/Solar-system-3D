// Procedural Web Audio engine: engine/thruster rumble, space motion warp,
// atmospheric wind, atmospheric entry plasma roar, footsteps (surface-dependent),
// underwater bubbles, deep cosmic ambient drone, and UI/quiz chimes.
//
// Zero external audio assets needed: synthesized from noise buffers + oscillators.
// Permanently enabled and unmuted: unlocks automatically on the first user gesture
// so space motion, atmosphere, and UI feedback are always loud and audible.

/** Footstep surface acoustic profiles: filter freq, decay rate, noise gain, low thump */
const FOOTSTEP_PROFILES = {
  rock:  { freq: 340,  q: 1.5, decay: 0.08, noiseGain: 0.34, thumpFreq: 68 },  // Crisp dry rock impact
  ice:   { freq: 1100, q: 2.6, decay: 0.06, noiseGain: 0.38, thumpFreq: 140 }, // High-frequency icy crunch
  sand:  { freq: 240,  q: 0.8, decay: 0.14, noiseGain: 0.28, thumpFreq: 48 },  // Soft muffled thud
  metal: { freq: 720,  q: 4.0, decay: 0.11, noiseGain: 0.32, thumpFreq: 110 }, // Metallic boot resonance
};

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this._enabled = true;
    this._volume = 1.0;
    this._vacuumEnabled = true;

    // Web Audio nodes
    this._master = null;
    this._compressor = null;
    this._bus = null;
    this._panner = null; // 3D stereo panning (-1..+1)
    this._engine = null;
    this._motion = null;
    this._atmo = null;
    this._reentry = null;
    this._vacuum = null;
    this._drone = null;
    this._warpOsc = null;
    this._underwaterFilter = null;

    // Noise buffers
    this._whiteBuf = null;
    this._pinkBuf = null;

    // Current mode / state
    this._mode = 'orbit';
    this._opts = {};
    this._state = { speed: 0, walking: false, submerged: false, surfaceType: 'rock' };
    this._footTimer = 0;
    this._bubbleTimer = 0;
    this._motionSmooth = 0;
  }

  get enabled() { return true; }

  /** Initialize AudioContext (call on user gesture to bypass autoplay block). */
  init() {
    if (this.ctx) return true;
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return false;

    const ctx = new AC();
    this.ctx = ctx;

    this._whiteBuf = this._makeNoiseBuffer(2.0, 'white');
    this._pinkBuf = this._makeNoiseBuffer(2.0, 'pink');

    // Signal chain: sources -> _panner -> _bus -> _compressor -> _underwaterFilter -> _master -> destination
    // Compressor allows loud, energetic space & thruster levels without clipping.
    this._master = ctx.createGain();
    this._master.gain.value = this._volume;
    this._master.connect(ctx.destination);

    this._underwaterFilter = ctx.createBiquadFilter();
    this._underwaterFilter.type = 'lowpass';
    this._underwaterFilter.frequency.value = 20000;
    this._underwaterFilter.connect(this._master);

    this._compressor = ctx.createDynamicsCompressor();
    this._compressor.threshold.value = -14;
    this._compressor.knee.value = 12;
    this._compressor.ratio.value = 6;
    this._compressor.attack.value = 0.005;
    this._compressor.release.value = 0.14;
    this._compressor.connect(this._underwaterFilter);

    this._bus = ctx.createGain();
    this._bus.gain.value = 1.85;
    this._bus.connect(this._compressor);

    this._panner = ctx.createStereoPanner();
    this._panner.pan.value = 0;
    this._panner.connect(this._bus);

    // 1. Spacecraft engine/thruster noise (pink noise -> dynamic lowpass, driven in flight & space motion)
    this._engine = this._createNoiseLayer(this._pinkBuf, 'lowpass', 90, 0);

    // 2. Space movement & warp swoosh noise (pink noise -> resonant bandpass swept by movement velocity)
    this._motion = this._createNoiseLayer(this._pinkBuf, 'bandpass', 240, 1.35);

    // 3. Atmospheric wind layer (pink noise -> dynamic bandpass)
    this._atmo = this._createNoiseLayer(this._pinkBuf, 'bandpass', 480, 0.9);

    // 4. Atmospheric entry plasma roar (white noise -> bandpass)
    this._reentry = this._createNoiseLayer(this._whiteBuf, 'bandpass', 620, 0);

    // 5. Cosmic solar-wind / interstellar radio texture (loud & always active in space)
    this._vacuum = this._createNoiseLayer(this._pinkBuf, 'bandpass', 260, 0.75);

    // 6. Deep space harmonic drone pad (warm cosmic bass hum)
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 210;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.14;
    droneFilter.connect(droneGain);
    droneGain.connect(this._bus);

    const droneOsc1 = ctx.createOscillator();
    droneOsc1.type = 'sine';
    droneOsc1.frequency.value = 55; // Low A1 cosmic bed
    droneOsc1.connect(droneFilter);
    droneOsc1.start();

    const droneOsc2 = ctx.createOscillator();
    droneOsc2.type = 'triangle';
    droneOsc2.frequency.value = 82.41; // Perfect 5th E2 shimmer
    const droneSubGain = ctx.createGain();
    droneSubGain.gain.value = 0.35;
    droneOsc2.connect(droneSubGain);
    droneSubGain.connect(droneFilter);
    droneOsc2.start();

    this._drone = { filter: droneFilter, gain: droneGain, osc1: droneOsc1, osc2: droneOsc2 };

    // 7. Kinetic space-movement warp synthesizer (audibly rises & falls as student moves/zooms/flies)
    const warpFilter = ctx.createBiquadFilter();
    warpFilter.type = 'lowpass';
    warpFilter.frequency.value = 420;
    warpFilter.Q.value = 2.0;
    const warpGain = ctx.createGain();
    warpGain.gain.value = 0;
    warpFilter.connect(warpGain);
    warpGain.connect(this._panner);

    const warpOsc1 = ctx.createOscillator();
    warpOsc1.type = 'triangle';
    warpOsc1.frequency.value = 110;
    warpOsc1.connect(warpFilter);
    warpOsc1.start();

    const warpOsc2 = ctx.createOscillator();
    warpOsc2.type = 'sine';
    warpOsc2.frequency.value = 165;
    const warpHarmGain = ctx.createGain();
    warpHarmGain.gain.value = 0.5;
    warpOsc2.connect(warpHarmGain);
    warpHarmGain.connect(warpFilter);
    warpOsc2.start();

    this._warpOsc = { filter: warpFilter, gain: warpGain, osc1: warpOsc1, osc2: warpOsc2 };

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return true;
  }

  /** Unlock and resume audio immediately on any user interaction. */
  unlock() {
    this._enabled = true;
    this._vacuumEnabled = true;
    if (!this.ctx && !this.init()) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this._master) {
      this._master.gain.setTargetAtTime(this._volume, this.ctx.currentTime, 0.04);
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
        ch[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.14;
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
    if (!this.ctx) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const now = this.ctx.currentTime;
    const smooth = 0.08;

    // 0. Unified space movement intensity across Explore (orbit/drag/scroll/WASD/flyTo), Start Portal, and Free Flight
    const rawSpeedKmS = Math.max(0, state.speed ?? 0, state.spaceSpeedKmS ?? 0);
    const speedLog = rawSpeedKmS > 0 ? Math.min(1, Math.log10(1 + rawSpeedKmS * 4) / 6.5) : 0;
    const motionInput = Math.min(1, Math.max(state.motionIntensity ?? 0, speedLog, state.flying ? 0.45 : 0));
    const lerpRate = Math.min(1, Math.max(dt, 0.008) * (motionInput > this._motionSmooth ? 12 : 4.5));
    this._motionSmooth += (motionInput - this._motionSmooth) * lerpRate;
    const m = this._motionSmooth;

    // 1. Underwater low-pass muffler
    const uw = !!state.submerged;
    this._underwaterFilter.frequency.setTargetAtTime(uw ? 360 : 20000, now, smooth);

    // 2. Engine / thruster rumble (loud in Free Flight AND swells during planetary/warp travel)
    let engineGainTarget = 0;
    let engineFreqTarget = 95;
    if (this._mode === 'fly') {
      const spd = state.speed ?? 0;
      const frac = Math.min(1, spd > 0 ? (Math.log10(1 + spd * 1000) / 8) : 0);
      engineGainTarget = Math.max(0.16 + 0.28 * frac, m * 0.34);
      engineFreqTarget = 110 + 420 * Math.max(frac, m);
    } else if (m > 0.02) {
      engineGainTarget = m * 0.32;
      engineFreqTarget = 95 + 310 * m;
    }
    this._engine.gain.gain.setTargetAtTime(engineGainTarget, now, smooth);
    this._engine.filter.frequency.setTargetAtTime(engineFreqTarget, now, smooth);

    // 2b. Kinetic space movement whoosh + warp synth (audibly reacts to drag/scroll/fly/warp)
    const motionGain = uw ? 0.02 : m * 0.34;
    const motionFreq = 160 + m * 1240;
    this._motion.gain.gain.setTargetAtTime(motionGain, now, smooth);
    this._motion.filter.frequency.setTargetAtTime(motionFreq, now, smooth);

    if (this._warpOsc) {
      const warpGain = uw ? 0.01 : Math.pow(m, 0.85) * 0.24;
      const baseHz = 92 + m * 185;
      this._warpOsc.gain.gain.setTargetAtTime(warpGain, now, smooth);
      this._warpOsc.osc1.frequency.setTargetAtTime(baseHz, now, smooth);
      this._warpOsc.osc2.frequency.setTargetAtTime(baseHz * 1.5, now, smooth);
      this._warpOsc.filter.frequency.setTargetAtTime(240 + m * 1200, now, smooth);
    }

    // 3. Atmospheric wind
    let atmoTarget = 0;
    let atmoFreq = 420;
    if (this._opts.inAtmosphere && !uw) {
      if (this._mode === 'walk') {
        atmoTarget = 0.22;
        atmoFreq = 520 + (state.speed ?? 0) * 18;
      } else {
        atmoTarget = 0.14 + m * 0.16;
        atmoFreq = 320 + m * 460;
      }
    }
    this._atmo.gain.gain.setTargetAtTime(atmoTarget, now, smooth);
    this._atmo.filter.frequency.setTargetAtTime(atmoFreq, now, smooth);

    // 4. Atmospheric entry plasma roar (scales with density x velocity^2 -> dynamic pressure)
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

    // 5. Cosmic solar-wind hiss + deep space drone (always audible, swells when moving)
    const inVacuum = !this._opts.inAtmosphere && !uw;
    const vacBase = inVacuum ? (0.12 + m * 0.16) : 0.03;
    this._vacuum.gain.gain.setTargetAtTime(vacBase, now, 0.2);
    this._vacuum.filter.frequency.setTargetAtTime(240 + m * 420, now, 0.15);

    if (this._drone) {
      const droneLevel = uw ? 0.08 : (0.14 + m * 0.14);
      this._drone.gain.gain.setTargetAtTime(droneLevel, now, 0.15);
      this._drone.filter.frequency.setTargetAtTime(175 + m * 220, now, 0.15);
    }

    // 6. Walking footsteps (depends on speed + surface type)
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

    // 7. Underwater ambient bubbles
    if (this._mode === 'walk' && uw) {
      this._bubbleTimer -= dt;
      if (this._bubbleTimer <= 0) {
        this._bubbleTimer = 0.35 + Math.random() * 0.6;
        this._playBubble();
      }
    }
  }

  /** Play transient footstep crunch/thud for surface type. */
  _playFootstep(surfaceType) {
    if (!this.ctx) return;
    const prof = FOOTSTEP_PROFILES[surfaceType] || FOOTSTEP_PROFILES.rock;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this._whiteBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = prof.freq * (0.9 + Math.random() * 0.2);
    filter.Q.value = prof.q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(prof.noiseGain * 2.1, now);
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
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.09);
    tGain.gain.setValueAtTime(0.32, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(tGain);
    tGain.connect(this._bus);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /** Play spacecraft/planetary jump warp whoosh on flyTo transitions. */
  playFlyWhoosh(strength = 0.85) {
    this.unlock();
    if (!this.ctx) return;
    const s = Math.max(0.25, Math.min(1.2, strength));
    const now = this.ctx.currentTime;

    // Swept noise whoosh
    const src = this.ctx.createBufferSource();
    src.buffer = this._pinkBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(160, now);
    filter.frequency.exponentialRampToValueAtTime(1150, now + 0.24);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.85);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.45 * s, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this._bus);
    src.start(now);
    src.stop(now + 0.95);

    // Rising sub-bass thrust transient
    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(65, now);
    osc.frequency.exponentialRampToValueAtTime(175, now + 0.28);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.8);
    oGain.gain.setValueAtTime(0.01, now);
    oGain.gain.linearRampToValueAtTime(0.28 * s, now + 0.12);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.82);
    osc.connect(oGain);
    oGain.connect(this._bus);
    osc.start(now);
    osc.stop(now + 0.85);
  }

  /** Play clear feedback chime for Space Quiz answers and UI milestones. */
  playQuizChime(correct = true) {
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = correct ? [523.25, 659.25, 783.99] : [311.13, 246.94];
    notes.forEach((freq, idx) => {
      const t0 = now + idx * 0.085;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = correct ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(correct ? 0.28 : 0.18, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + (correct ? 0.34 : 0.28));
      osc.connect(gain);
      gain.connect(this._bus);
      osc.start(t0);
      osc.stop(t0 + 0.36);
    });
  }

  /** Play landing impact thud scaled by approach speed (0..1). */
  playLandingImpact(strength = 0.5) {
    this.unlock();
    if (!this.ctx) return;
    const s = Math.max(0.25, Math.min(1, strength));
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95 + 60 * s, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.26);
    oGain.gain.setValueAtTime(0.5 * s, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(oGain);
    oGain.connect(this._bus);
    osc.start(now);
    osc.stop(now + 0.3);

    const src = this.ctx.createBufferSource();
    src.buffer = this._whiteBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320 + 600 * s;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.32 * s, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this._bus);
    src.start(now);
    src.stop(now + 0.18);
  }

  /** Play single underwater bubble bloop. */
  _playBubble() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const f0 = 320 + Math.random() * 280;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 2.1, now + 0.1);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this._bus);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  /** Audio is permanently active; keep enabled true and resume AudioContext. */
  setEnabled(_on) {
    this._enabled = true;
    this._vacuumEnabled = true;
    this.unlock();
  }

  /** Set stereo pan (-1..+1, clamped for roll audio feedback). */
  setPan(v) {
    if (!this._panner || !this.ctx) return;
    const clamped = Math.max(-1, Math.min(1, Number(v) || 0));
    this._panner.pan.setTargetAtTime(clamped, this.ctx.currentTime, 0.06);
  }

  setVolume(v) {
    this._volume = Math.max(0.2, Math.min(1.5, v));
    if (this._master && this.ctx) {
      this._master.gain.setTargetAtTime(this._volume, this.ctx.currentTime, 0.05);
    }
  }

  setVacuum(_on) {
    this._vacuumEnabled = true;
  }

  /** Keep audio permanently active (never mutes). */
  toggle() {
    this.unlock();
    return true;
  }
}
