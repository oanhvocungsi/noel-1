// Điều phối hiệu ứng hình ảnh của cả 7 pha + mở đầu + chuyển cảnh kết:
//  - Làng tuyết Hồng tuyết ở trang chào & nhập tên
//  - Pha 1: 4 món đồ đội đầu 3D ôm đầu + vệt hạt bám ngón tay vuốt
//  - Pha 2: dây treo nét thật + sao & trăng hạt 3D đung đưa lệch nhịp (ở giữa ngắn tránh che mặt)
//  - Pha 3: đàn người tuyết hạt chạy nhảy mép dưới + ngó xuống mép trên (BỎ tuyết rơi ở pha này!)
//  - Pha 4: quả cầu tuyết bám tay, lắc tung tuyết + tuần lộc kéo xe quà ở góc trên/dưới
//  - Pha 5: trái tim hạt hiện ngay chỗ tay/chạm, đập theo nhịp + mưa tim nhỏ
//  - Pha 6: râu trắng ông già Noel + má hồng gạch chéo (/// trái, \\\ phải) bám mặt, không che miệng & mắt
//  - Pha 7: hộp quà giữa màn hình mở nắp phun hạt vàng, trượt xuống gốc cây & món đồ đội đầu bay lên ngọn cây!
import { TAU, cl, eio, rng } from './shapes2d.js';
import { drawGuide, warmGuide } from './guide.js';
import { renderHongTuyetVillage } from './village.js';
import RUNNER_PTS from './runnerPoints.js';

const mix = (a, b, k) => a + (b - a) * k;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// Cấu hình 10 dây treo sao & trăng ở Pha 2 (vòm khung thoáng chừa hẳn vùng đầu/mặt ở giữa)
const HANGING_STRINGS = [
  { u: 0.07, len: 0.62, kind: 'starOrange', gold: true, depth: 0.96, freq: 1.05, ph: 0.2, amp: 0.055 },
  { u: 0.16, len: 0.45, kind: 'moon', gold: false, depth: 0.8, freq: 1.25, ph: 1.4, amp: 0.048 },
  { u: 0.24, len: 0.31, kind: 'star', gold: true, depth: 0.68, freq: 1.42, ph: 2.5, amp: 0.04 },
  { u: 0.32, len: 0.16, kind: 'star', gold: false, depth: 0.66, freq: 1.62, ph: 3.6, amp: 0.032 },
  { u: 0.42, len: 0.075, kind: 'starOrange', gold: true, depth: 0.56, freq: 1.75, ph: 0.9, amp: 0.025 },
  { u: 0.59, len: 0.08, kind: 'star', gold: false, depth: 0.58, freq: 1.68, ph: 2.1, amp: 0.025 },
  { u: 0.69, len: 0.17, kind: 'moon', gold: false, depth: 0.68, freq: 1.54, ph: 4.3, amp: 0.034 },
  { u: 0.77, len: 0.33, kind: 'starOrange', gold: true, depth: 0.7, freq: 1.35, ph: 5.1, amp: 0.045 },
  { u: 0.85, len: 0.48, kind: 'moon', gold: false, depth: 0.92, freq: 1.15, ph: 0.7, amp: 0.052 },
  { u: 0.93, len: 0.64, kind: 'star', gold: true, depth: 1.0, freq: 0.98, ph: 3.0, amp: 0.058 },
];

// Đàn người tuyết Pha 3: chạy nhảy dọc mép dưới + thò đầu ngó xuống ở 2 góc mép trên (tuyệt đối không che mặt)
const BOTTOM_SNOWMEN = [
  { side: -1, u0: 0.11, speed: 0.085, bounceFreq: 4.4, hopH: 0.05, scale: 0.072, ph: 0.3, spin: 0.55 },
  { side: 1, u0: 0.89, speed: 0.095, bounceFreq: 5.1, hopH: 0.06, scale: 0.068, ph: 1.7, spin: -0.6 },
  { side: -1, u0: 0.28, speed: 0.07, bounceFreq: 3.9, hopH: 0.044, scale: 0.062, ph: 3.1, spin: 0.42 },
  { side: 1, u0: 0.72, speed: 0.078, bounceFreq: 4.8, hopH: 0.052, scale: 0.064, ph: 4.6, spin: -0.5 },
  { side: -1, u0: 0.5, speed: 0.064, bounceFreq: 4.1, hopH: 0.042, scale: 0.058, ph: 2.3, spin: 0.35 },
];

const TOP_PEEKERS = [
  { u: 0.14, period: 4.2, ph: 0.3, tilt: 0.32, scale: 0.064 },
  { u: 0.76, period: 4.7, ph: 2.2, tilt: -0.32, scale: 0.064 },
  { u: 0.28, period: 5.3, ph: 3.5, tilt: 0.2, scale: 0.052 },
];

export class Effects {
  constructor(fxCanvas, bgCanvas, gpu) {
    this.fxCanvas = fxCanvas;
    this.bgCanvas = bgCanvas;
    this.c = fxCanvas.getContext('2d');
    this.bgCtx = bgCanvas.getContext('2d');
    this.gpu = gpu;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.perfScale = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? 0.75 : 1;

    const R = rng(42);
    this.ambientFlakes = Array.from({ length: 240 }, () => ({
      x: R(),
      y: R(),
      z: R(),
      a: R() * TAU,
    }));
    // Tuyết phun thêm khi lắc quả cầu Pha 4
    this.shakeSnow = Array.from({ length: 220 }, () => ({
      x: R(),
      y: R(),
      vy: 0.09 + R() * 0.16,
      s: 0.6 + R() * 1.3,
      ph: R() * TAU,
    }));
    // Mưa tim nhỏ ở Pha 5 (chỉ rơi lệch hai bên / nhẹ nhàng, không che mắt & miệng)
    this.fallingHearts = Array.from({ length: 16 }, (_, i) => {
      const left = i % 2 === 0;
      return {
        u: left ? 0.06 + R() * 0.26 : 0.68 + R() * 0.26,
        y0: R(),
        vy: 0.08 + R() * 0.08,
        scale: 0.026 + R() * 0.02,
        ph: R() * TAU,
        sway: 0.02 + R() * 0.025,
      };
    });

    this.fingerTrail = [];
    this.scatter = [];
    this.villageCanvas = null;
    this.w = 1;
    this.h = 1;
    this.dpr = 1;

    // Trạng thái mũ đang đội & chuyển hình
    this.hatId = 'crown';
    this.hatMorphStart = -10;
    this.anchorPos = null;
    this.giftPos = null;
    this.beardAlpha = 0;

    this.resize();
    new ResizeObserver(() => this.resize()).observe(fxCanvas);
  }

  setPerfScale(s) {
    this.perfScale = clamp(s, 0.5, 1);
  }

  resize() {
    const w = Math.max(1, this.fxCanvas.clientWidth || innerWidth);
    const h = Math.max(1, this.fxCanvas.clientHeight || innerHeight);
    const dpr = Math.min(1.75, devicePixelRatio || 1);
    this.w = w;
    this.h = h;
    this.dpr = dpr;

    this.fxCanvas.width = Math.round(w * dpr);
    this.fxCanvas.height = Math.round(h * dpr);
    this.c.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.bgCanvas.width = Math.round(w * dpr);
    this.bgCanvas.height = Math.round(h * dpr);
    this.villageCanvas = renderHongTuyetVillage(w, h, dpr);
    this.bgCtx.setTransform(1, 0, 0, 1, 0, 0);
    this.bgCtx.drawImage(this.villageCanvas, 0, 0);
  }

  prepare() {
    if (this._warmed) return;
    this._warmed = true;
    // Khởi tạo trước các hình cơ bản & hướng dẫn để lúc chuyển pha không khựng
    for (const h of ['crown', 'wreath', 'santa', 'bow', 'dust']) this.gpu.ensureHat(h);
    for (const m of ['globe', 'heart', 'gift', 'dust']) this.gpu.ensureMain(m);
    for (const st of ['star', 'starOrange', 'moon', 'snowman', 'sleigh']) this.gpu.ensureStatic(st);
    this.gpu.ensureStatic('beard', this.gpu.beardCount);
    this.gpu.setHatShape(this.hatId, 'dust');
    const guides = ['swipe', 'v', 'point', 'palms', 'shake', 'heart', 'chin', 'thumbs'];
    let i = 0;
    const warmNext = () => {
      if (i < guides.length) {
        warmGuide(guides[i++]);
        setTimeout(warmNext, 25);
      }
    };
    setTimeout(warmNext, 40);
  }

  clear2D() {
    this.c.clearRect(0, 0, this.w, this.h);
  }

  switchHat(nextId, nowSec, fromDust = false) {
    const prev = fromDust ? 'dust' : this.hatId;
    this.hatId = nextId;
    this.hatMorphStart = nowSec;
    this.gpu.setHatShape(nextId, prev);
  }

  // Tuyết rơi nền (BỎ ở Pha 3 theo đúng yêu cầu MO_TA_NANG_CAP.md!)
  drawAmbientSnow(t, scene, phaseIndex, extraIntensity = 0) {
    if (scene === 'movie' || scene === 'tree' || scene === 'end') return;
    if (scene === 'play' && phaseIndex === 2) return; // Pha 3: bỏ tuyết rơi hoàn toàn!

    const { w, h, gpu } = this;
    const time = this.reduced ? 0 : t;
    const baseCount = scene === 'play' ? Math.round(90 * this.perfScale) : Math.round(180 * this.perfScale);

    for (let i = 0; i < baseCount; i++) {
      const f = this.ambientFlakes[i];
      const px = w * f.x + Math.sin(time * 0.55 + f.a) * 16;
      const py = ((f.y * (h + 24) + time * (16 + f.z * 34)) % (h + 24)) - 12;
      const alpha = (scene === 'play' ? 0.25 : 0.45) + 0.35 * f.z;
      const sz = i % 10 === 0 ? 6 + f.z * 8 : 2.5 + f.z * 4;
      gpu.pushSpark(px, py, 0.94, 0.95, 1.0, alpha, sz, 0);
      if (scene !== 'play' && i % 13 === 0) {
        const tw = clamp(Math.sin(time * 1.5 + f.a));
        if (tw > 0.35) gpu.pushSpark(w * f.x, f.y * h * 0.72, 1.0, 0.9, 0.68, tw * 0.85, (6 + f.z * 10) * tw, 1);
      }
    }

    // Tuyết lắc thêm ở Pha 4 (lắc càng mạnh tuyết càng dày!)
    if (extraIntensity > 0.03) {
      const n = Math.min(this.shakeSnow.length, Math.round((45 + extraIntensity * 145) * this.perfScale));
      for (let i = 0; i < n; i++) {
        const s = this.shakeSnow[i];
        const px = ((s.x + Math.sin(time * (1.2 + extraIntensity) + s.ph) * 0.04 + 1) % 1) * w;
        const py = ((s.y + time * s.vy * (0.65 + extraIntensity * 1.1)) % 1.06) * h;
        gpu.pushSpark(px, py, 0.95, 0.97, 1.0, Math.min(0.95, 0.35 + extraIntensity * 0.5), 3.4 + s.s * 3.8, 0);
      }
    }
  }

  // Video mở đầu vỡ thành hạt (có sẵn RUNNER_PTS dự phòng cho iOS!)
  captureIntroBurst(video) {
    const { w, h } = this;
    const vs = w / h >= 0.8 ? Math.min(w / 9, h / 16) : Math.max(w / 9, h / 16);
    const ox = (w - vs * 9) / 2;
    const oy = (h - vs * 16) / 2;
    this.scatter = [];
    for (let i = 0; i < RUNNER_PTS.length; i += 5) {
      const a = i * 2.399;
      const sp = (0.28 + ((i * 0.131) % 1)) * vs * 5.8;
      this.scatter.push({
        x: ox + RUNNER_PTS[i] * vs * 9,
        y: oy + RUNNER_PTS[i + 1] * vs * 16,
        r: RUNNER_PTS[i + 2] / 255,
        g: RUNNER_PTS[i + 3] / 255,
        b: RUNNER_PTS[i + 4] / 255,
        dx: Math.cos(a) * sp,
        dy: Math.sin(a) * sp * 1.08,
        sz: 4.5 + ((i * 0.07) % 1) * 5.5,
        star: i % 25 === 0 ? 1 : 0,
      });
    }
    // Bỏ qua video readImageData không ổn định trên iOS, dùng điểm mẫu chính xác từ khung giây 4.4
    void video;
  }

  drawIntroBurst(t) {
    if (!this.scatter.length || t > 2.4) return;
    const snow = cl((t - 0.65) / 1.05);
    const fade = 1 - cl((t - 1.15) / 1.2);
    const spread = 1 - Math.exp(-t * t * 4.5 - t * 0.95);
    for (let i = 0; i < this.scatter.length; i++) {
      const p = this.scatter[i];
      const x = p.x + p.dx * spread;
      const y = p.y + p.dy * spread - 42 * spread + 38 * t * t;
      this.gpu.pushSpark(
        x,
        y,
        mix(p.r, 0.98, snow),
        mix(p.g, 0.98, snow),
        mix(p.b, 1.0, snow),
        fade * 0.95,
        p.sz * (1 + 0.45 * Math.exp(-t * 4)),
        p.star
      );
    }
  }

  // Đẩy điểm vệt bụi sáng ở đầu ngón tay vuốt (Pha 1)
  pushFingerTrail(pt, nowSec) {
    if (pt) {
      this.fingerTrail.push({ x: pt.x, y: pt.y, t: nowSec });
      if (this.fingerTrail.length > 36) this.fingerTrail.shift();
    }
    const cutoff = nowSec - 0.52;
    while (this.fingerTrail.length && this.fingerTrail[0].t < cutoff) this.fingerTrail.shift();
  }

  drawFingerTrail(nowSec) {
    if (!this.fingerTrail.length) return;
    const { gpu } = this;
    for (let i = 0; i < this.fingerTrail.length; i++) {
      const p = this.fingerTrail[i];
      const age = (nowSec - p.t) / 0.52;
      const life = 1 - cl(age);
      const isHead = i === this.fingerTrail.length - 1;
      gpu.pushSpark(p.x, p.y, 1.0, 0.9, 0.58, life * (isHead ? 1.0 : 0.72), isHead ? 22 : 5 + life * 11, isHead ? 1 : 0);
      if (life > 0.25) {
        gpu.pushSpark(
          p.x + Math.sin(i * 7.3 + nowSec * 9) * 14 * age,
          p.y + Math.cos(i * 5.1 + nowSec * 8) * 14 * age + age * 14,
          1.0,
          0.84,
          0.48,
          life * 0.55,
          3.5 + life * 4,
          0
        );
      }
    }
  }

  // Vòng sáng vàng nhẹ báo nhận diện lòng bàn tay
  drawPalms(hands) {
    if (!hands?.length) return;
    const { c } = this;
    c.save();
    for (const h of hands) {
      c.globalAlpha = 0.65;
      c.strokeStyle = '#ffdf91';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(h.palmX, h.palmY, h.r, 0, TAU);
      c.stroke();
    }
    c.restore();
  }

  // Vẽ món đồ đội đầu đang chọn lên đầu người xem (nghiêng, cúi, quay 3D theo PoseFilter)
  drawHeadwear(pose, nowSec, loading = false, alpha = 1) {
    if (loading) {
      // Hạt vàng bay tụ quanh trán khi bộ nhận diện đang tải
      for (let i = 0; i < 120; i++) {
        const a = i * 2.4 + nowSec * 1.9;
        this.gpu.pushSpark(
          pose.x + Math.cos(a) * pose.scale * 0.95,
          pose.y + Math.sin(a) * pose.scale * 0.42,
          1.0,
          0.86,
          0.48,
          0.85,
          5 + (i % 6),
          i % 14 === 0 ? 1 : 0
        );
      }
      return;
    }

    const morph = cl((nowSec - this.hatMorphStart) / 0.7); // biến hình nhanh ~0,7 giây
    const sway = this.reduced ? 0 : Math.sin(nowSec * 0.9) * 0.08;
    const rx = this.hatId === 'wreath' ? -0.14 : -0.2;
    const view = {
      x: pose.x,
      y: pose.y,
      scale: pose.scale * (this.hatId === 'bow' ? 0.96 : 1.02),
      frame: pose,
      rx,
      ry: sway,
    };
    this.gpu.drawHat({
      atA: { ...view, scale: view.scale * 1.25 },
      atB: view,
      rotA: { ...view, ry: nowSec * 0.45 },
      rotB: view,
      time: nowSec,
      morph,
      spread: this.reduced ? 0 : pose.scale * 0.32,
      pointSize: Math.max(4.4, pose.scale * 0.086),
      alpha,
    });
  }

  // PHA 2: Dây treo nét thật (bạc/vàng) + sao & trăng hạt 3D đung đưa lệch nhịp, giữa ngắn chừa mặt
  drawHangingStarsAndMoons(t, activeSec) {
    const { c, w, h, gpu } = this;
    const appear = eio(cl(activeSec / 0.72));
    if (appear <= 0.005) return;

    const unit = Math.min(w, h);
    c.save();
    for (let i = 0; i < HANGING_STRINGS.length; i++) {
      const s = HANGING_STRINGS[i];
      const drop = eio(cl((activeSec - i * 0.03) / 0.65));
      if (drop <= 0.01) continue;

      const topX = s.u * w;
      const len = s.len * h * drop;
      const angle = this.reduced ? 0 : Math.sin(t * s.freq + s.ph) * s.amp;
      const endX = topX + Math.sin(angle) * len;
      const endY = Math.cos(angle) * len;

      // Dây treo nét mảnh thật (bạc ánh xanh hoặc vàng ấm)
      c.save();
      c.globalAlpha = (0.34 + 0.56 * s.depth) * drop;
      c.strokeStyle = s.gold ? '#ffdf92' : '#e4eeff';
      c.lineWidth = 0.8 + s.depth * 1.15;
      c.shadowColor = s.gold ? 'rgba(255,200,90,.7)' : 'rgba(210,232,255,.7)';
      c.shadowBlur = 6 * s.depth;
      c.beginPath();
      c.moveTo(topX, 0);
      c.quadraticCurveTo(topX + Math.sin(angle) * len * 0.45, endY * 0.52, endX, endY);
      c.stroke();

      // Vài hạt tròn bạc/vàng xâu dọc theo sợi dây như ảnh mẫu
      const beads = s.len > 0.35 ? 3 : 1;
      for (let b = 1; b <= beads; b++) {
        const f = b / (beads + 1.15);
        const bx = mix(topX, endX, f);
        const by = endY * f;
        c.fillStyle = s.gold ? '#fff2bd' : '#f4f8ff';
        c.beginPath();
        c.arc(bx, by, (1.6 + s.depth * 1.6) * (b % 2 ? 1.1 : 0.8), 0, TAU);
        c.fill();
      }
      c.restore();

      // Sao hoặc trăng khuyết bằng hạt 3D treo ở đầu dây (xa nhỏ mờ, gần to rõ)
      const ornScale = unit * (0.042 + s.depth * 0.046) * (s.kind === 'moon' ? 1.12 : 1.0) * drop;
      gpu.drawStatic(
        s.kind,
        {
          x: endX,
          y: endY + ornScale * 0.72,
          scale: ornScale,
          ry: this.reduced ? 0.15 : Math.sin(t * (0.9 + s.depth * 0.5) + s.ph) * 0.55,
          rx: -0.1,
          rz: -angle * 0.8,
          time: t,
          pointSize: Math.max(3.2, ornScale * 0.115 * (0.78 + s.depth * 0.35)),
          alpha: (0.48 + 0.52 * s.depth) * drop,
        },
        Math.round(this.gpu.miniCount * (0.6 + 0.4 * s.depth))
      );
    }
    c.restore();
  }

  // PHA 3: Đàn người tuyết chạy nhảy dọc mép dưới + thò đầu ngó xuống mép trên (không che mặt)
  drawSnowmanFlock(t, activeSec) {
    const { w, h, gpu } = this;
    const appear = eio(cl(activeSec / 0.7));
    if (appear <= 0.01) return;

    const unit = Math.min(w, h);
    const botCount = this.perfScale < 0.8 ? 3 : BOTTOM_SNOWMEN.length;
    const topCount = this.perfScale < 0.8 ? 2 : TOP_PEEKERS.length;
    const ptsPerMan = Math.round(this.gpu.miniCount * (this.perfScale < 0.8 ? 0.72 : 0.95));

    // 1. Đàn người tuyết chạy & nhảy dọc mép dưới
    for (let i = 0; i < botCount; i++) {
      const m = BOTTOM_SNOWMEN[i];
      const enter = eio(cl((activeSec - i * 0.08) / 0.65));
      if (enter <= 0.01) continue;

      const edgeX = m.side < 0 ? -0.1 * w : 1.1 * w;
      // Chạy qua lại vui nhộn quanh khoảng riêng dọc mép dưới
      const roam = this.reduced ? 0 : Math.sin(t * (0.65 + i * 0.14) + m.ph) * (w * 0.18);
      const x = mix(edgeX, clamp(m.u0 * w + roam, w * 0.08, w * 0.92), enter);
      const hopPhase = this.reduced ? 0 : Math.abs(Math.sin(t * m.bounceFreq + m.ph));
      const hopY = Math.pow(hopPhase, 0.85) * h * m.hopH;
      const sc = unit * m.scale;
      const baseY = h - sc * 0.92 - h * 0.025;
      const waddle = this.reduced ? 0 : Math.sin(t * m.bounceFreq + m.ph) * 0.14;
      const spin = this.reduced ? 0 : Math.sin(t * 1.1 + m.ph) * m.spin;

      gpu.drawStatic(
        'snowman',
        {
          x,
          y: baseY - hopY,
          scale: sc * enter,
          ry: spin,
          rx: -0.06,
          rz: waddle,
          time: t,
          pointSize: Math.max(3.6, sc * 0.115),
          alpha: enter,
        },
        ptsPerMan
      );
    }

    // 2. Vài chú người tuyết thò đầu ngó xuống từ hai góc mép trên rồi rụt lại (tránh giữa mặt!)
    for (let i = 0; i < topCount; i++) {
      const p = TOP_PEEKERS[i];
      const cyc = ((t + p.ph) % p.period) / p.period;
      // Thò ra trong 58% chu kỳ, rụt lên gọn gàng ở phần còn lại
      const peek = this.reduced
        ? 0.8
        : cyc < 0.16
          ? eio(cyc / 0.16)
          : cyc < 0.48
            ? 1
            : cyc < 0.64
              ? 1 - eio((cyc - 0.48) / 0.16)
              : 0;
      const vis = peek * appear;
      if (vis <= 0.02) continue;

      const sc = unit * p.scale;
      const x = p.u * w;
      const y = mix(-sc * 0.95, sc * 0.42, vis);
      const wiggle = this.reduced ? 0 : Math.sin(t * 5.2 + p.ph) * 0.12;
      gpu.drawStatic(
        'snowman',
        {
          x,
          y,
          scale: sc,
          ry: wiggle * 1.5,
          rx: 0.1,
          rz: Math.PI + p.tilt + wiggle, // lộn ngược ngó xuống đầy tinh nghịch!
          time: t,
          pointSize: Math.max(3.5, sc * 0.115),
          alpha: cl(vis * 1.4),
        },
        ptsPerMan
      );
    }
  }

  // PHA 4: Quả cầu tuyết bám theo tay + Lắc tung tuyết + Tuần lộc kéo xe quà chạy góc trên & dưới
  drawSnowGlobePhase(t, activeSec, dt, { hands, dragPos, pose, faceSeen, shakeIntensity }) {
    const { w, h, gpu } = this;
    const morph = cl(activeSec / 0.7);
    const unit = Math.min(w, h);
    const baseScale = clamp(unit * 0.24, 72, 148);

    // Xác định tâm quả cầu: bám theo 2 tay (hoặc 1 tay, hoặc vị trí kéo bằng chuột/chạm)
    let tx = w * 0.5;
    let ty = faceSeen && pose ? Math.min(h * 0.72, Math.max(h * 0.56, pose.chin + baseScale * 0.95)) : h * 0.52;
    let tScale = baseScale;

    if (dragPos) {
      tx = dragPos.x;
      ty = dragPos.y;
    } else if (hands.length >= 2) {
      tx = (hands[0].palmX + hands[1].palmX) * 0.5;
      ty = (hands[0].palmY + hands[1].palmY) * 0.5;
      const spread = Math.hypot(hands[0].palmX - hands[1].palmX, hands[0].palmY - hands[1].palmY);
      tScale = clamp(spread * 0.44, baseScale * 0.72, baseScale * 1.25);
    } else if (hands.length === 1) {
      tx = hands[0].palmX;
      ty = hands[0].palmY - hands[0].r * 0.7;
    }

    // Chặn biên gọn gàng & ưu tiên tránh che mắt nếu không có thao tác kéo
    tx = clamp(tx, tScale * 0.82, w - tScale * 0.82);
    ty = clamp(ty, h * 0.26, h - tScale * 0.82);

    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 14);
    const pos = (this.anchorPos = this.anchorPos
      ? { x: mix(this.anchorPos.x, tx, k), y: mix(this.anchorPos.y, ty, k), scale: mix(this.anchorPos.scale, tScale, k) }
      : { x: tx, y: ty, scale: tScale });

    const tilt = this.reduced ? 0 : Math.sin(t * 14) * Math.min(0.24, shakeIntensity * 0.14);
    const view = {
      x: pos.x,
      y: pos.y + (this.reduced ? 0 : Math.sin(t * 2.1) * 4),
      scale: pos.scale,
      ry: this.reduced ? 0 : Math.sin(t * 0.75) * 0.28,
      rx: -0.14,
      rz: tilt,
    };

    gpu.drawMain({
      atA: { ...view, scale: view.scale * 1.15 },
      atB: view,
      rotA: view,
      rotB: view,
      time: t,
      morph,
      spread: this.reduced ? 0 : pos.scale * 0.34,
      pointSize: Math.max(4.4, pos.scale * 0.074),
      shake: shakeIntensity,
      alpha: 1,
    });

    // Tuần lộc kéo xe quà Noel chạy ngang góc trên và góc dưới (tuyệt đối không chạy qua giữa!)
    const sleighScale = clamp(unit * 0.072, 28, 54);
    const sleighAlpha = eio(cl((activeSec - 0.18) / 0.6));
    if (sleighAlpha > 0.02) {
      // Xe 1: Góc trên (trái -> phải, y <= 11% chiều cao)
      const pTop = ((t * 0.14 + 0.12) % 1.38) - 0.19;
      const topX = pTop * w;
      const topY = h * 0.105 + Math.sin(t * 2.6) * 7;
      gpu.drawStatic(
        'sleigh',
        {
          x: topX,
          y: topY,
          scale: sleighScale,
          ry: 0.08,
          rx: 0,
          rz: Math.sin(t * 2.6) * 0.06,
          time: t,
          pointSize: Math.max(3.2, sleighScale * 0.125),
          alpha: sleighAlpha * 0.92,
        },
        Math.round(this.gpu.miniCount * 0.9)
      );
      // Vệt bụi vàng sau xe trên
      for (let j = 0; j < 6; j++) {
        gpu.pushSpark(
          topX - sleighScale * (1.25 + j * 0.24),
          topY + Math.sin(t * 6 + j) * 6,
          1.0,
          0.88,
          0.5,
          sleighAlpha * (0.7 - j * 0.1),
          4.5 - j * 0.5,
          j === 0 ? 1 : 0
        );
      }

      // Xe 2: Góc dưới (phải -> trái, y >= 89% chiều cao)
      const pBot = 1.19 - ((t * 0.125 + 0.65) % 1.38);
      const botX = pBot * w;
      const botY = h * 0.895 + Math.cos(t * 2.4) * 6;
      gpu.drawStatic(
        'sleigh',
        {
          x: botX,
          y: botY,
          scale: sleighScale * 0.92,
          ry: Math.PI - 0.08, // quay ngược chạy từ phải sang trái
          rx: 0,
          rz: Math.cos(t * 2.4) * 0.05,
          time: t,
          pointSize: Math.max(3.1, sleighScale * 0.12),
          alpha: sleighAlpha * 0.88,
        },
        Math.round(this.gpu.miniCount * 0.85)
      );
    }

    return pos;
  }

  // PHA 5: Trái tim hiện NGAY CHỖ TAY (hoặc chỗ chạm), đập theo nhịp + nhiều tim nhỏ rơi xuống
  drawHeartPhase(t, activeSec, dt, { hands, tapPos }) {
    const { w, h, gpu } = this;
    const morph = cl(activeSec / 0.7);
    const unit = Math.min(w, h);
    const baseScale = clamp(unit * 0.21, 66, 134);

    let tx = tapPos ? tapPos.x : w * 0.5;
    let ty = tapPos ? tapPos.y : h * 0.54;
    let tScale = baseScale;

    if (hands.length >= 2) {
      tx = (hands[0].tipX + hands[1].tipX + hands[0].thumbX + hands[1].thumbX) * 0.25;
      ty = (hands[0].tipY + hands[1].tipY + hands[0].thumbY + hands[1].thumbY) * 0.25;
      const spread = Math.hypot(hands[0].palmX - hands[1].palmX, hands[0].palmY - hands[1].palmY);
      tScale = clamp(spread * 0.52, baseScale * 0.7, baseScale * 1.18);
    } else if (hands.length === 1) {
      // Bắn tim 1 tay: đặt ngay tại đầu ngón trỏ + cái
      tx = (hands[0].tipX + hands[0].thumbX) * 0.5;
      ty = (hands[0].tipY + hands[0].thumbY) * 0.5 - hands[0].r * 0.45;
    }

    tx = clamp(tx, tScale * 0.75, w - tScale * 0.75);
    ty = clamp(ty, tScale * 0.75, h - tScale * 0.75);

    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 14);
    const pos = (this.anchorPos = this.anchorPos
      ? { x: mix(this.anchorPos.x, tx, k), y: mix(this.anchorPos.y, ty, k), scale: mix(this.anchorPos.scale, tScale, k) }
      : { x: tx, y: ty, scale: tScale });

    // Nhịp tim đập đôi đều đặn (lub-dub mỗi 1.15 giây)
    const cyc = activeSec % 1.15;
    const beat = this.reduced
      ? 0
      : Math.exp(-Math.pow((cyc - 0.16) * 11, 2)) + 0.65 * Math.exp(-Math.pow((cyc - 0.36) * 11, 2));

    const view = {
      x: pos.x,
      y: pos.y,
      scale: pos.scale,
      ry: this.reduced ? 0 : Math.sin(t * 1.0) * 0.24,
      rx: -0.05,
      rz: 0,
    };

    gpu.drawMain({
      atA: view,
      atB: view,
      rotA: view,
      rotB: view,
      time: t,
      morph,
      spread: this.reduced ? 0 : pos.scale * 0.3,
      pointSize: Math.max(4.4, pos.scale * 0.075),
      heartBeat: beat,
      alpha: 1,
    });

    // Mưa tim nhỏ rơi nhẹ hai bên (giảm số tim trên máy yếu)
    const nHearts = Math.round((this.perfScale < 0.8 ? 8 : 14) * this.perfScale);
    const miniPts = Math.round(this.gpu.miniCount * 0.45);
    const rainAlpha = eio(cl((activeSec - 0.15) / 0.55));
    for (let i = 0; i < nHearts; i++) {
      const fh = this.fallingHearts[i];
      const py = ((fh.y0 + t * fh.vy) % 1.14) * h - h * 0.07;
      const px = (fh.u + (this.reduced ? 0 : Math.sin(t * 1.4 + fh.ph) * fh.sway)) * w;
      const sc = unit * fh.scale;
      gpu.drawStatic(
        'heart',
        {
          x: px,
          y: py,
          scale: sc,
          ry: this.reduced ? 0 : Math.sin(t * 1.6 + fh.ph) * 0.7,
          rx: 0,
          rz: Math.sin(t * 1.2 + fh.ph) * 0.2,
          time: t,
          pointSize: Math.max(3.2, sc * 0.18),
          alpha: rainAlpha * 0.86,
        },
        miniPts
      );
    }
  }

  // PHA 6: Râu ông già Noel + Ria mép + Má hồng gạch chéo (/// trái, \\\ phải) bám theo mặt, KHÔNG che miệng & mắt!
  drawBeardAndBlush(pose, t, activeSec) {
    const appear = eio(cl(activeSec / 0.7));
    if (appear <= 0.01) return;

    // Đặt gốc tại chính giữa vùng miệng (mouthTop & mouthBot), scale theo bề rộng khuôn mặt
    const mx = (pose.mouthTopPt[0] + pose.mouthBotPt[0]) * 0.5;
    const my = (pose.mouthTopPt[1] + pose.mouthBotPt[1]) * 0.5;
    const scale = pose.faceW * 0.56;

    this.gpu.drawStatic(
      'beard',
      {
        x: mx,
        y: my,
        scale: scale * (0.75 + 0.25 * appear),
        frame: pose,
        rx: 0,
        ry: 0,
        rz: 0,
        time: t,
        pointSize: Math.max(4.4, scale * 0.095),
        alpha: appear,
      },
      this.gpu.beardCount
    );
  }

  // PHA 7: Hộp quà giữa màn hình, nắp xoay bật mở quanh cạnh sau, hạt vàng phun rực lên!
  drawGiftPhase(t, activeSec) {
    const { w, h, gpu } = this;
    const morph = cl(activeSec / 0.7);
    const open = eio(cl((activeSec - 0.85) / 0.55));
    const unit = Math.min(w, h);
    const scale = clamp(unit * 0.235, 76, 152);
    const cx = w * 0.5;
    const cy = h * 0.54 + (this.reduced ? 0 : Math.sin(t * 2) * 3.5);

    const view = {
      x: cx,
      y: cy,
      scale,
      ry: -0.45 + (this.reduced ? 0 : Math.sin(t * 0.75) * 0.16),
      rx: -0.34,
      rz: 0,
    };

    this.giftPos = { x: cx, y: cy, scale };

    gpu.drawMain({
      atA: view,
      atB: view,
      rotA: view,
      rotB: view,
      time: t,
      morph,
      spread: this.reduced ? 0 : scale * 0.34,
      pointSize: Math.max(4.6, scale * 0.075),
      giftOpen: open,
      alpha: 1,
    });

    // Hạt vàng phun lên từ miệng hộp quà khi nắp bật mở
    if (open > 0.08) {
      const since = activeSec - 0.9;
      const n = Math.round(240 * this.perfScale);
      for (let i = 0; i < n; i++) {
        const seed = ((i * 0.6180339) % 1);
        const f = ((since * 0.72 + seed) % 1 + 1) % 1;
        const spreadX = Math.sin(i * 19.7) * (0.28 + 1.55 * f) * scale;
        const liftY = Math.sin(f * 2.35) * (0.65 + 2.1 * ((i * 0.37) % 1)) * scale;
        gpu.pushSpark(
          cx + spreadX,
          cy - scale * 0.34 - liftY,
          1.0,
          0.86,
          0.48,
          open * (1 - f) * 0.95,
          5 + (i % 7) * 1.1,
          i % 9 === 0 ? 1 : 0
        );
      }
    }
  }

  // Cảnh kết: hộp quà trượt xuống gốc tan vào cây + ĐÚNG món đồ đội đầu người xem chọn bay từ đầu lên ngọn cây!
  drawTreeOverlay(tree, treeT, fromPose, nowSec) {
    const { gpu } = this;
    const T = tree.T;
    const tt = this.reduced ? T.end : treeT;

    // 1. Hộp quà trượt xuống gốc cây rồi tan thành hạt vàng
    if (this.giftPos && treeT < 1.85) {
      const k = eio(cl(treeT / 1.0));
      const gone = 1 - cl((treeT - 0.95) / 0.8);
      const x = mix(this.giftPos.x, tree.cx, k);
      const y = mix(this.giftPos.y, tree.groundY - this.giftPos.scale * 0.35, k);
      const scale = mix(this.giftPos.scale, this.giftPos.scale * 0.48, k);
      const view = { x, y, scale, ry: -0.45 + k * 0.5, rx: -0.34, rz: 0 };
      gpu.drawMain({
        atA: view,
        atB: view,
        rotA: view,
        rotB: view,
        time: nowSec,
        morph: 1,
        spread: 0,
        pointSize: Math.max(3.6, scale * 0.08),
        giftOpen: 1,
        alpha: gone,
      });
    }

    // 2. Món đồ đội đầu đã chọn bay từ đầu -> dạt sang góc trời chờ tên hiện -> vòng lên đỉnh cây!
    if (fromPose) {
      const c = tree.crownAt(tt, fromPose);
      const a = (this.hatId === 'crown' ? -0.14 : -0.08) * c.u;
      const lerp3 = (p, q) => p.map((v, i) => v + (q[i] - v) * c.v);
      const ex = lerp3(fromPose.ex, [Math.cos(a), Math.sin(a), 0]);
      const ey = lerp3(fromPose.ey, [-Math.sin(a), Math.cos(a), 0]);
      const ez = [
        ex[1] * ey[2] - ex[2] * ey[1],
        ex[2] * ey[0] - ex[0] * ey[2],
        ex[0] * ey[1] - ex[1] * ey[0],
      ];
      const spin = tt > T.land || tt < T.crown || this.reduced ? 0 : c.u * TAU;
      const flash = tt > T.land ? Math.exp(-(tt - T.land) * 4.0) : 0;
      const view = {
        x: c.x,
        y: c.y,
        scale: c.scale * (this.hatId === 'bow' ? 0.94 : 1.02),
        frame: { ex, ey, ez },
        rx: -0.2 - 0.06 * c.u,
        ry: (this.reduced ? 0 : Math.sin(nowSec * 0.85) * 0.12) + spin,
      };
      gpu.drawHat({
        atA: view,
        atB: view,
        rotA: view,
        rotB: view,
        time: nowSec,
        morph: 1,
        spread: 0,
        pointSize: Math.max(3.8, c.scale * 0.095),
        burst: flash * 0.25,
        alpha: 1,
      });
    }
  }

  // Vẽ bàn tay nét vàng hướng dẫn cử chỉ (luôn nằm nửa dưới màn hình, không che mặt)
  drawGestureHand(kind, cx, cy, size, state, t) {
    drawGuide(this.c, kind, cx, cy, size, state, t);
  }
}
