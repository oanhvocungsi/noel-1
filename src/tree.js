// Cảnh kết: cây thông mang tên theo chuẩn trang-web/js/tree.js
// (trời Hồng tuyết, font Cherry Bomb One, Baloo 2, icon hạt bay 2 vòng, người tuyết dưới gốc)
// Nâng cấp: ngọn cây và ảnh lưu vẽ ĐÚNG món đồ đội đầu người xem đã chọn ở Pha 1 (crown / wreath / santa / bow).
import { TAU, cl, cloudStill, dot, eio, make2D, pick, rng } from './shapes2d.js';
import { treeRows } from './rules.js';

const FONT = '"Cherry Bomb One"';
export const SKY = {
  stops: ['#2a1a40', '#56305f', '#9a4f78', '#e08a92', '#ffd0b4'],
  cloud: ['#64376b', '#c8718a'],
  ridge: '#331f48',
  snow: ['#e9c3d4', '#7c5688'],
  glow: [255, 196, 130],
};

const eo = (u) => 1 - Math.pow(1 - cl(u), 3);
const back = (u) => {
  u = cl(u);
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(u - 1, 3) + c * Math.pow(u - 1, 2);
};

const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};

function heartPath(x, cx, cy, r) {
  x.beginPath();
  x.moveTo(cx, cy + r * 0.9);
  x.bezierCurveTo(cx - r * 1.5, cy - r * 0.1, cx - r * 0.8, cy - r * 1.1, cx, cy - r * 0.35);
  x.bezierCurveTo(cx + r * 0.8, cy - r * 1.1, cx + r * 1.5, cy - r * 0.1, cx, cy + r * 0.9);
}

function paintSky(w, h, d, sky, horizon) {
  const c = canvas(w * d, h * d);
  const x = c.getContext('2d');
  x.scale(d, d);
  const g = x.createLinearGradient(0, 0, 0, horizon);
  sky.stops.forEach((s, i) => g.addColorStop([0, 0.34, 0.62, 0.86, 1][i], s));
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);

  const R = rng(12);
  for (let i = 0; i < 26; i++) {
    const cy = horizon * (0.12 + R() * 0.72);
    const rw = w * (0.25 + R() * 0.5);
    const rh = h * (0.006 + R() * 0.017);
    x.save();
    x.translate(R() * w, cy);
    x.scale(rw, rh);
    const q = x.createRadialGradient(0, 0, 0, 0, 0, 1);
    const col = sky.cloud[cy > horizon * 0.5 ? 1 : 0];
    q.addColorStop(0, `${col}88`);
    q.addColorStop(1, `${col}00`);
    x.fillStyle = q;
    x.fillRect(-1, -1, 2, 2);
    x.restore();
  }

  for (const [amp, base, al] of [
    [0.05, 0, 0.55],
    [0.028, 0.012, 1],
  ]) {
    x.globalAlpha = al;
    x.fillStyle = sky.ridge;
    x.beginPath();
    x.moveTo(0, horizon + 4);
    for (let px = 0; px <= w; px += 3) {
      const edge = Math.abs(px / w - 0.5) * 2;
      x.lineTo(px, horizon + base * h - h * amp * (0.2 + 0.8 * R()) * (0.35 + edge));
    }
    x.lineTo(w, horizon + 10);
    x.lineTo(w, h);
    x.lineTo(0, h);
    x.fill();
  }

  x.globalAlpha = 1;
  const s = x.createLinearGradient(0, horizon, 0, h);
  s.addColorStop(0, sky.snow[0]);
  s.addColorStop(1, sky.snow[1]);
  x.fillStyle = s;
  x.beginPath();
  x.moveTo(0, horizon + 6);
  x.quadraticCurveTo(w * 0.3, horizon - 5, w * 0.55, horizon + 4);
  x.quadraticCurveTo(w * 0.8, horizon + 11, w, horizon + 1);
  x.lineTo(w, h);
  x.lineTo(0, h);
  x.fill();
  return c;
}

export class Tree {
  constructor(opts) {
    Object.assign(
      this,
      { name: 'Noel', wish: '', headwear: 'crown', w: 390, h: 780, d: 2, scale: 1, foot: 0 },
      opts
    );
    this.build();
  }

  build() {
    const { w, h, d } = this;
    const H = h - this.foot;
    const rows = treeRows(this.name);
    const R = rng(77);

    const mx = canvas(1, 1).getContext('2d');
    mx.font = `400 100px ${FONT}`;
    rows.forEach((r) => {
      r.em = mx.measureText(r.text).width / 100;
      r.full = r.em + r.hearts * 1.06;
    });

    const widest = Math.max(...rows.map((r) => r.full), 0.1);
    const top = H * 0.175;
    const bottom = H * (this.foot ? 0.8 : 0.765);
    const fs = Math.min((w * 0.64) / widest, (bottom - top) / (rows.length * 1.1), w * 0.125);
    const line = Math.min((bottom - top) / rows.length, fs * 1.36);
    const total = line * rows.length;
    const y0 = top + (bottom - top - total) * 0.55;

    Object.assign(this, { fs, line, rows, cx: w / 2, topY: y0 - line * 0.15, baseY: y0 + total + line * 0.25 });
    this.groundY = this.baseY + H * 0.035;
    this.horizon = this.baseY - H * 0.03;
    this.floor = H;

    let prev = 0;
    rows.forEach((r, i) => {
      r.y = y0 + line * (i + 0.5);
      r.hw = Math.max((r.full * fs) / 2 + fs * 0.5, prev + fs * 0.06);
      prev = r.hw;
    });
    this.maxHW = prev;

    const half = (this.half = (y) => {
      const i = (y - y0) / line - 0.5;
      if (i <= 0) return rows[0].hw * Math.max(0.05, (y - this.topY) / (rows[0].y - this.topY));
      const a = Math.min(rows.length - 1, Math.floor(i));
      const b = Math.min(rows.length - 1, a + 1);
      return rows[a].hw + (rows[b].hw - rows[a].hw) * (i - a);
    });

    this.skyImg = paintSky(w, h, d, SKY, this.horizon);
    this.paintTree(R, half);
    this.paintName();
    this.paintExtras();

    const k = Math.min(1, this.scale + 0.2);
    this.topperPts = make2D(this.headwear || 'crown', Math.round(1500 * k), 3);
    this.crownR = Math.min(fs * 0.98, w * 0.095);

    const kinds = ['heart', 'gift', 'star', 'heart', 'star', 'gift', 'star', 'heart', 'gift'];
    this.icons = kinds.map((n, i) => ({
      pts: make2D(n, Math.round(340 * (0.5 + this.scale / 2)), 20 + i),
      ring: i % 2,
      a: (Math.floor(i / 2) / (i % 2 ? 4 : 5)) * TAU + (i % 2 ? 0.6 : 0),
      per: i % 2 ? 14.5 : 13,
    }));

    this.man = make2D('snowman', Math.round(1150 * k), 5);
    this.flakes = Array.from({ length: Math.round(110 * Math.max(0.5, this.scale)) }, () => [
      R(),
      R(),
      0.5 + R() * 1.3,
      R() * TAU,
    ]);
    this.swirl = Array.from({ length: Math.round(850 * this.scale) }, () => [R(), R() * TAU, R(), R()]);

    // Nhịp cảnh kết gọn gàng, sinh động
    const n = rows.length;
    const T = (this.T = { grow: 0.7, grown: 2.35, name: 2.25, step: Math.min(0.2, 2.0 / n) });
    T.nameEnd = T.name + n * T.step + 0.3;
    T.crown = T.nameEnd;
    T.land = T.crown + 1.0;
    T.icons = T.land + 0.08;
    T.greet = T.land + 1.5;
    T.end = T.greet + 0.85;
  }

  paintTree(R, half) {
    const { w, h, d, fs, line, cx } = this;
    const tc = canvas(w * d, h * d);
    const x = tc.getContext('2d');
    x.scale(d, d);
    x.lineCap = 'round';

    const tw = fs * 0.5;
    const tg = x.createLinearGradient(cx - tw / 2, 0, cx + tw / 2, 0);
    tg.addColorStop(0, '#38211c');
    tg.addColorStop(0.5, '#6d4430');
    tg.addColorStop(1, '#2c1916');
    x.fillStyle = tg;
    x.fillRect(cx - tw / 2, this.baseY - line * 0.6, tw, this.groundY - this.baseY + line * 0.6 + 2);

    const hT = this.baseY - this.topY;
    const n = Math.round(Math.min(15000, (this.maxHW * hT) / 3.4));
    const len = Math.max(5, fs * 0.2);

    x.fillStyle = '#0c2422';
    x.beginPath();
    x.moveTo(cx, this.topY);
    for (let y = this.topY; y <= this.baseY; y += 4) x.lineTo(cx + half(y) * 0.86, y);
    for (let y = this.baseY; y >= this.topY; y -= 4) x.lineTo(cx - half(y) * 0.86, y);
    x.fill();

    const strokes = Array.from({ length: n }, () => [this.topY + Math.sqrt(R()) * hT, R() * 2 - 1, R(), R()]).sort(
      (a, b) => b[0] - a[0]
    );
    const tier = line * 1.5;
    for (const [y, s, r1, r2] of strokes) {
      const ph = ((y - this.topY) % tier) / tier;
      const hw = half(y) * (0.84 + 0.24 * ph);
      const px = cx + s * hw;
      const a = Math.PI / 2 - s * (0.95 + r1 * 0.35);
      const l = len * (0.7 + r2 * 0.8);
      const c = pick([14, 44, 40], [70, 138, 96], 0.25 + 0.5 * ph * r1 + 0.25 * Math.abs(s) * r2);
      x.strokeStyle = `rgb(${c.map(Math.round)})`;
      x.lineWidth = 0.8 + r2 * 0.9;
      x.beginPath();
      x.moveTo(px, y);
      x.lineTo(px + Math.cos(a) * l, y + Math.sin(a) * l);
      x.stroke();
      if (r1 > 0.95) {
        x.fillStyle = 'rgba(232,240,255,.75)';
        x.beginPath();
        x.arc(px, y, 0.6 + r2 * 0.9, 0, TAU);
        x.fill();
      }
    }

    for (let i = 0; i < 9; i++) {
      const y = this.topY + (0.2 + (0.76 * (i + 0.5)) / 9) * hT;
      const px = cx + (i % 2 ? 1 : -1) * half(y) * (0.84 + R() * 0.12);
      const r = fs * 0.135;
      const q = x.createRadialGradient(px - r * 0.35, y - r * 0.4, 0, px, y, r);
      q.addColorStop(0, '#ffb3a6');
      q.addColorStop(0.3, '#e2343f');
      q.addColorStop(1, '#7c1024');
      x.fillStyle = q;
      x.beginPath();
      x.arc(px, y, r, 0, TAU);
      x.fill();
    }

    this.treeImg = tc;
    this.lights = Array.from({ length: 96 }, (_, i) => {
      const v = 0.06 + 0.92 * Math.sqrt((i + R()) / 96);
      const y = this.topY + v * hT;
      const s = (R() < 0.5 ? -1 : 1) * Math.pow(R(), 0.55);
      return {
        x: cx + s * half(y) * 0.94,
        y,
        v,
        ph: R() * TAU,
        sp: 1 + R() * 2,
        s: 1.3 + R() * 1.1,
        c: R() < 0.82 ? [255, 206, 112] : [255, 238, 200],
      };
    });
  }

  paintName() {
    const { d, fs } = this;
    const pad = fs * 0.5;
    const up = fs * 1.15;
    const dn = fs * 0.6;
    const e = fs * 0.035;
    this.rows.forEach((r) => {
      const W = r.full * fs + pad * 2;
      const H = up + dn;
      const X = W / 2;
      const font = `400 ${fs}px ${FONT}`;
      const t = canvas(W * d, H * d);
      const z = t.getContext('2d');
      z.scale(d, d);
      z.font = font;
      z.textAlign = 'center';
      z.fillStyle = '#b9bfe6';
      z.fillText(r.text, X, up);
      z.globalCompositeOperation = 'source-atop';
      z.fillStyle = '#fff';
      z.fillText(r.text, X - e * 0.8, up - e * 1.15);
      z.globalCompositeOperation = 'source-over';
      for (let i = 0; i < r.hearts; i++) {
        for (const s of [-1, 1]) {
          const hx = X + s * ((r.em * fs) / 2 + fs * (0.3 + i * 0.52));
          const hy = up - fs * 0.33;
          const hr = fs * 0.2;
          heartPath(z, hx, hy, hr);
          z.fillStyle = '#ff4f5e';
          z.fill();
          z.fillStyle = 'rgba(255,255,255,.8)';
          z.beginPath();
          z.ellipse(hx - hr * 0.42, hy - hr * 0.3, hr * 0.2, hr * 0.13, -0.7, 0, TAU);
          z.fill();
        }
      }
      const c = canvas(W * d, H * d);
      const q = c.getContext('2d');
      q.scale(d, d);
      q.shadowColor = 'rgba(6,14,24,.85)';
      q.shadowBlur = fs * 0.2 * d;
      q.shadowOffsetY = fs * 0.05 * d;
      q.drawImage(t, 0, 0, W, H);
      q.shadowBlur = fs * 0.06 * d;
      q.shadowOffsetY = 0;
      q.drawImage(t, 0, 0, W, H);
      Object.assign(r, { img: c, W, H, up, base: r.y + fs * 0.34 });
    });
  }

  paintExtras() {
    const { w, h, d, fs, cx } = this;
    const layer = () => {
      const c = canvas(w * d, h * d);
      const x = c.getContext('2d');
      x.scale(d, d);
      return [c, x];
    };
    // Má hồng 2 bên thân cây
    const [b, x] = layer();
    const r = this.rows[Math.floor(this.rows.length * 0.46)];
    const s = fs * 0.2;
    x.lineCap = 'round';
    x.strokeStyle = x.shadowColor = '#ff5b63';
    x.lineWidth = s;
    x.shadowBlur = s * 1.6 * d;
    x.globalAlpha = 0.72;
    for (const sd of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const bx = cx + sd * (r.hw * 1.1 + fs * 0.2 + i * s * 1.75);
        x.beginPath();
        x.moveTo(bx + s * 0.75, r.y - s * 1.15);
        x.lineTo(bx - s * 0.75, r.y + s * 1.15);
        x.stroke();
      }
    }

    // Lời chúc Baloo 2 sắc nét, luôn nằm thoáng phía trên nhóm nút đáy
    const [g, y] = layer();
    y.textAlign = 'center';
    y.fillStyle = '#fff';
    y.shadowColor = 'rgba(20,16,48,.82)';
    y.shadowBlur = 10 * d;
    let px = Math.min(w * 0.056, h * 0.04);
    y.font = `700 ${px}px "Baloo 2", Nunito, sans-serif`;
    const room = (w * 0.9) / Math.max(1, y.measureText(this.wish).width);
    if (room < 1) y.font = `700 ${(px *= room)}px "Baloo 2", Nunito, sans-serif`;
    y.fillText(this.wish, cx, this.groundY + (this.floor - this.groundY) * (this.foot ? 0.58 : 0.46) + px * 0.2);

    this.blushImg = b;
    this.greetImg = g;
  }

  orbit(ic, a) {
    const R = Math.min(this.maxHW * 1.22, this.w / 2 - this.fs * 0.45);
    const x = Math.cos(a) * R;
    const z = Math.sin(a);
    return {
      x: this.cx + x,
      y: this.topY + (this.baseY - this.topY) * 0.55 + x * (ic.ring ? 0.5 : -0.5) + z * this.h * 0.045,
      z,
    };
  }

  dotK() {
    return 0.55 + 0.45 * this.scale;
  }

  drawIcons(ctx, t, front) {
    const tt = t - this.T.icons;
    if (tt <= 0) return;
    const size = Math.min(this.fs * 0.5, this.w * 0.05);
    const tip = { x: this.cx, y: this.topY - this.crownR * 0.5 };
    const dk = this.dotK();

    this.icons.forEach((ic, i) => {
      const born = eo((tt - i * 0.09) / 1.2);
      if (born <= 0) return;
      const a = ic.a + (t / ic.per) * TAU * (ic.ring ? -1 : 1);
      const dir = ic.ring ? 1 : -1;
      for (let k = 20; k >= 0; k--) {
        const o = this.orbit(ic, a + dir * (k * 0.03 + (k ? 0.1 : 0)));
        if ((o.z >= 0) !== front) continue;
        const px = tip.x + (o.x - tip.x) * born;
        const py = tip.y + (o.y - tip.y) * born;
        const dep = 0.86 + o.z * 0.24;
        const al = o.z < 0 ? 0.62 + 0.2 * (1 + o.z) : 1;
        if (k) {
          dot(
            ctx,
            px + Math.sin(k * 7.3 + i) * 3 * this.scale,
            py + Math.cos(k * 5.1 + i) * 3 * this.scale,
            (6 - k * 0.2) * dep * dk,
            [255, 232, 170],
            al * born * (1 - k * 0.042) * (0.75 + 0.25 * Math.sin(t * 6 + k))
          );
        } else {
          dot(ctx, px, py, size * 1.5 * dep, [255, 214, 140], 0.3 * al * born);
          cloudStill(
            ctx,
            ic.pts,
            { x: px, y: py, scale: size * dep, ry: Math.sin(t * 0.9 + i) * 0.7, rx: -0.2, t, d: this.d },
            2.9 * dk * dep,
            al * born
          );
        }
      }
    });
    ctx.globalAlpha = 1;
  }

  crownTop() {
    const yLift =
      this.headwear === 'santa' ? 0.58 : this.headwear === 'wreath' ? 0.5 : this.headwear === 'bow' ? 0.38 : 0.46;
    return { x: this.cx, y: this.topY - this.crownR * yLift, scale: this.crownR };
  }

  crownAt(t, from) {
    const { w, cx, T } = this;
    const lerp = (a, b, k) => a + (b - a) * k;
    const v = eio(cl((t - 0.75) / 1.15));
    const u = eio(cl((t - T.crown) / (T.land - T.crown)));
    const E = this.crownTop();
    const side = Math.min(w * 0.31, this.maxHW + this.crownR);
    const S = {
      x: lerp(from.x, cx + side, v),
      y: lerp(from.y, this.floor * 0.155, v),
      scale: lerp(from.scale, Math.min(w * 0.1, this.floor * 0.07), v),
    };
    const q = (k) =>
      (1 - u) * (1 - u) * S[k] +
      2 * u * (1 - u) * (k === 'x' ? cx + side * 0.6 : this.floor * 0.02) +
      u * u * E[k];
    return {
      x: q('x'),
      y: q('y') + Math.sin(t * 2) * 3 * v * (1 - u),
      scale:
        lerp(S.scale, E.scale, u) *
        (t > T.land ? 1 + 0.18 * Math.exp(-(t - T.land) * 5) * Math.cos((t - T.land) * 16) : 1),
      v,
      u,
    };
  }

  draw(ctx, t, from) {
    const { w, h, cx, T, fs } = this;
    const grow = eio(cl((t - T.grow) / (T.grown - T.grow)));
    const hT = this.baseY - this.topY;
    const k = this.dotK();

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.skyImg, 0, 0, w, h);

    const flash = t > T.land ? Math.exp(-(t - T.land) * 2.6) : 0;
    const lit = cl((t - T.name) / 1.5) * (0.75 + 0.25 * cl((t - T.land) * 2)) + flash * 0.5;
    const glow = (x, y, rx, ry, a) => {
      if (a <= 0) return;
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(x, y);
      ctx.scale(rx, ry);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      const c = SKY.glow.join();
      g.addColorStop(0, `rgba(${c},${a})`);
      g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    };

    glow(cx, this.topY + hT * 0.6, this.maxHW * 1.7, hT * 0.75, 0.2 * lit);
    glow(cx, this.groundY + 4, this.maxHW * 1.45, h * 0.05, 0.5 * lit);
    this.drawIcons(ctx, t, false);

    if (grow > 0) {
      const cut = this.baseY - grow * (hT + 14);
      ctx.save();
      if (grow < 1) {
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(0, cut);
        for (let i = 0; i <= 24; i++) {
          ctx.lineTo((w * i) / 24, cut + Math.sin(i * 1.7 + t * 9) * 7 * (1 - grow));
        }
        ctx.lineTo(w, h);
        ctx.clip();
      }
      ctx.drawImage(this.treeImg, 0, 0, w, h);
      ctx.restore();
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (t < T.grown + 0.7) {
      for (const [a, b, c, e] of this.swirl) {
        const u = cl((t - 0.1 - a * 1.15) / 1.4);
        if (u <= 0 || u >= 1) continue;
        const y = this.groundY - eo(u) * (hT + 20) * (0.4 + 0.6 * e);
        const ang = b + u * 9;
        const hw = this.half(Math.min(this.baseY, Math.max(this.topY + 1, y))) * (0.9 + c * 0.35);
        dot(
          ctx,
          cx + Math.cos(ang) * hw * Math.min(1, u * 3),
          y,
          (1.2 + e * 1.4) * k,
          e < 0.7 ? [255, 206, 110] : [220, 255, 220],
          Math.sin(Math.PI * u) * (Math.sin(ang) > 0 ? 1 : 0.45)
        );
      }
    }
    for (const l of this.lights) {
      const on = cl((t - T.name - l.v * (T.nameEnd - T.name)) * 4);
      if (!on) continue;
      const tw = 0.62 + 0.38 * Math.sin(t * l.sp + l.ph);
      dot(ctx, l.x, l.y, l.s * 7 * k, l.c, on * 0.34 * tw);
      dot(ctx, l.x, l.y, l.s * 2.3 * k, l.c, on * tw);
    }
    ctx.restore();

    const manA = cl((t - T.icons - 0.45) / 0.85);
    if (manA) {
      const ms = Math.min(fs * 0.82, w * 0.074);
      const x = Math.max(ms * 1.15, cx - this.maxHW * 0.9);
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(40,36,80,${0.35 * manA})`;
      ctx.beginPath();
      ctx.ellipse(x, this.groundY + ms * 0.72, ms * 0.78, ms * 0.14, 0, 0, TAU);
      ctx.fill();
      cloudStill(
        ctx,
        this.man,
        { x, y: this.groundY - ms * 0.2 + (1 - eo(manA)) * 8, scale: ms, ry: 0.35 + Math.sin(t * 0.6) * 0.12, rx: -0.05, t, d: this.d },
        2.4 * k,
        manA
      );
    }

    this.drawIcons(ctx, t, true);

    const bl = cl((t - T.nameEnd + 0.2) / 0.5);
    if (bl) {
      ctx.globalAlpha = bl;
      ctx.drawImage(this.blushImg, 0, 0, w, h);
      ctx.globalAlpha = 1;
    }

    this.rows.forEach((r, i) => {
      const u = (t - T.name - i * T.step) / 0.42;
      if (u <= 0) return;
      const s = 0.72 + 0.28 * back(u);
      ctx.save();
      ctx.globalAlpha = cl(u * 2.6);
      ctx.translate(cx, r.y);
      ctx.scale(s, s);
      ctx.drawImage(r.img, -r.W / 2, r.base - r.y - r.up, r.W, r.H);
      ctx.restore();
    });

    const top = this.crownTop();
    if (flash) glow(top.x, top.y, w * 0.5, w * 0.5, flash * 0.95);
    if (!from) {
      // Vẽ đúng món đồ đội đầu đã chọn lên đỉnh cây (khi lưu ảnh hoặc khi không dùng WebGL)
      const tilt = this.headwear === 'crown' ? -0.14 : this.headwear === 'bow' ? -0.08 : -0.06;
      cloudStill(ctx, this.topperPts, { ...top, ry: 0.16, rx: -0.22, rz: tilt, t, d: this.d }, 2.6 * k, 1);
    } else if (t > T.crown && t < T.land) {
      for (let i = 1; i < 26; i++) {
        const p = this.crownAt(t - i * 0.018, from);
        dot(ctx, p.x + Math.sin(i * 9) * p.scale * 0.4, p.y + Math.cos(i * 7) * p.scale * 0.3 + i * 0.5, 2.4 * k, [255, 214, 120], 0.7 - i * 0.026);
      }
    }

    for (const [a, b, s, ph] of this.flakes) {
      dot(
        ctx,
        ((a + Math.sin(t * 0.5 + ph) * 0.02 + 1) % 1) * w,
        ((b + t * 0.035 * s) % 1.05) * h,
        s * 1.25 * k,
        [244, 247, 255],
        0.75
      );
    }

    const g = cl((t - T.greet) / 0.8);
    if (g) {
      ctx.globalAlpha = g;
      ctx.drawImage(this.greetImg, 0, (1 - eo(g)) * 6, w, h);
    }
    ctx.globalAlpha = 1;
  }
}
