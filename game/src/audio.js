// All sound is synthesized here with WebAudio: no files, no network.
(function () {
  const RF = (window.RF = window.RF || {});

  RF.Audio = class Audio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuf = null;
      this.muted = false;
    }

    ensure() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return this.ctx; }
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.34;
        this.master.connect(this.ctx.destination);
        const len = this.ctx.sampleRate * 1.2;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch (e) { this.ctx = null; }
      return this.ctx;
    }

    now() { return this.ctx ? this.ctx.currentTime : 0; }

    tone(freq, dur, type, gain, slideTo) {
      const ctx = this.ensure();
      if (!ctx || this.muted) return;
      try {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = type || 'sine';
        const t = this.now();
        o.frequency.setValueAtTime(freq, t);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain || .12), t + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.master);
        o.start(t); o.stop(t + dur + .02);
      } catch (e) {}
    }

    noise(dur, freq, gain, type) {
      const ctx = this.ensure();
      if (!ctx || this.muted || !this.noiseBuf) return;
      try {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuf;
        const f = ctx.createBiquadFilter();
        f.type = type || 'bandpass';
        f.frequency.value = freq || 900;
        f.Q.value = 1.2;
        const g = ctx.createGain();
        const t = this.now();
        g.gain.setValueAtTime(Math.max(0.0002, gain || .18), t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        src.connect(f); f.connect(g); g.connect(this.master);
        src.start(t); src.stop(t + dur + .02);
      } catch (e) {}
    }

    tap() { this.noise(.055, 1400, .10); }
    breakBlock() { this.noise(.16, 620, .2); this.tone(150, .12, 'triangle', .07, 90); }
    place() { this.tone(220, .1, 'triangle', .12, 320); this.noise(.07, 500, .09); }
    crumbleWave() { this.tone(52, 1.1, 'sawtooth', .06, 34); this.noise(.7, 190, .1, 'lowpass'); }
    fall() { this.tone(70, .35, 'triangle', .05, 42); }
    freeze() { this.tone(880, .35, 'sine', .07, 1420); this.tone(1320, .3, 'sine', .04, 1760); }
    pickup() { this.tone(520, .3, 'sine', .12, 1040); this.tone(780, .36, 'sine', .07, 1560); }
    dustPickup() { this.tone(300, .18, 'sine', .1, 620); }
    hurt() { this.tone(120, .5, 'sawtooth', .1, 55); this.noise(.4, 300, .12); }
    portal() { [220, 330, 440, 660].forEach((f, i) => setTimeout(() => this.tone(f, .9, 'sine', .07, f * 1.5), i * 110)); }
    win() { [261, 329, 392, 523].forEach((f, i) => setTimeout(() => this.tone(f, 1.4, 'triangle', .085, f), i * 150)); }
    click() { this.tone(440, .05, 'square', .04); }
  };
})();
