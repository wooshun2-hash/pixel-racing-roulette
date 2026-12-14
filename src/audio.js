/* ==========================================================================
   PIXEL GRAND PRIX — 16-BIT CHIPTUNE WEB AUDIO SYNTHESIZER
   ========================================================================== */

(function () {
  window.PixelRace = window.PixelRace || {};

  class RetroAudio {
    constructor() {
      this.ctx = null;
      this.sfxEnabled = true;
      this.bgmEnabled = true;
      this.bgmTimer = null;
      this.bgmStep = 0;
      this.bgmFast = false;
      this.noiseBuffer = null;
      this.lastPlayed = {};
    }

    _ensureCtx() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
        this._buildNoiseBuffer();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    _buildNoiseBuffer() {
      const ctx = this.ctx;
      const len = ctx.sampleRate * 0.6;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    _canPlay(key, minGapMs) {
      const now = performance.now();
      if (this.lastPlayed[key] && now - this.lastPlayed[key] < minGapMs) return false;
      this.lastPlayed[key] = now;
      return true;
    }

    setSfx(on) {
      this.sfxEnabled = !!on;
    }

    setBgm(on) {
      this.bgmEnabled = !!on;
      if (!this.bgmEnabled) {
        this.stopBgm();
      }
    }

    playClick() {
      if (!this.sfxEnabled) return;
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(660, t);
      osc.frequency.exponentialRampToValueAtTime(990, t + 0.045);
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    }

    playCountdown(isGo) {
      if (!this.sfxEnabled) return;
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const t = ctx.currentTime;
      const freqs = isGo ? [523.25, 659.25, 783.99, 1046.5] : [330];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(f, t + idx * 0.02);
        gain.gain.setValueAtTime(isGo ? 0.08 : 0.1, t + idx * 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + (isGo ? 0.42 : 0.22));
        osc.connect(gain).connect(ctx.destination);
        osc.start(t + idx * 0.02);
        osc.stop(t + (isGo ? 0.45 : 0.24));
      });
    }

    playBoost() {
      if (!this.sfxEnabled || !this._canPlay('boost', 180)) return;
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const t = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(260, t);
      osc.frequency.exponentialRampToValueAtTime(1180, t + 0.26);
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    }

    playExplosion() {
      if (!this.sfxEnabled || !this._canPlay('boom', 210)) return;
      const ctx = this._ensureCtx();
      if (!ctx || !this.noiseBuffer) return;
      const t = ctx.currentTime;

      // Filtered white-noise blast
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(950, t);
      filter.frequency.exponentialRampToValueAtTime(110, t + 0.36);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.16, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);

      src.connect(filter).connect(nGain).connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.4);

      // Punchy bass drop
      const osc = ctx.createOscillator();
      const oGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.28);
      oGain.gain.setValueAtTime(0.16, t);
      oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(oGain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    }

    playSlip() {
      if (!this.sfxEnabled || !this._canPlay('slip', 220)) return;
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const t = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.linearRampToValueAtTime(520, t + 0.08);
      osc.frequency.linearRampToValueAtTime(760, t + 0.16);
      osc.frequency.linearRampToValueAtTime(380, t + 0.28);

      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.32);
    }

    playLap() {
      if (!this.sfxEnabled) return;
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const t = ctx.currentTime;
      const notes = [587.33, 739.99, 880, 1174.66];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(f, t + i * 0.065);
        g.gain.setValueAtTime(0.07, t + i * 0.065);
        g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.065 + 0.15);
        osc.connect(g).connect(ctx.destination);
        osc.start(t + i * 0.065);
        osc.stop(t + i * 0.065 + 0.16);
      });
    }

    playVictory() {
      if (!this.sfxEnabled) return;
      const ctx = this._ensureCtx();
      if (!ctx) return;
      const t = ctx.currentTime;
      const melody = [
        [523.25, 0.0, 0.12],
        [659.25, 0.12, 0.12],
        [783.99, 0.24, 0.12],
        [1046.5, 0.36, 0.26],
        [783.99, 0.64, 0.12],
        [1046.5, 0.78, 0.45],
      ];
      for (const [f, off, dur] of melody) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(f, t + off);
        g.gain.setValueAtTime(0.08, t + off);
        g.gain.exponentialRampToValueAtTime(0.001, t + off + dur);
        osc.connect(g).connect(ctx.destination);
        osc.start(t + off);
        osc.stop(t + off + dur + 0.02);
      }
    }

    // Energetic 16-bit Arcade Racing BGM Sequencer
    startBgm(fastMode) {
      this.bgmFast = !!fastMode;
      this.stopBgm();
      if (!this.bgmEnabled) return;
      const ctx = this._ensureCtx();
      if (!ctx) return;

      const bassSeq = [
        130.81, 130.81, 196.0, 130.81, 146.83, 146.83, 220.0, 146.83,
        164.81, 164.81, 246.94, 164.81, 174.61, 196.0, 220.0, 196.0,
      ];
      const leadSeq = [
        523.25, 0, 659.25, 587.33, 523.25, 0, 392.0, 440.0,
        523.25, 659.25, 783.99, 0, 659.25, 587.33, 523.25, 0,
        587.33, 0, 659.25, 783.99, 880.0, 0, 783.99, 659.25,
        587.33, 523.25, 440.0, 523.25, 587.33, 0, 783.99, 0,
      ];

      const stepMs = this.bgmFast ? 112 : 138;
      this.bgmTimer = setInterval(() => {
        if (!this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
        const t = this.ctx.currentTime;
        const step = this.bgmStep++;

        // Bass note (triangle)
        const bFreq = bassSeq[step % bassSeq.length];
        const bOsc = this.ctx.createOscillator();
        const bGain = this.ctx.createGain();
        bOsc.type = 'triangle';
        bOsc.frequency.setValueAtTime(bFreq, t);
        bGain.gain.setValueAtTime(0.05, t);
        bGain.gain.exponentialRampToValueAtTime(0.001, t + stepMs / 1000 * 0.9);
        bOsc.connect(bGain).connect(this.ctx.destination);
        bOsc.start(t);
        bOsc.stop(t + stepMs / 1000);

        // Chiptune lead (square)
        const lFreq = leadSeq[step % leadSeq.length];
        if (lFreq > 0) {
          const lOsc = this.ctx.createOscillator();
          const lGain = this.ctx.createGain();
          lOsc.type = 'square';
          lOsc.frequency.setValueAtTime(lFreq, t);
          lGain.gain.setValueAtTime(0.026, t);
          lGain.gain.exponentialRampToValueAtTime(0.001, t + stepMs / 1000 * 0.85);
          lOsc.connect(lGain).connect(this.ctx.destination);
          lOsc.start(t);
          lOsc.stop(t + stepMs / 1000);
        }
      }, stepMs);
    }

    stopBgm() {
      if (this.bgmTimer) {
        clearInterval(this.bgmTimer);
        this.bgmTimer = null;
      }
    }
  }

  window.PixelRace.Audio = new RetroAudio();
})();
