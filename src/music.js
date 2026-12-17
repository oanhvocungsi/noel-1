// Original eight-bar music-box waltz with warm bell harmonics.
const bars = [
  [50, 57, 66, 78, 81, 85, 86, 81, 0],
  [45, 57, 64, 76, 81, 83, 85, 76, 0],
  [47, 54, 62, 74, 78, 81, 83, 81, 78],
  [43, 55, 62, 79, 0, 78, 76, 0, 0],
  [50, 57, 66, 78, 81, 85, 86, 88, 90],
  [47, 54, 62, 86, 0, 85, 83, 81, 78],
  [43, 55, 62, 79, 83, 86, 85, 81, 76],
  [45, 52, 61, 78, 0, 76, 74, 0, 0],
];

export class Music {
  muted = false;

  unlock() {
    if (!window.AudioContext) return;
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext());
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.75;
      this.master.connect(ctx.destination);
    }
    this.ctx.resume().catch(() => {});
  }

  setMuted(value) {
    this.muted = value;
    if (this.ctx) {
      this.master.gain.setTargetAtTime(value ? 0 : 0.75, this.ctx.currentTime, 0.03);
    }
  }

  note(key, time, duration, volume, bright = true) {
    const ctx = this.ctx;
    if (!ctx || !key) return;
    for (const [ratio, amount] of bright
      ? [
          [1, 1],
          [2.004, 0.31],
          [3.01, 0.075],
        ]
      : [[1, 1]]) {
      const osc = ctx.createOscillator();
      const envelope = ctx.createGain();
      osc.frequency.value = 440 * 2 ** ((key - 69) / 12) * ratio;
      const gain = envelope.gain;
      gain.setValueAtTime(0, time);
      gain.linearRampToValueAtTime(volume * amount, time + (bright ? 0.009 : 0.24));
      gain.exponentialRampToValueAtTime(0.00001, time + duration / Math.sqrt(ratio));
      osc.connect(envelope).connect(this.master);
      osc.start(time);
      osc.stop(time + duration);
    }
  }

  chime(key = 81) {
    if (!this.ctx) return;
    this.note(key, this.ctx.currentTime, 1.5, 0.085);
    this.note(key + 7, this.ctx.currentTime + 0.115, 1.5, 0.042);
  }

  start() {
    this.unlock();
    if (!this.ctx || this.timer) return;
    this.beat = 0;
    this.at = this.ctx.currentTime + 0.04;
    const schedule = () => {
      const now = this.ctx.currentTime;
      if (this.at < now) this.at = now;
      while (this.at < now + 0.27) {
        const n = this.beat % 6;
        const bar = bars[Math.floor(this.beat / 6) % bars.length];
        if (n === 0) {
          for (const key of bar.slice(0, 3)) this.note(key, this.at, 3.15, 0.025, false);
        }
        if (n % 2 === 0) this.note(bar[n / 2], this.at, 1.65, 0.038);
        this.note(bar[n + 3], this.at, 1.84, 0.045);
        this.at += 0.34;
        this.beat++;
      }
    };
    schedule();
    this.timer = setInterval(schedule, 125);
  }

  stop() {
    clearInterval(this.timer);
    this.timer = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
