// Bàn tay hướng dẫn nét sáng vàng + hạt bụi tụ/vỡ (hỗ trợ đủ cả 7 pha: swipe, v, point, palms, shake, heart, chin, thumbs)
import { cl, dot, rng } from './shapes2d.js';

const GOLD = '#ffd98a';
const S = 340;
const LW = 7;

// gốc x, y, góc, dài, dày: cái, trỏ, giữa, áp út, út
const FING = [
  [-0.36, 0.5, -0.82, 0.74, 0.24],
  [-0.32, 0, -0.13, 0.92, 0.215],
  [-0.1, -0.07, -0.02, 1.04, 0.225],
  [0.125, -0.03, 0.09, 0.95, 0.215],
  [0.335, 0.1, 0.24, 0.74, 0.185],
];

const UP = {
  open: [1, 1, 1, 1, 1],
  v: [0, 1, 1, 0, 0],
  point: [0, 1, 0, 0, 0],
};

const mk = (n) => {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return c;
};

const off = mk(S);
const ox = off.getContext('2d', { willReadFrequently: true });
const side = mk(S);
const sx = side.getContext('2d');

function rr(x, a, b, w, h, r) {
  x.beginPath();
  x.moveTo(a + r, b);
  x.arcTo(a + w, b, a + w, b + h, r);
  x.arcTo(a + w, b + h, a, b + h, r);
  x.arcTo(a, b + h, a, b, r);
  x.arcTo(a, b, a + w, b, r);
  x.closePath();
}

function union(x, u, items) {
  for (const pass of [0, 1]) {
    x.globalCompositeOperation = pass ? 'destination-out' : 'source-over';
    x.strokeStyle = x.fillStyle = GOLD;
    x.lineCap = x.lineJoin = 'round';
    for (const it of items) {
      if (it.box) {
        const [a, b, w, h, r] = it.box;
        const g = pass ? -LW / 2 : LW / 2;
        rr(x, a * u - g, b * u - g, w * u + g * 2, h * u + g * 2, Math.max(2, r * u + g));
        x.fill();
      } else {
        x.lineWidth = it.w * u + (pass ? -LW : LW);
        x.beginPath();
        it.path(x, u);
        x.stroke();
      }
    }
  }
  x.globalCompositeOperation = 'source-over';
}

const seg = (a, b, c, d, w) => ({
  w,
  path: (x, u) => {
    x.moveTo(a * u, b * u);
    x.lineTo(c * u + 0.01, d * u);
  },
});

function palm(x, u, up, f) {
  const items = [
    { box: [-0.45, -0.1, 0.9, 1.02, 0.3] },
    { box: [-0.3, 0.7, 0.6, 0.62, 0.12] },
  ];
  const curl = [];
  FING.forEach(([bx, by, an, len, w], i) => {
    const k = up[i] ? 1 : 1 - f;
    const spread = up === UP.v ? (i === 1 ? -0.1 * f : i === 2 ? 0.16 * f : 0) : 0;
    const a = an + spread;
    if (i === 0 && !up[0]) {
      items.push(seg(bx, by, bx + Math.sin(a) * len * k, by - Math.cos(a) * len * k, w));
      if (f > 0.5) curl.push(seg(-0.34, 0.56, 0.12, 0.4, w * 0.95));
      return;
    }
    const L = len * (0.12 + 0.88 * k);
    items.push(seg(bx, by, bx + Math.sin(a) * L, by - Math.cos(a) * L, w));
    if (!up[i] && f > 0.5) curl.unshift(seg(bx, by + 0.02, bx * 0.92, by + 0.34, w * 0.98));
  });
  union(x, u, items);
  x.globalAlpha = cl((f - 0.5) * 2);
  curl.forEach((c) => union(x, u, [c]));
  x.globalAlpha = 1;
}

function thumb(x, u, f) {
  union(x, u, [
    { box: [-0.46, -0.14, 0.84, 0.92, 0.24] },
    { box: [-0.98, 0.04, 0.7, 0.6, 0.1] },
    seg(-0.24, 0.02, -0.2 + 0.05 * f, -0.1 - 0.72 * f, 0.27),
  ]);
  for (let i = 0; i < 4; i++) {
    union(x, u, [seg(-0.02, i * 0.213, 0.36 - (i === 3 ? 0.06 : 0), i * 0.213, 0.2)]);
  }
}

function halfHeart(x, u) {
  const cur = (a, w) => ({
    w,
    path: (c, s) => {
      c.moveTo(a[0] * s, a[1] * s);
      c.bezierCurveTo(a[2] * s, a[3] * s, a[4] * s, a[5] * s, a[6] * s, a[7] * s);
    },
  });
  union(x, u, [{ box: [-1.42, 0, 0.62, 0.92, 0.22] }, { box: [-1.36, 0.6, 0.5, 0.75, 0.1] }]);
  union(x, u, [cur([-1.22, 0.1, -1.3, -0.9, -0.6, -1.12, -0.12, -0.82], 0.19)]);
  union(x, u, [cur([-1.14, 0.1, -1.14, -0.68, -0.56, -0.9, -0.1, -0.62], 0.195)]);
  union(x, u, [cur([-0.98, 0.2, -1, -0.5, -0.44, -0.74, -0.1, -0.34], 0.21)]);
  union(x, u, [cur([-1.02, 0.42, -0.7, 0.42, -0.36, 0.56, -0.1, 0.86], 0.24)]);
}

// Pha 6: đường cằm mềm phía trên + bàn tay đưa lên vuốt cằm
function chinGesture(x, u, f) {
  x.save();
  x.strokeStyle = GOLD;
  x.lineCap = 'round';
  x.lineWidth = LW * 0.9;
  x.globalAlpha = 0.78;
  x.beginPath();
  x.arc(0, -1.05 * u, 0.72 * u, 0.24 * Math.PI, 0.76 * Math.PI);
  x.stroke();
  x.restore();

  x.save();
  x.translate(0, (0.42 - f * 0.36) * u);
  x.scale(0.84, 0.84);
  palm(x, u, UP.open, 0.25 * f);
  x.restore();
}

// Pha 1: 1 ngón trỏ vuốt ngang kèm mũi tên cong ánh vàng
function swipeGesture(x, u, f) {
  const shift = (f - 0.5) * 1.15;
  x.save();
  x.strokeStyle = GOLD;
  x.lineCap = 'round';
  x.lineWidth = LW * 0.85;
  x.globalAlpha = 0.75;
  x.beginPath();
  x.moveTo(-0.95 * u, -0.92 * u);
  x.quadraticCurveTo(0, -1.2 * u, 0.95 * u, -0.92 * u);
  x.stroke();
  // Đầu mũi tên hai phía
  for (const s of [-1, 1]) {
    x.beginPath();
    x.moveTo(s * 0.72 * u, -1.1 * u);
    x.lineTo(s * 0.98 * u, -0.92 * u);
    x.lineTo(s * 0.75 * u, -0.74 * u);
    x.stroke();
  }
  x.restore();

  x.save();
  x.translate(shift * u, 0.16 * u);
  x.rotate(shift * 0.18);
  x.scale(0.84, 0.84);
  palm(x, u, UP.point, 1);
  x.restore();
}

// Pha 4 bước 2: hai bàn tay ôm quả cầu lắc qua lại
function shakeGesture(x, u, f) {
  const sway = Math.sin(f * Math.PI * 2) * 0.24;
  x.save();
  x.translate(sway * u, 0);
  for (const m of [1, -1]) {
    x.save();
    x.scale(m, 1);
    x.translate(-1.05 * u, 0.08 * u);
    x.scale(-0.92, 0.92);
    palm(x, u, UP.open, 0);
    x.restore();
  }
  // Nét vòng cung báo hiệu lắc qua lại hai bên
  x.strokeStyle = GOLD;
  x.lineCap = 'round';
  x.lineWidth = LW * 0.75;
  x.globalAlpha = 0.78;
  for (const m of [-1, 1]) {
    x.beginPath();
    x.arc(m * 1.52 * u, -0.15 * u, 0.38 * u, m > 0 ? -0.7 : Math.PI - 0.7, m > 0 ? 0.7 : Math.PI + 0.7);
    x.stroke();
  }
  x.restore();
}

const KINDS = {
  swipe: { f: (x, u, k) => swipeGesture(x, u, k), u: 0.28 },
  v: { f: (x, u, k) => palm(x, u, UP.v, k), u: 0.3 },
  point: { f: (x, u, k) => palm(x, u, UP.point, k), u: 0.3 },
  palms: { f: (x, u) => palm(x, u, UP.open, 0), u: 0.215, pair: 1.1, flip: 1 },
  shake: { f: (x, u, k) => shakeGesture(x, u, k), u: 0.22 },
  heart: { f: (x, u) => halfHeart(x, u), u: 0.25, pair: 0 },
  chin: { f: (x, u, k) => chinGesture(x, u, k), u: 0.27 },
  thumbs: { f: (x, u, k) => thumb(x, u, k), u: 0.24, pair: 0.86 },
};

function paint(kind, fold) {
  const K = KINDS[kind] || KINDS.v;
  const u = K.u * S;
  ox.setTransform(1, 0, 0, 1, 0, 0);
  ox.globalAlpha = 1;
  ox.globalCompositeOperation = 'source-over';
  ox.clearRect(0, 0, S, S);
  if (K.pair == null) {
    ox.translate(S / 2, S * 0.53);
    K.f(ox, u, fold);
  } else {
    for (const m of [1, -1]) {
      sx.setTransform(1, 0, 0, 1, 0, 0);
      sx.clearRect(0, 0, S, S);
      sx.translate(S / 2, S * 0.53);
      sx.scale(m, 1);
      sx.translate(-K.pair * u, 0);
      if (K.flip) sx.scale(-1, 1);
      K.f(sx, u, fold);
      ox.drawImage(side, 0, 0);
    }
  }
  ox.setTransform(1, 0, 0, 1, 0, 0);
  return off;
}

const G = S + 60;
const glowCache = {};

function glowing(kind, fold) {
  const isStatic = kind === 'palms' || kind === 'heart';
  const q = isStatic ? 0 : Math.round(fold * 16);
  const key = `${kind}_${q}`;
  if (glowCache[key]) return glowCache[key];
  const c = mk(G);
  const x = c.getContext('2d');
  x.shadowColor = 'rgba(255,186,72,.88)';
  x.shadowBlur = 20;
  x.drawImage(paint(kind, q / 16), 30, 30);
  return (glowCache[key] = c);
}

const dustCache = {};

function dustOf(kind) {
  if (dustCache[kind]) return dustCache[kind];
  paint(kind, 1);
  const d = ox.getImageData(0, 0, S, S).data;
  const pool = [];
  const R = rng(31);
  for (let i = 3, n = 0; i < d.length; i += 4, n++) if (d[i] > 150) pool.push(n);
  if (!pool.length) pool.push(Math.floor((S * S) / 2));
  return (dustCache[kind] = Array.from({ length: 240 }, () => {
    const n = pool[Math.floor(R() * pool.length)];
    const a = R() * 6.283;
    const r = 0.35 + R() * 0.5;
    return [(n % S) / S - 0.5, Math.floor(n / S) / S - 0.5, Math.cos(a) * r, Math.sin(a) * r, R(), R() * 6.283];
  }));
}

export function drawGuide(ctx, kind, cx, cy, size, { gather, fold, burst, alpha = 1, hold = 0 }, t) {
  const line = cl((gather - 0.72) * 3.8) * (1 - cl(burst * 2.4)) * alpha;
  const b = 1 - Math.pow(1 - burst, 3);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Vòng sáng tiến độ khi đang giữ cử chỉ
  if (hold > 0.04 && !burst) {
    ctx.save();
    ctx.globalAlpha = 0.45 + hold * 0.5;
    ctx.strokeStyle = '#ffe599';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.48, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * hold);
    ctx.stroke();
    ctx.restore();
  }

  for (const [x, y, dx, dy, d, ph] of dustOf(kind)) {
    const g = 1 - gather;
    const keep = line > 0.5 && !burst ? (d < 0.25 ? 0.9 : 0) : 1;
    if (!keep) continue;
    dot(
      ctx,
      cx + (x + dx * g + dx * b * 0.82) * size,
      cy + (y + dy * g + (dy - 0.24) * b * 0.82) * size,
      (1.6 + d * 1.25) * (1 + burst * 0.5 + hold * 0.2),
      [255, 214, 130],
      keep * alpha * (0.35 + gather * 0.6) * (1 - burst) * (0.7 + 0.3 * Math.sin(t * 4 + ph))
    );
  }

  if (line > 0) {
    const z = ((size * G) / S) * (1 + 0.04 * fold + hold * 0.08);
    const im = glowing(kind, fold);
    const put = (a) => {
      ctx.globalAlpha = a;
      ctx.drawImage(im, cx - z / 2, cy - z / 2, z, z);
    };
    ctx.globalCompositeOperation = 'source-over';
    put(line);
    if (burst || hold > 0.2) {
      ctx.globalCompositeOperation = 'lighter';
      put(line * (burst ? 1 : hold * 0.65));
    }
  }
  ctx.restore();
}

export function warmGuide(kind) {
  dustOf(kind);
  const steps = kind === 'palms' || kind === 'heart' ? 0 : 8;
  for (let i = 0; i <= steps; i++) glowing(kind, steps ? i / steps : 0);
}
