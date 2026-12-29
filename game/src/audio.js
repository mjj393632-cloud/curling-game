// Procedural sound, all WebAudio: granite rumble while a stone runs, the
// clack of a take-out, brush swishes while sweeping, and a small chime when
// an end is scored. No audio files, nothing loaded.

export class RinkAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rumbleGain = null;
    this.brushGain = null;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.rumbleGain = this.loopedNoise(90, "lowpass", 0.9);
    this.brushGain = this.loopedNoise(2600, "bandpass", 0.7);
  }

  loopedNoise(frequency, type, q) {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    return gain;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.9;
  }

  // Called every frame while stones move: speed drives the rumble.
  updateStoneRumble(fastestSpeed, sweeping) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rumble = Math.min(0.22, fastestSpeed * 0.035);
    this.rumbleGain.gain.setTargetAtTime(rumble, t, 0.08);
    this.brushGain.gain.setTargetAtTime(sweeping ? 0.055 : 0, t, 0.05);
  }

  stoneClack(strength) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    // Granite knock: a short noise burst over a low sine thock.
    const burst = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.07, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    burst.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 1900;
    const gain = ctx.createGain();
    gain.gain.value = 0.12 + strength * 0.5;
    burst.connect(filter).connect(gain).connect(this.master);
    burst.start(t);
    const thock = ctx.createOscillator();
    thock.type = "sine";
    thock.frequency.setValueAtTime(210, t);
    thock.frequency.exponentialRampToValueAtTime(90, t + 0.09);
    const thockGain = ctx.createGain();
    thockGain.gain.setValueAtTime(0.1 + strength * 0.35, t);
    thockGain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    thock.connect(thockGain).connect(this.master);
    thock.start(t);
    thock.stop(t + 0.12);
  }

  deliveryWhoosh() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const source = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.35, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / data.length) * Math.PI);
    }
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(500, t);
    filter.frequency.exponentialRampToValueAtTime(1500, t + 0.3);
    const gain = ctx.createGain();
    gain.gain.value = 0.12;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t);
  }

  scoreChime(points) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const count = Math.min(notes.length, 1 + points);
    for (let i = 0; i < count; i++) {
      const t = ctx.currentTime + i * 0.13;
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = notes[i];
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      osc.stop(t + 0.75);
    }
  }

  crowdSwell() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const source = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 1.4, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const envelope = Math.sin((i / data.length) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * envelope;
    }
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 900;
    filter.Q.value = 0.5;
    const gain = ctx.createGain();
    gain.gain.value = 0.1;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(t);
  }

  uiClick() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.value = 880;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.09);
  }
}
