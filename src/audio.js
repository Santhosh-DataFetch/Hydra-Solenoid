/**
 * Procedural Web Audio synthesizer for Delta Noir industrial waterworks cues.
 * Respects autoplay restrictions and initializes cleanly on first user interaction.
 */
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.ambientGain = null;
    this.volume = 0.65;
    this.muted = false;
    this.initialized = false;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.startAmbientBed();
      this.initialized = true;
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  startAmbientBed() {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0.14;
    this.ambientGain.connect(this.masterGain);

    // Filtered water rush noise buffer
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 2.2;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 260;
    filter.Q.value = 0.7;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.28;
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.ambientGain);
    noise.start();

    // Soft facility transformer hum
    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 55;
    const humGain = ctx.createGain();
    humGain.gain.value = 0.08;
    hum.connect(humGain);
    humGain.connect(this.ambientGain);
    hum.start();
  }

  tone(freqStart, freqEnd, duration, type = 'sine', gainPeak = 0.18, delay = 0) {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), t0 + duration);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  playSelect() {
    this.tone(520, 680, 0.07, 'triangle', 0.09);
  }

  playSolenoidPulse() {
    this.tone(175, 58, 0.19, 'triangle', 0.24);
    this.tone(420, 920, 0.16, 'sine', 0.14, 0.02);
  }

  playJunction() {
    this.tone(580, 740, 0.11, 'sine', 0.09);
  }

  playPinStep(isPerfect = true) {
    if (isPerfect) {
      this.tone(660, 880, 0.16, 'triangle', 0.18);
      this.tone(990, 1320, 0.18, 'sine', 0.1, 0.04);
    } else {
      this.tone(520, 620, 0.15, 'triangle', 0.14);
    }
  }

  playLockEngage() {
    this.tone(330, 330, 0.14, 'triangle', 0.16, 0);
    this.tone(495, 495, 0.16, 'triangle', 0.16, 0.08);
    this.tone(660, 990, 0.34, 'sine', 0.18, 0.16);
  }

  playBlocked() {
    this.tone(130, 72, 0.18, 'sawtooth', 0.12);
  }

  playError() {
    this.tone(195, 118, 0.28, 'sawtooth', 0.17);
    this.tone(155, 92, 0.3, 'triangle', 0.14, 0.06);
  }

  playEmpWarning() {
    this.tone(720, 960, 0.16, 'sine', 0.15, 0);
    this.tone(860, 1140, 0.18, 'sine', 0.15, 0.22);
  }

  playEmpDischarge() {
    this.tone(240, 46, 0.42, 'sawtooth', 0.2);
    this.tone(1420, 310, 0.28, 'square', 0.08, 0.02);
  }

  playVictory() {
    this.tone(440, 440, 0.22, 'triangle', 0.15, 0);
    this.tone(554, 554, 0.22, 'triangle', 0.15, 0.11);
    this.tone(659, 659, 0.26, 'triangle', 0.15, 0.22);
    this.tone(880, 880, 0.55, 'sine', 0.18, 0.34);
  }

  playDefeat() {
    this.tone(240, 190, 0.25, 'sawtooth', 0.14, 0);
    this.tone(190, 130, 0.32, 'sawtooth', 0.14, 0.18);
    this.tone(130, 70, 0.5, 'triangle', 0.18, 0.36);
  }
}
