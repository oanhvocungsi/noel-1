// Hệ hạt 2D dùng cho cảnh cây thông (icon bay, người tuyết dưới gốc, 4 món đồ đội đầu trên ngọn cây & ảnh lưu 1080x1920)
// và bụi vàng hướng dẫn cử chỉ. Đồng bộ hệ tọa độ y hướng xuống như trang-web/js/shapes.js.

export const TAU = Math.PI * 2;
export const cl = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const eio = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

export function rng(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const C = {
  gold: [255, 202, 82],
  goldHi: [255, 240, 178],
  goldLo: [228, 148, 38],
  snow: [240, 246, 255],
  snowLo: [164, 184, 232],
  red: [240, 48, 62],
  redLo: [174, 20, 44],
  pink: [255, 118, 172],
  pinkHi: [255, 198, 224],
  pinkLo: [222, 62, 130],
  pine: [26, 154, 102],
  pineHi: [96, 224, 152],
  pineLo: [14, 96, 68],
  orange: [255, 140, 44],
  wood: [168, 96, 52],
};

export const pick = (a, b, k) => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];

const pt = (x, y, z, c, nx = 0, ny = 0, nz = 1, o) =>
  Object.assign({ x, y, z, c, nx, ny, nz, s: 1 }, o);

function onSphere(R, cx, cy, cz, r, c, o) {
  const u = R() * 2 - 1;
  const a = R() * TAU;
  const q = Math.sqrt(Math.max(0, 1 - u * u));
  const nx = q * Math.cos(a);
  const nz = q * Math.sin(a);
  return pt(cx + nx * r, cy + u * r, cz + nz * r, c, nx, u, nz, o);
}

// 1. Vương miện vàng (ôm tròn 3D quanh đầu)
function crown(R) {
  const k = R();
  const a = R() * TAU;
  const N = 7;
  const rad = (y) => 0.84 + (0.45 - y) * 0.16;
  const frac = (v) => v - Math.floor(v);
  const at = (y, c) => {
    const r = rad(y);
    return pt(Math.sin(a) * r, y, Math.cos(a) * r, c, Math.sin(a), 0, Math.cos(a));
  };
  if (k < 0.34) {
    const e = R();
    return at(e < 0.3 ? 0.46 : e < 0.6 ? 0.18 : 0.18 + R() * 0.28, pick(C.gold, C.goldHi, e < 0.6 ? 0.7 : R() * 0.3));
  }
  if (k < 0.82) {
    const top = 0.14 - Math.pow(1 - Math.abs(frac((a / TAU) * N + 0.5) * 2 - 1), 1.15) * 0.86;
    return at(R() < 0.42 ? top + R() * 0.04 : top + R() * (0.18 - top), pick(C.goldLo, C.goldHi, R()));
  }
  const b = (Math.floor(R() * N) / N) * TAU;
  if (k < 0.93) {
    const r = rad(-0.8);
    return onSphere(R, Math.sin(b) * r, -0.8, Math.cos(b) * r, 0.085, C.goldHi, { s: 1.15 });
  }
  const r = rad(0.32) + 0.02;
  const b2 = b + TAU / N / 2;
  return Object.assign(onSphere(R, Math.sin(b2) * r, 0.32, Math.cos(b2) * r, 0.065, C.red), {
    nx: Math.sin(b2),
    ny: 0,
    nz: Math.cos(b2),
  });
}

// 2. Vòng lá thông xanh ôm quanh đầu + hoa đỏ + ngôi sao vàng giữa trán
function wreath(R) {
  const k = R();
  if (k < 0.58) {
    // Vòng lá thông 3D ôm vòng quanh đầu (torus nghiêng nhẹ như vòng nguyệt quế Noel)
    const a = R() * TAU;
    const tube = R() * TAU;
    const majorR = 0.94;
    const minorR = 0.14 * Math.sqrt(R());
    const cx = Math.sin(a) * majorR;
    const cz = Math.cos(a) * majorR;
    const cy = 0.26 - Math.cos(a) * 0.22;
    const col = pick(C.pineLo, R() < 0.35 ? C.pineHi : C.pine, R());
    return pt(
      cx + Math.sin(a) * Math.cos(tube) * minorR,
      cy + Math.sin(tube) * minorR,
      cz + Math.cos(a) * Math.cos(tube) * minorR,
      col,
      Math.sin(a),
      -0.2,
      Math.cos(a),
      { s: 1.02 }
    );
  }
  if (k < 0.72) {
    // 5 cụm hoa/quả đỏ rực dọc mặt trước vòng lá
    const angs = [-1.1, -0.55, 0, 0.55, 1.1];
    const ang = angs[Math.floor(R() * angs.length)];
    const cx = Math.sin(ang) * 0.96;
    const cz = Math.cos(ang) * 0.96 + 0.08;
    const cy = 0.26 - Math.cos(ang) * 0.22;
    const isCenter = R() < 0.24;
    return onSphere(R, cx, cy, cz, isCenter ? 0.055 : 0.12, isCenter ? C.goldHi : C.red, { s: 1.1 });
  }
  if (k < 0.95) {
    // Ngôi sao 5 cánh vàng rực đặt ở chính giữa phía trên trán
    const p = star(R);
    return pt(p.x * 0.44, p.y * 0.44 - 0.34, p.z * 0.35 + 0.84, p.c, 0, 0, 1, { s: 1.15 });
  }
  // Đốm sáng trắng tuyết điểm xuyết
  const a = R() * TAU;
  return pt(Math.sin(a) * 1.02, 0.22 - Math.cos(a) * 0.22 + (R() - 0.5) * 0.22, Math.cos(a) * 1.02, C.snow, Math.sin(a), 0, Math.cos(a), { s: 0.95 });
}

// 3. Nón ông già Noel (viền bông trắng ôm đầu, chóp đỏ rủ sang một bên, quả bông trắng)
function santa(R) {
  const k = R();
  if (k < 0.34) {
    // Viền lông trắng xốp ôm quanh trán
    const a = R() * TAU;
    const tube = R() * TAU;
    const rad = 0.92;
    const thick = 0.15 + R() * 0.05;
    const bx = Math.sin(a) * (rad + Math.cos(tube) * thick);
    const by = 0.36 + Math.sin(tube) * thick * 0.82;
    const bz = Math.cos(a) * (rad + Math.cos(tube) * thick);
    return pt(bx, by, bz, pick(C.snow, C.snowLo, Math.max(0, Math.sin(tube) * 0.5)), Math.sin(a), Math.sin(tube) * 0.3, Math.cos(a), { s: 1.1 });
  }
  if (k < 0.87) {
    // Chóp nón đỏ thon lên rồi rủ mềm sang bên phải
    const u = Math.pow(R(), 0.72); // 0 ở đáy viền -> 1 ở chóp rủ
    const a = R() * TAU;
    const coneR = 0.84 * Math.pow(1 - u, 1.08);
    // Đường tâm cong: lên cao tới y=-0.88 rồi rủ sang x=+0.88, y=-0.38
    const centerX = u < 0.52 ? Math.pow(u / 0.52, 1.8) * 0.22 : 0.22 + Math.pow((u - 0.52) / 0.48, 1.35) * 0.74;
    const centerY = u < 0.58 ? 0.28 - (u / 0.58) * 1.15 : -0.87 + Math.pow((u - 0.58) / 0.42, 1.65) * 0.55;
    const centerZ = 0.06 - u * 0.12;
    const nx = Math.sin(a);
    const nz = Math.cos(a);
    return pt(
      centerX + nx * coneR,
      centerY + (R() - 0.5) * 0.05,
      centerZ + nz * coneR,
      pick(C.redLo, C.red, 0.45 + 0.55 * (1 - Math.abs(nx) * 0.4)),
      nx,
      -0.25,
      nz,
      { s: 1.02 }
    );
  }
  // Quả bông trắng tròn xốp ở đầu chóp rủ
  return onSphere(R, 0.98, -0.28, -0.05, 0.2, C.snow, { s: 1.18 });
}

// 4. Nơ hồng: hai cánh phồng, nút giữa, hai dải đuôi
function bow(R) {
  const k = R();
  if (k < 0.6) {
    // Hai cánh phồng trái / phải
    const side = R() < 0.5 ? -1 : 1;
    const t = R() * TAU;
    const puff = R() < 0.25 ? 1 : Math.sqrt(R());
    const loopX = side * (0.14 + (0.5 - 0.5 * Math.cos(t)) * 0.86 * puff);
    const loopY = -0.14 + Math.sin(t) * (0.16 + 0.36 * (0.5 - 0.5 * Math.cos(t))) * puff;
    const depth = (R() < 0.5 ? -1 : 1) * 0.22 * Math.sqrt(Math.max(0, 1 - puff * puff * 0.65));
    const isEdge = puff > 0.88;
    return pt(loopX, loopY, depth + 0.25, isEdge ? C.pinkHi : pick(C.pinkLo, C.pink, 0.4 + R() * 0.6), 0, 0, depth >= 0 ? 1 : -0.4, { s: isEdge ? 1.12 : 1.0 });
  }
  if (k < 0.74) {
    // Nút thắt tròn phồng ở giữa
    return onSphere(R, 0, -0.12, 0.32, 0.21, pick(C.pink, C.pinkHi, R() * 0.65), { s: 1.12 });
  }
  // Hai dải đuôi rủ xuống hai bên
  const side = R() < 0.5 ? -1 : 1;
  const u = R();
  const across = R() * 2 - 1;
  const width = 0.11 + u * 0.08;
  const tx = side * (0.1 + u * 0.48) + across * width;
  const ty = 0.02 + u * 0.66 - (u > 0.84 && Math.abs(across) < 0.4 ? (u - 0.84) * 0.55 : 0);
  const tz = 0.24 + Math.sin(u * 3.1) * 0.09;
  return pt(tx, ty, tz, Math.abs(across) > 0.82 ? C.pinkHi : pick(C.pinkLo, C.pink, 0.5 + R() * 0.5), 0, 0, 1, { s: 1.0 });
}

function star(R) {
  const k = Math.floor(R() * 10);
  const v = (i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 0.46 : 1.05;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  const A = v(k);
  const B = v(k + 1);
  let u = R();
  let w = R();
  if (u + w > 1) {
    u = 1 - u;
    w = 1 - w;
  }
  if (R() < 0.3) w = 1 - u;
  const sg = R() < 0.5 ? -1 : 1;
  return pt(
    A[0] * u + B[0] * w,
    A[1] * u + B[1] * w,
    sg * 0.34 * (1 - u - w),
    k % 2 ? pick(C.gold, C.goldHi, 0.75) : pick(C.goldLo, C.gold, 0.45),
    0,
    0,
    sg
  );
}

function heart(R) {
  const t = R() * TAU;
  const u = R() < 0.25 ? 1 : Math.sqrt(R());
  const sg = R() < 0.5 ? -1 : 1;
  const x = Math.pow(Math.sin(t), 3) * u;
  const y = (-(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16) * u;
  const hi = Math.max(0, 1 - Math.hypot(x + 0.42, y + 0.42) * 1.9);
  return pt(x, y, sg * 0.46 * Math.sqrt(Math.max(0, 1 - u * u)), pick(pick(C.redLo, C.red, R() * 0.6 + 0.4), [255, 214, 214], hi), 0, 0, sg);
}

function snowman(R) {
  const k = R();
  const hole = (p, cy) =>
    cy < 0
      ? Math.hypot(Math.abs(p.x) - 0.15, p.y + 0.6) < 0.062 || (p.y > -0.42 && p.y < -0.36 && Math.abs(p.x) < 0.17)
      : Math.abs(p.x) < 0.055 && [0.18, 0.42, 0.66].some((b) => Math.abs(p.y - b) < 0.05);
  const ball = (cy, r) => {
    let p;
    let n = 0;
    do {
      p = onSphere(R, 0, cy, 0, r, C.snow);
      n++;
    } while (n < 12 && p.nz > 0.3 && hole(p, cy));
    p.c = pick(C.snow, C.snowLo, Math.max(0, p.ny * 0.6 + p.nx * 0.35));
    return p;
  };
  if (k < 0.44) return ball(0.44, 0.6);
  if (k < 0.68) return ball(-0.46, 0.38);
  // Mũ len đỏ + viền trắng + cục bông của người tuyết (giữ nét chi tiết của noel-1!)
  if (k < 0.78) {
    const a = R() * TAU;
    const t = R();
    const r = 0.31 * Math.sqrt(Math.max(0, 1 - t * t));
    return pt(Math.cos(a) * r + 0.08 * t, -0.74 - t * 0.28, Math.sin(a) * r, pick(C.redLo, C.red, 0.5 + 0.5 * Math.sin(a)), Math.cos(a), -0.3, Math.sin(a));
  }
  if (k < 0.82) {
    const a = R() * TAU;
    return pt(Math.cos(a) * 0.34, -0.74 + (R() - 0.5) * 0.07, Math.sin(a) * 0.34, C.snow, Math.cos(a), 0, Math.sin(a));
  }
  if (k < 0.85) return onSphere(R, 0.09, -1.04, 0, 0.085, C.snow, { s: 1.1 });
  if (k < 0.93) {
    if (R() < 0.68) {
      const a = R() * TAU;
      const b = R() * TAU;
      const r = 0.35 + Math.cos(b) * 0.072;
      return pt(Math.sin(a) * r, -0.14 + Math.sin(b) * 0.072, Math.cos(a) * r, pick(C.red, C.redLo, R() * 0.5), Math.sin(a), 0, Math.cos(a), { s: 1.05 });
    }
    const v = R();
    return pt(0.2 + R() * 0.12 + v * 0.06, -0.11 + v * 0.38, 0.41 + v * 0.12, R() < 0.2 ? C.snow : C.red, 0.2, 0, 1);
  }
  if (k < 0.965) {
    const v = R();
    const a = R() * TAU;
    const r = (1 - v) * 0.06;
    return pt(Math.cos(a) * r + v * 0.06, -0.46 + Math.sin(a) * r, 0.36 + v * 0.28, C.orange, 0, 0, 1, { s: 1.1 });
  }
  const v = R();
  const sg = R() < 0.5 ? -1 : 1;
  return pt(sg * (0.52 + v * 0.44), 0.22 - v * 0.32 + (v > 0.7 && R() < 0.4 ? -0.08 : 0), 0.08, C.wood, 0, 0, 1);
}

function gift(R) {
  const box = (hx, y0, y1, o) => {
    const f = R();
    const e = R() * 2 - 1;
    const s = R() < 0.2 ? Math.sign(e) : e;
    const y = y0 + (y1 - y0) * R();
    const c = Math.abs(e) < 0.17 ? pick(C.gold, C.goldHi, R()) : pick(C.red, C.redLo, R() * 0.8);
    if (f < 0.4) return pt(s * hx, y, hx, c, 0, 0, 1, o);
    if (f < 0.66) return pt(hx, y, s * hx, c, 1, 0, 0, o);
    if (f < 0.92) return pt(-hx, y, s * hx, c, -1, 0, 0, o);
    return pt(s * hx, y, -hx, c, 0, 0, -1, o);
  };
  const k = R();
  if (k < 0.6) return box(0.72, -0.3, 0.8);
  if (k < 0.71) return box(0.8, -0.52, -0.3, { lid: 1 });
  if (k < 0.9) {
    const x = R() * 2 - 1;
    const z = R() * 2 - 1;
    return pt(x * 0.8, -0.52, z * 0.8, Math.abs(x) < 0.17 || Math.abs(z) < 0.17 ? C.goldHi : C.red, 0, -1, 0, { lid: 1 });
  }
  const a = R() * TAU;
  const sg = R() < 0.5 ? -1 : 1;
  return pt(sg * (0.24 + Math.cos(a) * 0.24), -0.73 - Math.sin(a) * 0.16, (R() - 0.5) * 0.16 + Math.sin(a) * 0.08, pick(C.gold, C.goldHi, R()), 0, 0, 1, { lid: 1, s: 1.1 });
}

const gens = { crown, wreath, santa, bow, star, heart, snowman, gift };
const cache = {};

export function make2D(name, n, seed = 1) {
  const key = `${name}_${n}_${seed}`;
  if (cache[key]) return cache[key];
  const R = rng(seed * 7919 + n);
  const fn = gens[name] || gens.crown;
  return (cache[key] = Array.from({ length: n }, () =>
    Object.assign(fn(R), { ph: R() * TAU, d: R(), dx: R() * 2 - 1, dy: R() * 2 - 1 })
  ));
}

// Bảng chấm sáng gộp tất cả màu vào một canvas để GPU vẽ batch nhanh
const LV = 13;
const CELL = 24;
const GAP = 26;
const COLS = 47;
let atlas = null;

function getAtlas() {
  if (atlas) return atlas;
  atlas = document.createElement('canvas');
  atlas.width = COLS * GAP;
  atlas.height = Math.ceil(LV ** 3 / COLS) * GAP;
  const x = atlas.getContext('2d');
  for (let i = 0; i < LV ** 3; i++) {
    const m = [Math.floor(i / LV / LV), Math.floor(i / LV) % LV, i % LV].map((v) => Math.round((v * 255) / (LV - 1)));
    const hi = m.map((v) => Math.round(v + (255 - v) * 0.55));
    x.save();
    x.translate((i % COLS) * GAP, Math.floor(i / COLS) * GAP);
    const g = x.createRadialGradient(12, 12, 0, 12, 12, 12);
    g.addColorStop(0, `rgba(${hi},1)`);
    g.addColorStop(0.22, `rgba(${m},.95)`);
    g.addColorStop(0.42, `rgba(${m},.26)`);
    g.addColorStop(1, `rgba(${m},0)`);
    x.fillStyle = g;
    x.fillRect(0, 0, CELL, CELL);
    x.restore();
  }
  return atlas;
}

const lv = (v) => (v <= 0 ? 0 : v >= 255 ? LV - 1 : ((v * (LV - 1)) / 255 + 0.5) | 0);

export function dot(ctx, x, y, size, c, a) {
  if (a <= 0.01) return;
  const at = getAtlas();
  const i = (lv(c[0]) * LV + lv(c[1])) * LV + lv(c[2]);
  const d = size * 2.4;
  ctx.globalAlpha = a > 1 ? 1 : a;
  ctx.drawImage(at, (i % COLS) * GAP, ((i / COLS) | 0) * GAP, CELL, CELL, x - d / 2, y - d / 2, d, d);
}

function project(p, v, o) {
  let { x, y, z, nx, ny, nz } = p;
  let a, b, c, s;
  c = Math.cos(v.ry || 0);
  s = Math.sin(v.ry || 0);
  a = x * c + z * s;
  z = -x * s + z * c;
  x = a;
  a = nx * c + nz * s;
  nz = -nx * s + nz * c;
  nx = a;
  c = Math.cos(v.rx || 0);
  s = Math.sin(v.rx || 0);
  a = y * c - z * s;
  z = y * s + z * c;
  y = a;
  nz = ny * s + nz * c;
  if (v.rz) {
    c = Math.cos(v.rz);
    s = Math.sin(v.rz);
    a = x * c - y * s;
    y = x * s + y * c;
    x = a;
  }
  b = 1 / (1 - z * 0.16);
  o.x = v.x + x * v.scale * b;
  o.y = v.y + y * v.scale * b;
  o.k = b;
  o.a = nz > 0.08 ? 1 : nz > -0.1 ? 0.45 : 0.14;
  return o;
}

const A = {};

export function cloud(ctx, pts, v, size, alpha) {
  for (const p of pts) {
    project(p, v, A);
    dot(ctx, A.x, A.y, size * p.s * A.k, p.c, alpha * A.a * (0.8 + 0.2 * Math.sin((v.t || 0) * 3 + p.ph)));
  }
}

const stills = new Map();

export function cloudStill(ctx, pts, v, size, alpha) {
  if (alpha <= 0.01) return;
  const q = Math.round((v.ry || 0) * 14);
  const sc = Math.max(4, Math.round((v.scale * 1.08) / 4) * 4);
  const d = v.d || Math.min(2, window.devicePixelRatio || 1);
  const R = sc * 1.85;
  let set = stills.get(pts);
  if (!set) stills.set(pts, (set = new Map()));
  const key = `${q}_${sc}_${v.rx}_${Math.round(size * 10)}_${d}`;
  let im = set.get(key);
  if (!im) {
    if (set.size > 60) set.clear();
    im = document.createElement('canvas');
    im.width = im.height = Math.ceil(R * 2 * d);
    const x = im.getContext('2d');
    x.scale(d, d);
    cloud(x, pts, { x: R, y: R, scale: sc, ry: q / 14, rx: v.rx, t: 0 }, (size * sc) / v.scale, 1);
    set.set(key, im);
  }
  const k = v.scale / sc;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.translate(v.x, v.y);
  ctx.rotate(v.rz || 0);
  ctx.drawImage(im, -R * k, -R * k, R * 2 * k, R * 2 * k);
  ctx.restore();
  for (let i = 0; i < 12; i++) {
    const p = pts[(i * 37) % pts.length];
    const s = Math.sin((v.t || 0) * 2.4 + i * 1.9);
    if (s < 0.5) continue;
    project(p, v, A);
    if (A.a > 0.45) dot(ctx, A.x, A.y, size * 1.9, [255, 250, 226], (s - 0.5) * 2 * alpha);
  }
}
