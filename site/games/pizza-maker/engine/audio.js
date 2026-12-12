// Playful Web Audio API synthesizer + optional gentle forest melody + persistent mute
(function (root) {
  const MUTE_KEY = "kidzone_forest_pizza_muted";

  class PizzaAudio {
    constructor() {
      this.ctx = null;
      this.muted = localStorage.getItem(MUTE_KEY) === "1";
      this.musicEnabled = false;
      this._musicTimer = null;
      this._noteIndex = 0;
      this._melody = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 659.25];
    }

    unlock() {
      if (this.muted) return;
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (AC) this.ctx = new AC();
        }
        if (this.ctx && this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
      } catch {}
    }

    toggleMute() {
      this.muted = !this.muted;
      localStorage.setItem(MUTE_KEY, this.muted ? "1" : "0");
      if (this.muted) this.stopMusic();
      else this.unlock();
      return this.muted;
    }

    toggleMusic() {
      this.musicEnabled = !this.musicEnabled;
      if (this.musicEnabled && !this.muted) {
        this.unlock();
        this.startMusic();
      } else {
        this.stopMusic();
      }
      return this.musicEnabled;
    }

    startMusic() {
      this.stopMusic();
      if (this.muted || !this.musicEnabled) return;
      this._musicTimer = setInterval(() => {
        if (this.muted || !this.musicEnabled) return;
        const f = this._melody[this._noteIndex++ % this._melody.length];
        this._tone(f, 0.16, "triangle", 0.025);
      }, 440);
    }

    stopMusic() {
      if (this._musicTimer) {
        clearInterval(this._musicTimer);
        this._musicTimer = null;
      }
    }

    _tone(freq, duration = 0.08, type = "sine", gainVal = 0.08) {
      if (this.muted) return;
      this.unlock();
      if (!this.ctx) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(gainVal, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + duration);
      } catch {}
    }

    playMix(p) { this._tone(210 + p * 1.1, 0.06, "sine", 0.07); }
    playKnead(p) { this._tone(175 + p * 1.3, 0.07, "sine", 0.09); }
    playRoll(p) { this._tone(240 + p * 1.0, 0.06, "triangle", 0.07); }
    playFire() { this._tone(160 + Math.random() * 60, 0.09, "triangle", 0.08); }
    playSauce() { this._tone(280 + Math.random() * 50, 0.05, "triangle", 0.05); }
    playChop() { this._tone(540 + Math.random() * 80, 0.055, "square", 0.05); }
    playPop() { this._tone(440 + Math.random() * 140, 0.08, "sine", 0.09); }
    playShake() { this._tone(620 + Math.random() * 160, 0.035, "triangle", 0.045); }
    playBoop() { this._tone(220, 0.1, "sine", 0.07); }
    playStageChime() {
      this._tone(523.25, 0.12, "triangle", 0.09);
      setTimeout(() => this._tone(659.25, 0.15, "triangle", 0.09), 90);
    }
    playKissAndMedal() {
      this._tone(680, 0.07, "sine", 0.09);
      setTimeout(() => this._tone(880, 0.09, "sine", 0.09), 70);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        setTimeout(() => this._tone(f, 0.18, "triangle", 0.1), 180 + i * 105);
      });
    }

    destroy() {
      this.stopMusic();
      if (this.ctx && typeof this.ctx.close === "function") {
        this.ctx.close().catch(() => {});
        this.ctx = null;
      }
    }
  }

  root.PizzaAudio = PizzaAudio;
}(typeof self !== "undefined" ? self : this));
