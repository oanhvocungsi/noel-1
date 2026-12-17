// Bộ phát nhạc nền liên tục (hỗ trợ cả giai điệu tự tổng hợp Web Audio lẫn file MP3 trong playlist.js)
// Chạy xuyên suốt từ lúc bấm "Bắt đầu" tới hết cảnh kết, có nút tắt/bật và đổi bài.
import { PLAYLIST } from './playlist.js';

// Jingle Bells (giai điệu gốc 1857 - nhịp 4/4 tươi vui, khóa C trưởng, 1 bước = nốt móc đơn)
// Mỗi mục: [giai điệu MIDI (0=nghỉ), nốt trầm MIDI (0=nghỉ), hợp âm hoặc 0, có lắc lục lạc]
const JINGLE_STEPS = [
  // Ô 1: E E E -
  [76, 48, [60, 64, 67], 1], [0, 0, 0, 0], [76, 0, 0, 1], [0, 0, 0, 0],
  [76, 55, [60, 64, 67], 1], [0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 0, 0],
  // Ô 2: E E E -
  [76, 48, [60, 64, 67], 1], [0, 0, 0, 0], [76, 0, 0, 1], [0, 0, 0, 0],
  [76, 55, [60, 64, 67], 1], [0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 0, 0],
  // Ô 3: E G C D
  [76, 48, [60, 64, 67], 1], [0, 0, 0, 0], [79, 0, 0, 1], [0, 0, 0, 0],
  [72, 55, [60, 64, 67], 1], [0, 0, 0, 0], [74, 0, 0, 1], [0, 0, 0, 0],
  // Ô 4: E - - -
  [76, 48, [60, 64, 67], 1], [0, 0, 0, 0], [0, 52, 0, 1], [0, 0, 0, 0],
  [0, 55, [60, 64, 67], 1], [0, 0, 0, 0], [0, 52, 0, 1], [0, 0, 0, 0],
  // Ô 5: F F F F
  [77, 53, [60, 65, 69], 1], [0, 0, 0, 0], [77, 0, 0, 1], [0, 0, 0, 0],
  [77, 48, [60, 65, 69], 1], [0, 0, 0, 0], [77, 0, 0, 1], [0, 0, 0, 0],
  // Ô 6: F E E E
  [77, 48, [60, 64, 67], 1], [0, 0, 0, 0], [76, 0, 0, 1], [0, 0, 0, 0],
  [76, 55, [60, 64, 67], 1], [0, 0, 0, 0], [76, 0, 0, 1], [76, 0, 0, 0],
  // Ô 7: E D D E
  [76, 50, [62, 66, 69], 1], [0, 0, 0, 0], [74, 0, 0, 1], [0, 0, 0, 0],
  [74, 57, [62, 66, 69], 1], [0, 0, 0, 0], [76, 0, 0, 1], [0, 0, 0, 0],
  // Ô 8: D - G -
  [74, 55, [59, 62, 67], 1], [0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 0, 0],
  [79, 55, [59, 62, 65], 1], [0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 0, 0],
  // Ô 9..14 lặp lại và kết về C
  [76, 48, [60, 64, 67], 1], [0, 0, 0, 0], [76, 0, 0, 1], [0, 0, 0, 0],
  [76, 55, [60, 64, 67], 1], [0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 0, 0],
  [76, 48, [60, 64, 67], 1], [0, 0, 0, 0], [76, 0, 0, 1], [0, 0, 0, 0],
  [76, 55, [60, 64, 67], 1], [0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 0, 0],
  [76, 48, [60, 64, 67], 1], [0, 0, 0, 0], [79, 0, 0, 1], [0, 0, 0, 0],
  [72, 55, [60, 64, 67], 1], [0, 0, 0, 0], [74, 0, 0, 1], [0, 0, 0, 0],
  [76, 48, [60, 64, 67], 1], [0, 0, 0, 0], [0, 52, 0, 1], [0, 0, 0, 0],
  [0, 55, [60, 64, 67], 1], [0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 0, 0],
  [77, 53, [60, 65, 69], 1], [0, 0, 0, 0], [77, 0, 0, 1], [0, 0, 0, 0],
  [77, 48, [60, 65, 69], 1], [0, 0, 0, 0], [77, 0, 0, 1], [0, 0, 0, 0],
  [77, 48, [60, 64, 67], 1], [0, 0, 0, 0], [76, 0, 0, 1], [0, 0, 0, 0],
  [76, 55, [60, 64, 67], 1], [0, 0, 0, 0], [76, 0, 0, 1], [76, 0, 0, 0],
  [79, 55, [59, 62, 67], 1], [0, 0, 0, 0], [79, 0, 0, 1], [0, 0, 0, 0],
  [77, 55, [59, 65, 67], 1], [0, 0, 0, 0], [74, 0, 0, 1], [0, 0, 0, 0],
  [72, 48, [60, 64, 67], 1], [0, 0, 0, 0], [0, 55, 0, 1], [0, 0, 0, 0],
  [84, 48, [60, 64, 67], 1], [0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 0, 0],
];

// We Wish You a Merry Christmas (truyền thống - nhịp 3/4, khóa G trưởng, bước = móc đơn)
const WISH_STEPS = [
  [67, 0, 0, 0], [0, 0, 0, 0],
  [72, 48, [60, 64, 67], 1], [0, 0, 0, 0], [72, 0, 0, 0], [74, 0, 0, 0], [72, 0, 0, 1], [71, 0, 0, 0],
  [69, 53, [60, 65, 69], 1], [0, 0, 0, 0], [69, 0, 0, 0], [0, 0, 0, 0], [69, 0, 0, 1], [0, 0, 0, 0],
  [74, 50, [62, 65, 69], 1], [0, 0, 0, 0], [74, 0, 0, 0], [76, 0, 0, 0], [74, 0, 0, 1], [72, 0, 0, 0],
  [71, 55, [59, 62, 67], 1], [0, 0, 0, 0], [67, 0, 0, 0], [0, 0, 0, 0], [67, 0, 0, 1], [0, 0, 0, 0],
  [76, 52, [60, 64, 67], 1], [0, 0, 0, 0], [76, 0, 0, 0], [77, 0, 0, 0], [76, 0, 0, 1], [74, 0, 0, 0],
  [72, 53, [60, 65, 69], 1], [0, 0, 0, 0], [69, 0, 0, 0], [0, 0, 0, 0], [67, 0, 0, 1], [67, 0, 0, 0],
  [69, 50, [62, 65, 69], 1], [0, 0, 0, 0], [74, 55, [59, 62, 67], 1], [0, 0, 0, 0], [71, 0, 0, 0], [0, 0, 0, 0],
  [72, 48, [60, 64, 67], 1], [0, 0, 0, 0], [0, 0, 0, 1], [0, 0, 0, 0],
];

// Đêm Hồng Tuyết (Hộp nhạc 8 ô nhịp tự viết)
const WALTZ_BARS = [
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
  constructor(playlist = PLAYLIST) {
    this.playlist = playlist;
    this.trackIndex = 0;
    this.muted = false;
    this.playing = false;
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
    this.timer = null;
    this.audioEl = null;
    this.beat = 0;
    this.at = 0;
  }

  get currentTrack() {
    return this.playlist[this.trackIndex] || this.playlist[0];
  }

  unlock() {
    if (!window.AudioContext) return;
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext());
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;
      this.master.connect(ctx.destination);
      // Buffer nhiễu trắng ngắn làm tiếng chuông lục lạc sleigh bells
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.09), ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.35));
      this.noiseBuf = buf;
    }
    this.ctx.resume().catch(() => {});
  }

  setMuted(value) {
    this.muted = value;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(value ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
    if (this.audioEl) {
      this.audioEl.muted = value;
    }
  }

  note(key, time, duration, volume, style = 'bell') {
    const ctx = this.ctx;
    if (!ctx || !key) return;
    const freq = 440 * 2 ** ((key - 69) / 12);
    const partials =
      style === 'bell'
        ? [[1, 1, 'sine'], [2.003, 0.3, 'sine'], [3.01, 0.08, 'sine']]
        : style === 'glock'
          ? [[1, 1, 'triangle'], [2, 0.28, 'sine'], [4.02, 0.06, 'sine']]
          : [[1, 1, 'sine']];

    for (const [ratio, amount, type] of partials) {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq * ratio;
      const g = env.gain;
      g.setValueAtTime(0.0001, time);
      g.linearRampToValueAtTime(volume * amount, time + (style === 'pad' ? 0.06 : 0.008));
      g.exponentialRampToValueAtTime(0.0001, time + duration / Math.sqrt(ratio));
      osc.connect(env).connect(this.master);
      osc.start(time);
      osc.stop(time + duration + 0.02);
    }
  }

  sleighBell(time, volume = 0.038) {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuf) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 6400;
    bp.Q.value = 3.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(volume, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.085);
    src.connect(bp).connect(g).connect(this.master);
    src.start(time);
    src.stop(time + 0.09);
  }

  chime(key = 81) {
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.note(key, now, 1.35, 0.09, 'bell');
    this.note(key + 7, now + 0.1, 1.35, 0.048, 'bell');
  }

  start() {
    this.unlock();
    if (this.playing) return;
    this.playing = true;
    this._playCurrent();
  }

  nextTrack() {
    this.trackIndex = (this.trackIndex + 1) % this.playlist.length;
    if (this.playing) {
      this._stopPlaybackOnly();
      this._playCurrent();
    }
    this.chime(84);
    return this.currentTrack;
  }

  _stopPlaybackOnly() {
    clearInterval(this.timer);
    this.timer = null;
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.currentTime = 0;
      this.audioEl = null;
    }
  }

  _playCurrent() {
    const track = this.currentTrack;
    if (!track) return;
    if (track.src) {
      const a = new Audio(track.src);
      a.loop = true;
      a.volume = 0.5;
      a.muted = this.muted;
      a.play().catch(() => {});
      this.audioEl = a;
      return;
    }
    if (!this.ctx) return;
    this.beat = 0;
    this.at = this.ctx.currentTime + 0.05;

    const schedule = () => {
      if (!this.ctx || !this.playing) return;
      const now = this.ctx.currentTime;
      if (this.at < now) this.at = now;
      while (this.at < now + 0.25) {
        if (track.synth === 'jingle') {
          const [mel, bass, chord, bell] = JINGLE_STEPS[this.beat % JINGLE_STEPS.length];
          if (mel) this.note(mel, this.at, 0.48, 0.075, 'glock');
          if (bass) this.note(bass, this.at, 0.45, 0.06, 'pad');
          if (chord) for (const k of chord) this.note(k, this.at, 0.42, 0.022, 'pad');
          if (bell) this.sleighBell(this.at, 0.036);
          this.at += 0.195; // ~154 BPM vui tươi
        } else if (track.synth === 'wish') {
          const [mel, bass, chord, bell] = WISH_STEPS[this.beat % WISH_STEPS.length];
          if (mel) this.note(mel, this.at, 0.56, 0.072, 'glock');
          if (bass) this.note(bass, this.at, 0.55, 0.055, 'pad');
          if (chord) for (const k of chord) this.note(k, this.at, 0.5, 0.022, 'pad');
          if (bell) this.sleighBell(this.at, 0.03);
          this.at += 0.21;
        } else {
          const n = this.beat % 6;
          const bar = WALTZ_BARS[Math.floor(this.beat / 6) % WALTZ_BARS.length];
          if (n === 0) {
            for (const key of bar.slice(0, 3)) this.note(key, this.at, 2.8, 0.025, 'pad');
          }
          if (n % 2 === 0) this.note(bar[n / 2], this.at, 1.5, 0.038, 'bell');
          this.note(bar[n + 3], this.at, 1.65, 0.048, 'bell');
          this.at += 0.34;
        }
        this.beat++;
      }
    };
    schedule();
    this.timer = setInterval(schedule, 110);
  }

  stop() {
    this.playing = false;
    this._stopPlaybackOnly();
  }
}
