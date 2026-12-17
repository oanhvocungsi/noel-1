/**
 * Bộ tạo đám hạt 3D cho WebGL (hệ tọa độ màn hình chuẩn: +X sang phải, +Y hướng xuống, +Z hướng về người xem).
 * Mỗi điểm đóng gói 12 float (48 byte):
 *   [0..2]  pos (x, y, z)
 *   [3..5]  normal (nx, ny, nz)
 *   [6..8]  color (r, g, b trong 0..1.5)
 *   [9]     size
 *   [10]    tag (0=thường, 1=nắp hộp quà xoay quanh cạnh sau, 2=kính Fresnel cầu tuyết,
 *                3=trái tim đập, 4=tuyết bay trong cầu phản ứng lắc, 5=râu/má hồng)
 *   [11]    seed (0..1 cho lệch nhịp và lấp lánh)
 */
export const STRIDE = 12;

const TAU = Math.PI * 2;
const { cos, sin, sqrt, abs, pow, max, min, floor, PI } = Math;

export function randomSequence(seed = 813) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class CloudBuilder {
  constructor(count, seed) {
    this.count = count;
    this.data = new Float32Array(count * STRIDE);
    this.rand = randomSequence(seed);
    this.cursor = 0;
    this.tag = 0;
  }

  j() {
    return this.rand() - 0.5;
  }

  dot(x, y, z, hex, brightness = 1, size = 1, nx = 0, ny = 0, nz = 1, tag = null) {
    if (this.cursor >= this.count) return;
    const t = this.cursor++ * STRIDE;
    const r = this.rand();
    const light = (brightness * (0.76 + r * 0.42 + (r > 0.93 ? 0.35 : 0))) / 255;
    const d = this.data;
    d[t] = x;
    d[t + 1] = y;
    d[t + 2] = z;
    d[t + 3] = nx;
    d[t + 4] = ny;
    d[t + 5] = nz;
    d[t + 6] = ((hex >> 16) & 255) * light;
    d[t + 7] = ((hex >> 8) & 255) * light;
    d[t + 8] = (hex & 255) * light;
    d[t + 9] = size * (0.7 + this.rand() * 0.62);
    d[t + 10] = tag !== null ? tag : this.tag;
    d[t + 11] = this.rand();
  }

  fill(ratio, fn) {
    const end = min(this.count, this.cursor + Math.round(this.count * ratio));
    while (this.cursor < end) fn();
  }

  fillRemaining(fn) {
    while (this.cursor < this.count) fn();
  }

  ball(ratio, cx, cy, cz, rx, ry, rz, hex, brightness = 1, size = 1, tag = null) {
    this.fill(ratio, () => {
      const a = TAU * this.rand();
      const v = this.j() * 2;
      const r = sqrt(max(0, 1 - v * v));
      const nx = cos(a) * r;
      const nz = sin(a) * r;
      const shade = 0.84 - 0.2 * v + 0.16 * nz;
      this.dot(cx + rx * nx, cy + ry * v, cz + rz * nz, hex, brightness * shade, size, nx, v, nz, tag);
    });
  }

  line(ratio, a, b, rad, hex, brightness = 1.12, size = 1) {
    this.fill(ratio, () => {
      const t = this.rand();
      this.dot(
        a[0] + t * (b[0] - a[0]) + this.j() * rad,
        a[1] + t * (b[1] - a[1]) + this.j() * rad,
        a[2] + t * (b[2] - a[2]) + this.j() * rad,
        hex,
        brightness,
        size,
        0,
        0,
        1
      );
    });
  }

  star5(ratio, cx, cy, cz, radius, depth = 0.2, hexA = 0xffb838, hexB = 0xfff0b2, size = 1) {
    this.fill(ratio, () => {
      const i = floor(this.rand() * 10);
      const a = -PI / 2 + (i * PI) / 5;
      const b = a + PI / 5;
      const ra = i % 2 ? 0.45 : 1.0;
      const rb = i % 2 ? 1.0 : 0.45;
      let u = this.rand();
      let w = this.rand();
      if (u + w > 1) {
        u = 1 - u;
        w = 1 - w;
      }
      if (this.rand() < 0.28) w = 1 - u;
      const sg = this.rand() < 0.5 ? 1 : -1;
      const edge = u + w > 0.88;
      this.dot(
        cx + radius * (cos(a) * ra * u + cos(b) * rb * w),
        cy + radius * (sin(a) * ra * u + sin(b) * rb * w),
        cz + sg * depth * (1 - u - w),
        edge ? hexB : hexA,
        edge ? 1.32 : i % 2 ? 1.18 : 0.96,
        edge ? size * 1.16 : size,
        0,
        0,
        sg
      );
    });
  }

  shuffle() {
    const d = this.data;
    for (let i = this.count - 1; i > 0; i--) {
      const k = floor(this.rand() * (i + 1));
      if (i === k) continue;
      const iOff = i * STRIDE;
      const kOff = k * STRIDE;
      for (let c = 0; c < STRIDE; c++) {
        const tmp = d[iOff + c];
        d[iOff + c] = d[kOff + c];
        d[kOff + c] = tmp;
      }
    }
    return this.data;
  }
}

const GOLD = 0xffbc3e;
const GOLD_HI = 0xfff0b8;
const GOLD_LO = 0xe39022;
const AMBER = 0xff8e2b;
const RED = 0xf2283e;
const RED_LO = 0xad142d;
const PINK = 0xff70ac;
const PINK_HI = 0xffd0e6;
const PINK_LO = 0xd9387e;
const WHITE = 0xf2f7ff;
const ICE = 0x99d6ff;
const COAL = 0x1e2444;

// --- Đám bụi trung gian ---
export function createDust(count) {
  const b = new CloudBuilder(count, 11);
  b.fillRemaining(() => {
    const u = b.j() * 2;
    const a = b.rand() * TAU;
    const q = sqrt(max(0, 1 - u * u));
    const r = 0.25 + 1.05 * pow(b.rand(), 1.5);
    b.dot(q * cos(a) * r, u * r, q * sin(a) * r, b.rand() < 0.5 ? WHITE : GOLD_HI, 1.15, 0.95);
  });
  return b.shuffle();
}

// --- PHA 1 · ĐỒ ĐỘI ĐẦU 1: Vương miện vàng 3D (ôm đầu) ---
export function createCrown(count) {
  const b = new CloudBuilder(count, 101);
  const N = 7;
  const rad = (y) => 0.84 + (0.45 - y) * 0.17;
  const frac = (v) => v - floor(v);

  b.fill(0.34, () => {
    const a = b.rand() * TAU;
    const e = b.rand();
    const y = e < 0.28 ? 0.46 : e < 0.56 ? 0.18 : 0.18 + b.rand() * 0.28;
    const r = rad(y);
    b.dot(sin(a) * r, y, cos(a) * r, e < 0.56 ? GOLD_HI : GOLD, 1.18, 1.05, sin(a), 0, cos(a));
  });

  b.fill(0.46, () => {
    const a = b.rand() * TAU;
    const top = 0.14 - pow(1 - abs(frac((a / TAU) * N + 0.5) * 2 - 1), 1.15) * 0.88;
    const y = b.rand() < 0.44 ? top + b.rand() * 0.04 : top + b.rand() * (0.18 - top);
    const r = rad(y);
    b.dot(sin(a) * r, y, cos(a) * r, b.rand() < 0.4 ? GOLD_HI : GOLD, 1.14, 1.0, sin(a), -0.1, cos(a));
  });

  // Ngọc tròn trên đỉnh 7 gai
  for (let i = 0; i < N; i++) {
    const ang = (i / N) * TAU;
    const r = rad(-0.82);
    b.ball(0.11 / N, sin(ang) * r, -0.82, cos(ang) * r, 0.09, 0.09, 0.09, GOLD_HI, 1.38, 1.15);
  }

  // Đá ruby đỏ quanh vành vương miện
  for (let i = 0; i < N; i++) {
    const ang = ((i + 0.5) / N) * TAU;
    const r = rad(0.32) + 0.03;
    b.ball(0.08 / N, sin(ang) * r, 0.32, cos(ang) * r, 0.07, 0.07, 0.06, RED, 1.32, 1.12);
  }

  b.fillRemaining(() => {
    const a = b.rand() * TAU;
    const r = rad(0.1) + b.j() * 0.12;
    b.dot(sin(a) * r, -0.2 + b.j() * 0.8, cos(a) * r, GOLD_HI, 1.25, 0.85, sin(a), 0, cos(a));
  });
  return b.shuffle();
}

// --- PHA 1 · ĐỒ ĐỘI ĐẦU 2: Vòng lá thông xanh ôm quanh đầu + hoa đỏ + ngôi sao vàng ---
export function createWreath(count) {
  const b = new CloudBuilder(count, 102);
  const greens = [0x0f8a5f, 0x1bb87a, 0x4ae096, 0x89f0ac, 0x0b5f47];

  // Vòng lá thông 3D ôm trọn chu vi đầu (không bị dẹt!)
  b.fill(0.55, () => {
    const a = b.rand() * TAU;
    const tube = b.rand() * TAU;
    const majorR = 0.94;
    const minorR = 0.06 + sqrt(b.rand()) * 0.12;
    const cx = sin(a) * majorR;
    const cz = cos(a) * majorR;
    const cy = 0.25 - cos(a) * 0.22; // nhô nhẹ phía trán, ôm thấp ra phía sau đầu
    const hex = greens[floor(b.rand() * greens.length)];
    b.dot(
      cx + sin(a) * cos(tube) * minorR,
      cy + sin(tube) * minorR,
      cz + cos(a) * cos(tube) * minorR,
      hex,
      1.18,
      1.02,
      sin(a),
      -0.18,
      cos(a)
    );
  });

  // 5 cụm hoa / quả nhựa ruồi đỏ-vàng dọc nửa trước vòng lá
  for (const ang of [-1.15, -0.56, 0, 0.56, 1.15]) {
    const cx = sin(ang) * 0.96;
    const cz = cos(ang) * 0.96 + 0.08;
    const cy = 0.25 - cos(ang) * 0.22;
    b.ball(0.03, cx, cy, cz, 0.11, 0.1, 0.09, RED, 1.38, 1.08);
    b.ball(0.01, cx, cy, cz + 0.06, 0.05, 0.05, 0.04, GOLD_HI, 1.45, 1.05);
  }

  // Ngôi sao 5 cánh vàng rực đặt ở chính giữa phía trước trán
  b.star5(0.2, 0, -0.36, 0.86, 0.44, 0.12, GOLD, GOLD_HI, 1.16);

  // Hạt đèn tuyết nhỏ lung linh quanh vòng lá
  b.fillRemaining(() => {
    const a = b.rand() * TAU;
    const r = 0.96 + b.j() * 0.24;
    b.dot(sin(a) * r, 0.22 - cos(a) * 0.22 + b.j() * 0.24, cos(a) * r, b.rand() < 0.5 ? WHITE : GOLD_HI, 1.38, 0.9, sin(a), 0, cos(a));
  });
  return b.shuffle();
}

// --- PHA 1 · ĐỒ ĐỘI ĐẦU 3: Nón ông già Noel (viền bông trắng, chóp đỏ rủ, quả bông trắng) ---
export function createSantaHat(count) {
  const b = new CloudBuilder(count, 103);

  // 1. Viền lông tuyết trắng dày xốp ôm quanh trán
  b.fill(0.34, () => {
    const a = b.rand() * TAU;
    const tube = b.rand() * TAU;
    const majorR = 0.92;
    const minorR = 0.11 + sqrt(b.rand()) * 0.095;
    const bx = sin(a) * (majorR + cos(tube) * minorR);
    const by = 0.35 + sin(tube) * minorR * 0.85;
    const bz = cos(a) * (majorR + cos(tube) * minorR);
    b.dot(bx, by, bz, b.rand() < 0.25 ? 0xdbe9ff : WHITE, 1.15 - 0.14 * sin(tube), 1.12, sin(a), sin(tube) * 0.3, cos(a));
  });

  // 2. Chóp nón đỏ nhung cong mềm rủ sang bên phải
  b.fill(0.54, () => {
    const u = pow(b.rand(), 0.72);
    const a = b.rand() * TAU;
    const r = 0.85 * pow(1 - u, 1.06);
    const cx = u < 0.52 ? pow(u / 0.52, 1.8) * 0.24 : 0.24 + pow((u - 0.52) / 0.48, 1.35) * 0.76;
    const cy = u < 0.58 ? 0.26 - (u / 0.58) * 1.14 : -0.88 + pow((u - 0.58) / 0.42, 1.65) * 0.56;
    const cz = 0.05 - u * 0.14;
    const nx = sin(a);
    const nz = cos(a);
    const hex = b.rand() < 0.25 ? RED_LO : RED;
    b.dot(cx + nx * r, cy + b.j() * 0.04, cz + nz * r, hex, 1.18 + 0.15 * nz, 1.04, nx, -0.25, nz);
  });

  // 3. Quả bông trắng tròn xốp ở đỉnh chóp rủ
  b.ball(0.11, 1.02, -0.27, -0.08, 0.21, 0.21, 0.21, WHITE, 1.24, 1.16);
  b.fillRemaining(() => {
    const a = b.rand() * TAU;
    b.dot(1.02 + cos(a) * 0.22, -0.27 + sin(a) * 0.22, -0.08, WHITE, 1.3, 0.9);
  });
  return b.shuffle();
}

// --- PHA 1 · ĐỒ ĐỘI ĐẦU 4: Nơ hồng (2 cánh phồng, nút giữa, 2 dải đuôi) ---
export function createPinkBow(count) {
  const b = new CloudBuilder(count, 104);

  // Hai cánh phồng 3D có viền sáng
  b.fill(0.58, () => {
    const side = b.rand() < 0.5 ? -1 : 1;
    const t = b.rand() * TAU;
    const puff = b.rand() < 0.24 ? 1 : sqrt(b.rand());
    const lobe = (1 - cos(t)) * 0.5;
    const lx = side * (0.14 + lobe * 0.88 * puff);
    const ly = -0.14 + sin(t) * (0.16 + 0.37 * lobe) * puff;
    const sg = b.rand() < 0.5 ? 1 : -1;
    const lz = 0.26 + sg * 0.22 * sqrt(max(0, 1 - puff * puff * 0.62));
    const isRim = puff > 0.87;
    const hex = isRim ? PINK_HI : b.rand() < 0.28 ? PINK_LO : PINK;
    b.dot(lx, ly, lz, hex, isRim ? 1.36 : 1.16 + 0.16 * sg, isRim ? 1.12 : 1.02, 0, 0, sg);
  });

  // Nút giữa tròn phồng
  b.ball(0.14, 0, -0.12, 0.34, 0.21, 0.19, 0.2, PINK, 1.26, 1.12);

  // Hai dải đuôi rủ xuống có cắt đuôi én
  b.fillRemaining(() => {
    const side = b.rand() < 0.5 ? -1 : 1;
    const u = b.rand();
    const across = b.j() * 2;
    const halfW = 0.1 + u * 0.085;
    const notch = u > 0.83 && abs(across) < 0.42 ? (u - 0.83) * 0.52 : 0;
    const tx = side * (0.1 + u * 0.48) + across * halfW;
    const ty = 0.02 + u * 0.68 - notch;
    const tz = 0.24 + sin(u * 3.2) * 0.09;
    const rim = abs(across) > 0.8;
    b.dot(tx, ty, tz, rim ? PINK_HI : PINK, rim ? 1.3 : 1.12, 1.0, 0, 0, 1);
  });
  return b.shuffle();
}

// --- PHA 2 · Ngôi sao hạt 3D (vàng / cam) & Trăng khuyết hạt 3D (bạc-vàng) ---
export function createStar(count, warmOrange = false) {
  const b = new CloudBuilder(count, warmOrange ? 202 : 201);
  b.star5(0.84, 0, 0, 0, 0.94, 0.26, warmOrange ? AMBER : GOLD, GOLD_HI, 1.08);
  b.ball(0.08, 0, 0, 0, 0.18, 0.18, 0.16, GOLD_HI, 1.42, 1.0);
  b.fillRemaining(() => {
    const a = b.rand() * TAU;
    const r = 0.65 + b.rand() * 0.36;
    b.dot(cos(a) * r, sin(a) * r, b.j() * 0.22, GOLD_HI, 1.2, 0.82);
  });
  return b.shuffle();
}

export function createCrescentMoon(count) {
  const b = new CloudBuilder(count, 205);
  const R1 = 0.95;
  const cx2 = 0.36;
  const cy2 = -0.14;
  const R2 = 0.78;

  b.fill(0.9, () => {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 24; tries++) {
      const a = b.rand() * TAU;
      const r = b.rand() < 0.24 ? R1 : sqrt(b.rand()) * R1;
      x = cos(a) * r;
      y = sin(a) * r;
      if (Math.hypot(x - cx2, y - cy2) >= R2) break;
    }
    const edgeOut = abs(Math.hypot(x, y) - R1) < 0.07;
    const edgeIn = abs(Math.hypot(x - cx2, y - cy2) - R2) < 0.07;
    const rim = edgeOut || edgeIn;
    const sg = b.rand() < 0.5 ? 1 : -1;
    const z = sg * 0.24 * (rim ? 0.2 : sqrt(max(0, 1 - (x * x + y * y) / (R1 * R1))));
    const hex = rim ? 0xfff8e6 : b.rand() < 0.45 ? 0xdde9ff : 0xffe9b5;
    b.dot(x, y, z, hex, rim ? 1.36 : 1.14, rim ? 1.14 : 1.0, 0, 0, sg);
  });

  // Vài hạt bụi lấp lánh quanh trăng
  b.fillRemaining(() => {
    const a = b.rand() * TAU;
    const r = 0.72 + b.rand() * 0.36;
    b.dot(cos(a) * r, sin(a) * r, b.j() * 0.2, 0xfff5db, 1.25, 0.85);
  });
  return b.shuffle();
}

// --- PHA 3 & 4 · Người tuyết chi tiết 3D (có mũ len, khăn choàng, mũi cà rốt, mắt than, cành cây) ---
function appendSnowman(b, cx, cy, cz, sc) {
  // Thân dưới & đầu (chú ý +Y hướng xuống!)
  b.ball(0.32, cx, cy + 0.36 * sc, cz, 0.54 * sc, 0.51 * sc, 0.49 * sc, WHITE, 1.08);
  b.ball(0.21, cx, cy - 0.34 * sc, cz, 0.36 * sc, 0.35 * sc, 0.35 * sc, WHITE, 1.15);

  // Khăn choàng đỏ + đuôi khăn
  b.fill(0.08, () => {
    const a = TAU * b.rand();
    b.dot(
      cx + 0.36 * sc * cos(a),
      cy + (-0.06 + b.j() * 0.13 + 0.03 * sin(a * 2)) * sc,
      cz + 0.36 * sc * sin(a),
      RED,
      1.16,
      1.05,
      cos(a),
      0,
      sin(a)
    );
  });
  b.fill(0.04, () => {
    const t = b.rand();
    b.dot(
      cx + (0.16 + 0.15 * t + b.j() * 0.11) * sc,
      cy + (-0.06 + 0.46 * t) * sc,
      cz + (0.52 - 0.14 * (1 - t) ** 2) * sc,
      b.rand() < 0.12 ? GOLD_HI : RED,
      1.18,
      1.05
    );
  });

  // Mắt than, má hồng, tay cành cây
  for (const d of [-1, 1]) {
    b.ball(0.011, cx + d * 0.135 * sc, cy - 0.39 * sc, cz + 0.32 * sc, 0.033 * sc, 0.037 * sc, 0.03 * sc, COAL, 0.95);
    b.line(0.018, [cx + d * 0.38 * sc, cy + 0.16 * sc, cz], [cx + d * 0.82 * sc, cy - 0.11 * sc, cz], 0.036 * sc, 0xb2683d);
    b.line(0.008, [cx + d * 0.68 * sc, cy - 0.02 * sc, cz], [cx + d * 0.71 * sc, cy - 0.17 * sc, cz], 0.024 * sc, 0xb2683d);
    b.ball(0.009, cx + d * 0.19 * sc, cy - 0.3 * sc, cz + 0.3 * sc, 0.052 * sc, 0.026 * sc, 0.02 * sc, 0xff9284, 1.2);
  }

  // Nụ cười & cúc áo than
  for (let i = -2; i <= 2; i++) {
    b.ball(0.003, cx + i * 0.048 * sc, cy + (-0.19 - 0.01 * i * i) * sc, cz + 0.33 * sc, 0.017 * sc, 0.017 * sc, 0.015 * sc, COAL, 0.95);
  }
  for (let i = 0; i < 3; i++) {
    b.ball(0.007, cx, cy + (0.14 + i * 0.19) * sc, cz + (0.5 - abs(i - 1) * 0.035) * sc, 0.038 * sc, 0.038 * sc, 0.028 * sc, COAL, 0.95);
  }

  // Mũi cà rốt cam tươi
  b.fill(0.022, () => {
    const a = TAU * b.rand();
    const t = b.rand();
    const r = (1 - t) * 0.056 * sc;
    b.dot(cx + 0.13 * t * sc + r * sin(a), cy + (-0.31 + t * 0.035) * sc + r * cos(a), cz + (0.34 + t * 0.22) * sc, 0xff7b1c, 1.32, 1.1);
  });

  // Mũ len đỏ + viền trắng + cục bông
  b.fill(0.082, () => {
    const a = TAU * b.rand();
    const t = b.rand();
    const r = 0.305 * sqrt(max(0, 1 - t * t)) * sc;
    b.dot(cx + cos(a) * r - 0.1 * t * sc, cy + (-0.55 - t * 0.3) * sc, cz + sin(a) * r, RED, 1.06 + 0.22 * sin(18 * a), 1.02, cos(a), -0.3, sin(a));
  });
  b.fill(0.034, () => {
    const a = TAU * b.rand();
    b.dot(cx + cos(a) * 0.33 * sc, cy + (-0.57 + b.j() * 0.08) * sc, cz + 0.33 * sc * sin(a), WHITE, 1.14, 1.08, cos(a), 0, sin(a));
  });
  b.ball(0.03, cx - 0.1 * sc, cy - 0.86 * sc, cz, 0.086 * sc, 0.084 * sc, 0.086 * sc, WHITE, 1.18, 1.1);
}

export function createSnowman(count) {
  const b = new CloudBuilder(count, 303);
  appendSnowman(b, 0, 0.05, 0, 0.98);
  b.fillRemaining(() => {
    const a = b.rand() * TAU;
    const r = 0.2 + b.rand() * 0.45;
    b.dot(cos(a) * r, 0.85 + b.j() * 0.1, sin(a) * r * 0.4, WHITE, 1.0, 0.85);
  });
  return b.shuffle();
}

// --- PHA 4 · Quả cầu tuyết kính Fresnel + Người tuyết bên trong + Tuyết phản ứng lắc (tag=4) ---
export function createSnowGlobe(count) {
  const b = new CloudBuilder(count, 404);

  // 1. Người tuyết dày sáng rõ ở giữa (50% số hạt)
  const smCount = floor(count * 0.5);
  const smB = new CloudBuilder(smCount, 405);
  appendSnowman(smB, 0, 0.03, 0, 0.64);
  smB.fillRemaining(() => smB.dot(0, 0.03, 0, WHITE, 1.0, 0.8));
  b.data.set(smB.data, 0);
  b.cursor = smCount;

  // 2. Chân đế đỏ viền vàng
  b.tag = 0;
  b.fill(0.11, () => {
    const a = b.rand() * TAU;
    const t = b.rand();
    const r = 0.52 + t * 0.18;
    const y = 0.66 + t * 0.26;
    const isTrim = t < 0.16 || abs(t - 0.5) < 0.08 || t > 0.88;
    b.dot(cos(a) * r, y, sin(a) * r * 0.6, isTrim ? GOLD_HI : RED_LO, isTrim ? 1.32 : 1.08, 1.05, cos(a), 0, sin(a));
  });

  // 3. Nền tuyết tròn trong lòng cầu
  b.fill(0.06, () => {
    const a = b.rand() * TAU;
    const r = sqrt(b.rand()) * 0.72;
    b.dot(cos(a) * r, 0.52 + b.j() * 0.07, sin(a) * r * 0.55, 0xe4f5ff, 1.15, 0.96, 0, -1, 0.4);
  });

  // 4. Tuyết lơ lửng bên trong quả cầu (tag = 4 -> tung lên mạnh khi người dùng lắc!)
  b.fill(0.1, () => {
    const u = b.j() * 2;
    const a = b.rand() * TAU;
    const q = sqrt(max(0, 1 - u * u));
    const r = 0.82 * Math.cbrt(b.rand());
    b.dot(q * cos(a) * r, -0.06 + u * r, q * sin(a) * r, WHITE, 1.32, 1.22, 0, 0, 1, 4);
  });

  // 5. Vỏ kính cầu Fresnel (tag = 2 -> giữa trong suốt để thấy người tuyết, rìa sáng xanh băng!)
  const globeR = 0.94;
  const cy = -0.06;
  b.fillRemaining(() => {
    const u = b.j() * 2;
    const a = b.rand() * TAU;
    const q = sqrt(max(0, 1 - u * u));
    const nx = q * cos(a);
    const nz = q * sin(a);
    const hex = [ICE, WHITE, 0xb8f0ff, 0x72baff][floor(b.rand() * 4)];
    b.dot(nx * globeR, cy + u * globeR, nz * globeR, hex, 1.3, 1.06, nx, u, nz, 2);
  });
  return b.shuffle();
}

// --- PHA 4 · Tuần lộc kéo xe quà Noel bằng hạt (chỉ chạy ở góc trên/dưới) ---
export function createReindeerSleigh(count) {
  const b = new CloudBuilder(count, 444);

  // 1. Hai chú tuần lộc đang phi nước đại bên phải (+x từ 0.25 -> 1.35)
  for (const [ox, oy, oz, scale] of [
    [0.62, -0.06, 0.1, 1.0],
    [1.12, -0.14, -0.08, 0.92],
  ]) {
    // Thân & ngực
    b.ball(0.11, ox, oy, oz, 0.26 * scale, 0.12 * scale, 0.11 * scale, GOLD, 1.2, 1.05);
    // Cổ & đầu
    b.line(0.03, [ox + 0.18 * scale, oy - 0.04 * scale, oz], [ox + 0.3 * scale, oy - 0.2 * scale, oz], 0.07 * scale, GOLD, 1.22);
    b.ball(0.035, ox + 0.34 * scale, oy - 0.23 * scale, oz, 0.095 * scale, 0.068 * scale, 0.065 * scale, GOLD_HI, 1.25);
    // Mũi đỏ phát sáng
    b.ball(0.014, ox + 0.44 * scale, oy - 0.22 * scale, oz + 0.02, 0.032 * scale, 0.032 * scale, 0.032 * scale, RED, 1.5, 1.25);
    // Gạc tuần lộc vươn cao
    b.line(0.02, [ox + 0.31 * scale, oy - 0.29 * scale, oz], [ox + 0.26 * scale, oy - 0.5 * scale, oz], 0.03 * scale, GOLD_HI, 1.35);
    b.line(0.014, [ox + 0.28 * scale, oy - 0.39 * scale, oz], [ox + 0.37 * scale, oy - 0.48 * scale, oz], 0.025 * scale, GOLD_HI, 1.35);
    // 4 chân đang tung vó
    b.line(0.02, [ox + 0.16 * scale, oy + 0.06 * scale, oz], [ox + 0.34 * scale, oy + 0.24 * scale, oz], 0.032 * scale, GOLD_LO, 1.15);
    b.line(0.02, [ox - 0.16 * scale, oy + 0.06 * scale, oz], [ox - 0.32 * scale, oy + 0.25 * scale, oz], 0.032 * scale, GOLD_LO, 1.15);
  }

  // 2. Dây cương ánh vàng nối xe tới tuần lộc
  b.line(0.04, [-0.28, -0.08, 0.05], [0.85, -0.18, 0.02], 0.025, GOLD_HI, 1.32, 0.95);

  // 3. Xe trượt tuyết đỏ cong có thanh trượt vàng (bên trái: -1.15 -> -0.25)
  b.fill(0.18, () => {
    const u = b.rand();
    const v = b.rand();
    const x = -1.12 + u * 0.84;
    const curve = u > 0.72 ? -pow((u - 0.72) / 0.28, 1.7) * 0.22 : u < 0.25 ? -pow((0.25 - u) / 0.25, 1.5) * 0.26 : 0;
    const y = -0.08 + v * 0.24 + curve;
    const isTrim = v < 0.16 || v > 0.86;
    b.dot(x, y, b.j() * 0.22, isTrim ? GOLD_HI : RED, isTrim ? 1.38 : 1.2, 1.08);
  });
  // Thanh trượt cong phía dưới
  b.line(0.06, [-1.18, 0.26, 0.06], [-0.18, 0.26, 0.06], 0.035, GOLD_HI, 1.38, 1.05);
  b.line(0.025, [-0.18, 0.26, 0.06], [-0.08, 0.12, 0.06], 0.03, GOLD_HI, 1.38, 1.05);

  // 4. Đống hộp quà nhỏ đầy màu sắc trên xe
  for (const [gx, gy, gr, col] of [
    [-0.92, -0.22, 0.12, RED],
    [-0.74, -0.26, 0.13, GOLD],
    [-0.56, -0.19, 0.11, 0x3bd48d],
    [-0.68, -0.12, 0.1, PINK],
  ]) {
    b.fill(0.055, () => {
      const dx = b.j() * gr * 2;
      const dy = b.j() * gr * 2;
      const rib = abs(dx) < gr * 0.24 || abs(dy) < gr * 0.24;
      b.dot(gx + dx, gy + dy, b.j() * 0.14, rib ? GOLD_HI : col, rib ? 1.38 : 1.2, 1.05);
    });
  }

  // Vệt sao bụi phía sau xe trượt
  b.fillRemaining(() => {
    const t = b.rand();
    b.dot(-1.15 - t * 0.65, 0.05 + b.j() * (0.2 + t * 0.35), b.j() * 0.15, b.rand() < 0.5 ? GOLD_HI : WHITE, 1.25 * (1 - t * 0.6), 0.9);
  });
  return b.shuffle();
}

// --- PHA 5 · Trái tim 3D có viền phát sáng & nhịp đập (tag = 3) ---
export function createHeart(count) {
  const b = new CloudBuilder(count, 505);
  b.tag = 3;
  b.fill(0.92, () => {
    const t = b.rand() * TAU;
    const u = b.rand() < 0.22 ? 1 : pow(b.rand(), 0.44);
    const hx = (16 * pow(sin(t), 3) * u) / 16;
    const hy = (-(13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) * u) / 16;
    const sg = b.rand() < 0.5 ? 1 : -1;
    const hz = sg * 0.44 * sqrt(max(0, 1 - u * u));
    const isRim = u > 0.88;
    const hex = isRim ? 0xffd7b0 : b.rand() < 0.28 ? 0xff5274 : RED;
    b.dot(hx, hy, hz, hex, isRim ? 1.42 : 1.16 + 0.16 * sg, isRim ? 1.18 : 1.02, 0, 0, sg, 3);
  });
  b.fillRemaining(() => {
    const a = b.rand() * TAU;
    const r = 0.78 + b.rand() * 0.32;
    b.dot(cos(a) * r, sin(a) * r, b.j() * 0.2, 0xffa6be, 1.2, 0.82, 0, 0, 1, 3);
  });
  return b.shuffle();
}

// --- PHA 6 · Râu ông già Noel + Ria mép + Má hồng gạch chéo (/// trái, \\\ phải) bằng hạt ---
// Thiết kế khoét rỗng hoàn toàn vùng miệng (y: -0.18..+0.12) & mắt (y < -0.45) để KHÔNG BAO GIỜ che miệng và mắt!
export function createBeardAndBlush(count) {
  const b = new CloudBuilder(count, 606);
  b.tag = 5;

  // 1. Ria mép trắng bồng bềnh uốn cong ngay trên môi trên (y ~ -0.26..-0.14)
  b.fill(0.24, () => {
    const side = b.rand() < 0.5 ? -1 : 1;
    const u = b.rand(); // 0 ở giữa dưới mũi -> 1 ở khóe mép cong lên
    const mx = side * (0.04 + u * 0.56);
    const arch = -0.24 + sin(u * PI * 0.85) * 0.08 - pow(u, 2.2) * 0.05;
    const thick = (0.095 * (1 - u * 0.55) + 0.03) * (b.rand() * 2 - 1);
    b.dot(mx + b.j() * 0.04, arch + thick, 0.18 + (1 - u) * 0.12 + b.j() * 0.06, b.rand() < 0.18 ? 0xdde8ff : WHITE, 1.24, 1.12, 0, 0, 1, 5);
  });

  // 2. Bộ râu trắng dày bồng bềnh mọc từ hai bên hàm & dưới môi dưới (y ~ +0.16..+1.12)
  b.fill(0.58, () => {
    const v = b.rand(); // 0 sát dưới cằm/môi dưới -> 1 chóp râu dài
    const maxW = 0.88 * pow(1 - v * 0.84, 0.65);
    const x = b.j() * 2 * maxW;
    const edgeLift = pow(abs(x) / max(0.2, maxW), 1.7) * 0.42;
    const y = 0.16 + v * 0.96 - edgeLift * (1 - v * 0.65);
    // Bảo vệ tuyệt đối khoảng trống quanh miệng
    if (y < 0.14 && abs(x) < 0.44) {
      b.dot(x * 1.4, 0.24 + v * 0.72, 0.12, WHITE, 1.18, 1.08, 0, 0, 1, 5);
      return;
    }
    const z = 0.16 * (1 - abs(x) * 0.65) + b.j() * 0.14;
    const fluff = 0.96 + 0.22 * sin(x * 14 + y * 9);
    b.dot(x, y, z, b.rand() < 0.2 ? 0xd9e6ff : WHITE, 1.16 * fluff, 1.15, 0, 0, 1, 5);
  });

  // 3. Má hồng bằng hạt dạng gạch chéo tách nét rõ ràng: /// ở má trái màn hình (x < 0), \\\ ở má phải màn hình (x > 0)
  b.fillRemaining(() => {
    const side = b.rand() < 0.5 ? -1 : 1; // -1 = má trái (///), +1 = má phải (\\\)
    const strokeIdx = floor(b.rand() * 3) - 1; // -1, 0, 1 -> 3 nét chéo tách biệt
    const t = b.j(); // -0.5 .. +0.5 dọc chiều dài nét gạch
    // Má trái (side = -1): nét '/' đi từ trên-phải (+x, -y) xuống dưới-trái (-x, +y) => dx = -t, dy = +t
    // Má phải (side = +1): nét '\' đi từ trên-trái (-x, -y) xuống dưới-phải (+x, +y) => dx = +t, dy = +t
    const cx = side * 0.84 + strokeIdx * 0.155;
    const cy = -0.5;
    const len = 0.25;
    const x = cx + side * t * len * 0.58 + b.j() * 0.016;
    const y = cy + t * len + b.j() * 0.016;
    b.dot(x, y, 0.24 + b.j() * 0.03, b.rand() < 0.28 ? 0xffa6b8 : 0xff526b, 1.44, 1.05, 0, 0, 1, 5);
  });

  return b.shuffle();
}

// --- PHA 7 · Hộp quà nhung đỏ nơ vàng 3D (nắp tag = 1 xoay mở quanh cạnh sau!) ---
export function createGiftBox(count) {
  const b = new CloudBuilder(count, 707);

  function walls(ratio, halfW, yTop, yBot, isLid) {
    const tag = isLid ? 1 : 0;
    b.fill(ratio, () => {
      const face = floor(b.rand() * 4);
      const a = (face * PI) / 2;
      const x = b.j() * 2 * halfW;
      const y = yTop + b.rand() * (yBot - yTop);
      let z = halfW;
      const ribbon = abs(x) < 0.14;
      const edge = min(halfW - abs(x), y - yTop, yBot - y);
      const border = edge < 0.012 || abs(abs(x) - 0.135) < 0.008;
      let hex = face === 1 ? RED_LO : RED;
      let k = 0.88 + 0.3 * (1 - (y - yTop) / (yBot - yTop));
      if (!isLid && y - yTop < 0.07) k *= 0.62;
      if (ribbon) {
        z += 0.008;
        hex = abs(x) > 0.11 ? GOLD_HI : GOLD;
        k = 1.15 + 0.2 * cos(x * 30);
      }
      if (border) {
        hex = GOLD_HI;
        k = 1.38;
      }
      const nx = sin(a);
      const nz = cos(a);
      b.dot(x * cos(a) + z * sin(a), y, z * cos(a) - x * sin(a), hex, k, 1.04, nx, 0, nz, tag);
    });
  }

  // Thân hộp (y: -0.26 xuống +0.78)
  walls(0.47, 0.68, -0.26, 0.78, false);
  b.fill(0.03, () => b.dot(b.j() * 1.36, 0.78, b.j() * 1.36, RED_LO, 0.78, 1.0, 0, 1, 0, 0));

  // Nắp hộp + Nơ vàng (tag = 1 -> xoay bật mở quanh cạnh sau y=-0.26, z=-0.74!)
  b.tag = 1;
  walls(0.14, 0.74, -0.49, -0.26, true);
  b.fill(0.12, () => {
    const x = b.j() * 1.48;
    const z = b.j() * 1.48;
    const m = min(abs(x), abs(z));
    const edge = max(abs(x), abs(z)) > 0.71;
    b.dot(x, m < 0.14 ? -0.5 : -0.49, z, edge ? GOLD_HI : m < 0.14 ? GOLD : RED, m < 0.14 ? 1.32 : 1.1, 1.02, 0, -1, 0, 1);
  });

  // Nơ cánh bướm vàng rực trên nắp
  for (const dir of [-1, 1]) {
    b.fill(0.08, () => {
      const t = b.rand() * TAU;
      const w = b.j() * 2;
      const a = (1 - cos(t)) / 2;
      const x = dir * (0.03 + 0.54 * a + 0.03 * w * sin(t));
      const y = -0.52 - 0.25 * a - 0.17 * sin(t) - 0.05 * w * cos(t);
      const z = w * 0.12 + 0.06 * sin(t) + 0.08 * dir * a;
      b.dot(x, y, z, abs(w) > 0.85 ? GOLD_HI : GOLD, 1.25, 1.08, 0, 0, 1, 1);
    });
    b.fill(0.03, () => {
      const w = b.j() * 2;
      const t = b.rand();
      b.dot(
        dir * (0.05 + t * 0.42 + 0.06 * w),
        -0.5 - 0.06 * sin(t * 4) - 0.04 * t,
        0.08 + t * 0.44 - 0.07 * w,
        abs(w) > 0.8 ? GOLD_HI : GOLD,
        1.22,
        1.0,
        0,
        0,
        1,
        1
      );
    });
  }
  b.ball(0.04, 0, -0.56, 0.06, 0.13, 0.11, 0.13, GOLD_HI, 1.38, 1.1, 1);
  b.fillRemaining(() => b.dot(b.j() * 0.08, -0.56, 0.06, GOLD_HI, 1.25, 0.95, 0, 0, 1, 1));
  return b.shuffle();
}
