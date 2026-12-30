const BIOME_SCALES = {
  blue: {
    // Dorian A minor (ancient stone catacombs)
    bass: 55, // A1
    notes: [220, 261.63, 293.66, 329.63, 392, 440, 329.63, 293.66],
    wave: 'triangle',
    tempoMs: 520,
    drums: false,
  },
  violet: {
    // Phrygian mysterious chasm
    bass: 49, // G1
    notes: [196, 207.65, 246.94, 293.66, 311.13, 392, 311.13, 207.65],
    wave: 'sine',
    tempoMs: 490,
    drums: false,
  },
  emerald: {
    // Arcane Lydian library & wild gardens
    bass: 65.41, // C2
    notes: [261.63, 329.63, 369.99, 392, 493.88, 523.25, 392, 329.63],
    wave: 'triangle',
    tempoMs: 460,
    drums: false,
  },
  ember: {
    // Driving war-forge E minor
    bass: 41.2, // E1
    notes: [164.81, 196, 246.94, 261.63, 329.63, 246.94, 196, 164.81],
    wave: 'sawtooth',
    tempoMs: 360,
    drums: true,
  },
  boss: {
    // High-energy epic boss theme
    bass: 36.71, // D1
    notes: [146.83, 220, 261.63, 293.66, 349.23, 293.66, 220, 174.61],
    wave: 'sawtooth',
    tempoMs: 260,
    drums: true,
  },
};

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.musicStarted = false;
    this.droneOsc = null;
    this.droneGain = null;
    this.musicTimer = null;
    this.theme = 'blue';
    this.stepIdx = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.42;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.musicStarted) {
      this.startAmbient();
    }
    return this.ctx;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setMusicTheme(theme) {
    const next = BIOME_SCALES[theme] ? theme : 'blue';
    if (this.theme === next) return;
    this.theme = next;
    this.stepIdx = 0;
    if (this.droneOsc && this.ctx) {
      this.droneOsc.frequency.setTargetAtTime(BIOME_SCALES[next].bass, this.ctx.currentTime, 0.25);
    }
    if (this.musicStarted) {
      this.restartSequencer();
    }
  }

  startAmbient() {
    if (this.musicStarted || !this.ctx || !this.master) return;
    this.musicStarted = true;

    const ctx = this.ctx;
    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = 0.065;
    this.droneGain.connect(this.master);

    this.droneOsc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    this.droneOsc.type = 'sawtooth';
    this.droneOsc.frequency.value = BIOME_SCALES[this.theme].bass;
    filter.type = 'lowpass';
    filter.frequency.value = 155;
    this.droneOsc.connect(filter);
    filter.connect(this.droneGain);
    this.droneOsc.start();

    this.restartSequencer();
  }

  restartSequencer() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    const cfg = BIOME_SCALES[this.theme] || BIOME_SCALES.blue;

    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      const activeCfg = BIOME_SCALES[this.theme] || BIOME_SCALES.blue;
      const now = this.ctx.currentTime;
      const step = this.stepIdx++;

      // Medieval lute / harp melody note
      const noteFreq = activeCfg.notes[step % activeCfg.notes.length];
      const osc = this.ctx.createOscillator();
      const lpf = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = activeCfg.wave;
      osc.frequency.setValueAtTime(noteFreq, now);
      lpf.type = 'lowpass';
      lpf.frequency.value = activeCfg.wave === 'sawtooth' ? 950 : 2200;

      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(activeCfg.drums ? 0.042 : 0.036, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

      osc.connect(lpf);
      lpf.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.75);

      // Harmony fifth every 4 beats
      if (step % 4 === 0) {
        const harm = this.ctx.createOscillator();
        const hg = this.ctx.createGain();
        harm.type = 'triangle';
        harm.frequency.setValueAtTime(noteFreq * 0.5, now);
        hg.gain.setValueAtTime(0.0001, now);
        hg.gain.exponentialRampToValueAtTime(0.032, now + 0.05);
        hg.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
        harm.connect(hg);
        hg.connect(this.master);
        harm.start(now);
        harm.stop(now + 1.2);
      }

      // Medieval war-drum pulse on Ember & Boss themes
      if (activeCfg.drums && step % 2 === 0) {
        this.tone({
          freq: step % 4 === 0 ? 92 : 68,
          endFreq: 34,
          type: 'sine',
          duration: 0.16,
          volume: step % 4 === 0 ? 0.12 : 0.075,
        });
      }
    }, cfg.tempoMs);
  }

  tone({ freq = 440, endFreq = null, type = 'sine', duration = 0.14, volume = 0.25, delay = 0 }) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
    }
    gain.gain.setValueAtTime(Math.max(0.0001, volume), t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  noise({ duration = 0.12, filterFreq = 1200, filterType = 'bandpass', volume = 0.2 }) {
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start();
  }

  playFootstep() {
    this.noise({ duration: 0.04, filterFreq: 420, filterType: 'lowpass', volume: 0.07 });
  }

  playJump(isDouble = false) {
    if (isDouble) {
      this.tone({ freq: 340, endFreq: 720, type: 'triangle', duration: 0.16, volume: 0.22 });
      this.tone({ freq: 510, endFreq: 960, type: 'sine', duration: 0.14, volume: 0.14, delay: 0.03 });
    } else {
      this.tone({ freq: 210, endFreq: 460, type: 'triangle', duration: 0.13, volume: 0.2 });
    }
  }

  playWallJump() {
    this.noise({ duration: 0.08, filterFreq: 850, filterType: 'bandpass', volume: 0.18 });
    this.tone({ freq: 280, endFreq: 620, type: 'triangle', duration: 0.14, volume: 0.2 });
  }

  playLand() {
    this.noise({ duration: 0.07, filterFreq: 320, filterType: 'lowpass', volume: 0.14 });
  }

  playSwordSwing(comboStep = 0) {
    const filterFreq = comboStep === 2 ? 1200 : 1950;
    this.noise({ duration: comboStep === 2 ? 0.16 : 0.11, filterFreq, filterType: 'bandpass', volume: 0.25 });
    this.tone({
      freq: comboStep === 2 ? 240 : 340 + comboStep * 60,
      endFreq: comboStep === 2 ? 95 : 140,
      type: 'sawtooth',
      duration: comboStep === 2 ? 0.14 : 0.09,
      volume: 0.1,
    });
  }

  playHit(heavy = false) {
    this.noise({ duration: heavy ? 0.18 : 0.1, filterFreq: heavy ? 680 : 1100, filterType: 'lowpass', volume: 0.3 });
    this.tone({ freq: heavy ? 170 : 250, endFreq: 65, type: 'square', duration: heavy ? 0.18 : 0.11, volume: 0.2 });
  }

  playBlock() {
    this.noise({ duration: 0.08, filterFreq: 2400, filterType: 'bandpass', volume: 0.24 });
    this.tone({ freq: 520, endFreq: 290, type: 'square', duration: 0.1, volume: 0.18 });
  }

  playParry() {
    this.tone({ freq: 880, endFreq: 1320, type: 'triangle', duration: 0.22, volume: 0.28 });
    this.tone({ freq: 1760, endFreq: 1180, type: 'sine', duration: 0.28, volume: 0.22, delay: 0.02 });
  }

  playLever() {
    this.noise({ duration: 0.16, filterFreq: 600, filterType: 'lowpass', volume: 0.28 });
    this.tone({ freq: 220, endFreq: 330, type: 'triangle', duration: 0.22, volume: 0.22 });
  }

  playChest() {
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      this.tone({ freq: f, type: 'triangle', duration: 0.24, volume: 0.2, delay: i * 0.06 });
    });
  }

  playExplosion() {
    this.noise({ duration: 0.36, filterFreq: 280, filterType: 'lowpass', volume: 0.45 });
    this.tone({ freq: 130, endFreq: 32, type: 'sawtooth', duration: 0.36, volume: 0.34 });
  }

  playUpdraft() {
    this.noise({ duration: 0.24, filterFreq: 1700, filterType: 'bandpass', volume: 0.2 });
    this.tone({ freq: 320, endFreq: 860, type: 'sine', duration: 0.24, volume: 0.18 });
  }

  playHurt() {
    this.tone({ freq: 185, endFreq: 65, type: 'sawtooth', duration: 0.24, volume: 0.3 });
    this.noise({ duration: 0.16, filterFreq: 550, filterType: 'lowpass', volume: 0.22 });
  }

  playDash() {
    this.noise({ duration: 0.15, filterFreq: 2400, filterType: 'highpass', volume: 0.18 });
    this.tone({ freq: 480, endFreq: 220, type: 'sine', duration: 0.14, volume: 0.14 });
  }

  playCoin() {
    this.tone({ freq: 987.77, endFreq: 1318.5, type: 'sine', duration: 0.14, volume: 0.18 });
  }

  playGem() {
    this.tone({ freq: 784, type: 'triangle', duration: 0.12, volume: 0.2 });
    this.tone({ freq: 1174, type: 'sine', duration: 0.2, volume: 0.18, delay: 0.06 });
  }

  playKey() {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, i) => {
      this.tone({ freq: f, type: 'triangle', duration: 0.28, volume: 0.22, delay: i * 0.07 });
    });
  }

  playHeal() {
    this.tone({ freq: 440, type: 'sine', duration: 0.16, volume: 0.2 });
    this.tone({ freq: 554.37, type: 'sine', duration: 0.18, volume: 0.2, delay: 0.08 });
    this.tone({ freq: 659.25, type: 'sine', duration: 0.25, volume: 0.22, delay: 0.16 });
  }

  playCheckpoint() {
    this.noise({ duration: 0.22, filterFreq: 900, filterType: 'bandpass', volume: 0.2 });
    this.tone({ freq: 392, type: 'triangle', duration: 0.22, volume: 0.2 });
    this.tone({ freq: 587.33, type: 'triangle', duration: 0.35, volume: 0.22, delay: 0.09 });
  }

  playCrateBreak() {
    this.noise({ duration: 0.16, filterFreq: 650, filterType: 'bandpass', volume: 0.28 });
    this.tone({ freq: 150, endFreq: 70, type: 'triangle', duration: 0.12, volume: 0.2 });
  }

  playBossSlam() {
    this.noise({ duration: 0.32, filterFreq: 260, filterType: 'lowpass', volume: 0.42 });
    this.tone({ freq: 110, endFreq: 38, type: 'sawtooth', duration: 0.34, volume: 0.32 });
  }

  playPortalOpen() {
    [329.63, 440, 523.25, 659.25, 880].forEach((f, i) => {
      this.tone({ freq: f, type: 'sine', duration: 0.4, volume: 0.18, delay: i * 0.08 });
    });
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const delays = [0, 0.11, 0.22, 0.34, 0.52, 0.66];
    notes.forEach((f, i) => {
      this.tone({ freq: f, type: 'triangle', duration: 0.38, volume: 0.24, delay: delays[i] });
    });
  }

  playGameOver() {
    [293.66, 261.63, 220, 174.61].forEach((f, i) => {
      this.tone({ freq: f, type: 'sawtooth', duration: 0.32, volume: 0.18, delay: i * 0.18 });
    });
  }

  playLevelUp() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      this.tone({ freq: f, type: 'triangle', duration: 0.34, volume: 0.24, delay: i * 0.065 });
    });
  }

  playWhirlwind() {
    this.noise({ duration: 0.34, filterFreq: 1850, filterType: 'bandpass', volume: 0.32 });
    this.tone({ freq: 260, endFreq: 680, type: 'sawtooth', duration: 0.18, volume: 0.16 });
    this.tone({ freq: 520, endFreq: 220, type: 'triangle', duration: 0.22, volume: 0.18, delay: 0.12 });
  }

  playMeteorCharge() {
    this.tone({ freq: 180, endFreq: 760, type: 'sawtooth', duration: 0.36, volume: 0.22 });
    this.noise({ duration: 0.3, filterFreq: 1200, filterType: 'bandpass', volume: 0.2 });
  }

  playMeteorImpact() {
    this.noise({ duration: 0.55, filterFreq: 220, filterType: 'lowpass', volume: 0.52 });
    this.tone({ freq: 140, endFreq: 28, type: 'sawtooth', duration: 0.52, volume: 0.4 });
    this.tone({ freq: 440, endFreq: 95, type: 'square', duration: 0.32, volume: 0.2, delay: 0.03 });
  }
}
