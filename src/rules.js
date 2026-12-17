// Quy tắc tên cây thông, cấu hình 7 pha, 4 đồ đội đầu và nhận diện cử chỉ.
// Không phụ thuộc DOM để kiểm thử trực tiếp bằng Vitest.

export const greeting = 'Giáng sinh an lành nhé!';

export const HEADWEARS = [
  { id: 'crown', name: 'Vương miện vàng' },
  { id: 'wreath', name: 'Vòng lá gắn sao' },
  { id: 'santa', name: 'Nón ông già Noel' },
  { id: 'bow', name: 'Nơ hồng' },
];

export const PHASES = [
  {
    id: 'hat',
    name: 'Chọn đồ đội đầu',
    gesture: 'swipe',
    hint: 'Giơ 1 ngón tay vuốt ngang để đổi mũ',
    touchHint: 'Vuốt ngang màn hình để đổi mũ',
  },
  {
    id: 'hanging',
    name: 'Dây treo sao và trăng',
    gesture: 'v',
    hint: 'Giơ hai ngón chữ V',
    touchHint: 'Chạm để thả dây sao và trăng',
  },
  {
    id: 'snowmen',
    name: 'Đàn người tuyết',
    gesture: 'point',
    hint: 'Giơ một ngón trỏ giữ yên',
    touchHint: 'Chạm để gọi đàn người tuyết',
  },
  {
    id: 'globe',
    name: 'Quả cầu tuyết',
    gesture: 'palms',
    hint: 'Xòe hai bàn tay',
    shakeHint: 'Lắc quả cầu nhé!',
    touchHint: 'Chạm để gọi quả cầu tuyết',
    touchShakeHint: 'Kéo quả cầu qua lại để lắc',
  },
  {
    id: 'heart',
    name: 'Trái tim',
    gesture: 'heart',
    hint: 'Ghép tim hai tay hoặc bắn tim một tay',
    touchHint: 'Chạm bất kỳ đâu để thả tim',
  },
  {
    id: 'beard',
    name: 'Râu và má hồng',
    gesture: 'chin',
    hint: 'Đưa một tay lên cằm như vuốt râu',
    touchHint: 'Chạm để mọc râu và má hồng',
  },
  {
    id: 'gift',
    name: 'Hộp quà',
    gesture: 'thumbs',
    hint: 'Giơ hai ngón cái',
    touchHint: 'Chạm để mở hộp quà Noel',
  },
];

// --- Quy tắc tên & tầng cây (mục 4 QUYET_DINH.md) ---
export const cleanName = (v) => String(v || '').normalize('NFC').trim().replace(/\s+/gu, ' ');
export const letters = (v) => [...cleanName(v)].filter((c) => c !== ' ');

export function readName(input) {
  const value = cleanName(input);
  if (!value) return { error: 'Bạn nhập tên trước nhé.' };
  if (!/^[\p{L}\p{M} ]+$/u.test(value)) {
    return { error: 'Tên chỉ gồm chữ cái và dấu cách nhé.' };
  }
  const name = value.toLocaleUpperCase('vi');
  if (letters(name).length > 12) {
    return { error: 'Tối đa 12 chữ cái (không tính dấu cách). Thử chỉ nhập tên đệm và tên nhé.' };
  }
  return { name };
}

const RULE = {
  1: [9, 0],
  2: [4, 1],
  3: [3, 0],
  4: [2, 1],
  5: [2, 0],
  6: [2, 0],
  7: [1, 2],
  8: [1, 1],
};

export function treeRows(raw) {
  const name = cleanName(raw).toLocaleUpperCase('vi');
  const n = letters(name).length;
  if (!n) return [];
  const [times, hearts] = RULE[n] || [1, 0];
  const full = Array(times).fill(name).join(n === 1 ? '' : ' ');
  const rows = [];
  let cur = '';
  for (const ch of full) {
    cur += ch;
    if (ch !== ' ') rows.push({ text: cur, hearts: 0 });
  }
  for (let i = 1; i <= hearts; i++) rows.push({ text: full, hearts: i });
  return rows;
}

// --- Nhận diện cử chỉ từ 21 điểm MediaPipe (tọa độ chuẩn hóa 0..1) ---
const D3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], (a[2] || 0) - (b[2] || 0));
const D2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const LABEL = {
  v: 'Victory',
  point: 'Pointing_Up',
  palms: 'Open_Palm',
  thumbs: 'Thumb_Up',
};

function readHand(h, aspect = 1) {
  const lm = Array.isArray(h) ? h : h.lm;
  const p = lm.map((q) => [q.x * aspect, q.y, (q.z || 0) * aspect]);
  const size = Math.max(1e-4, D3(p[0], p[9]));
  const f = [5, 9, 13, 17].map((b) => {
    const len = D3(p[b], p[b + 1]) + D3(p[b + 1], p[b + 2]) + D3(p[b + 2], p[b + 3]);
    const straight = D3(p[b], p[b + 3]) / (len || 1);
    const reach = D3(p[0], p[b + 3]) / (D3(p[0], p[b + 1]) || 1);
    const dy = p[b][1] - p[b + 3][1];
    const lean = Math.atan2(Math.abs(p[b + 3][0] - p[b][0]), dy);
    return {
      out: straight > 0.85 && reach > 1.08,
      in: straight < 0.79 || reach < 1.03,
      up: lean < 1.12,
    };
  });
  return { p, size, f, label: h.label || '', score: h.score || 0 };
}

const singleMatch = {
  v: ({ f, p, size }) =>
    f[0].out && f[1].out && f[0].up && f[1].up && f[2].in && f[3].in && D3(p[8], p[12]) > size * 0.2,
  point: ({ f }) => f[0].out && f[0].up && f[1].in && f[2].in && f[3].in,
  palms: ({ f }) => f.every((q) => q.out && q.up),
  thumbs: ({ f, p, size }) => {
    const x = p[4][0] - p[2][0];
    const y = p[2][1] - p[4][1];
    return (
      f.filter((q) => q.in).length >= 3 &&
      !f[0].out &&
      y > size * 0.38 &&
      Math.abs(x) < y * 1.15 &&
      [5, 6, 9, 10].every((i) => p[4][1] < p[i][1] - size * 0.18)
    );
  },
};

function isHand(kind, h) {
  return (h.label === LABEL[kind] && h.score > 0.5) || Boolean(singleMatch[kind]?.(h));
}

function fingerHeart({ f, p, size }) {
  const far = (i) => D3(p[0], p[i]);
  const rest = Math.max(far(12), far(16), far(20));
  return (
    f[1].in &&
    f[2].in &&
    f[3].in &&
    D3(p[4], p[8]) < size * 0.44 &&
    far(8) > rest * 1.12 &&
    far(4) > rest * 1.08 &&
    p[8][1] < p[5][1] &&
    p[4][1] < p[5][1]
  );
}

function twoHandHeart(a, b) {
  const s = (a.size + b.size) / 2;
  const index = D2(a.p[8], b.p[8]);
  const thumb = D2(a.p[4], b.p[4]);
  const top = (a.p[8][1] + b.p[8][1]) / 2;
  const low = (a.p[4][1] + b.p[4][1]) / 2;
  const wrists = Math.abs(a.p[0][0] - b.p[0][0]);
  return index < s * 0.75 && thumb < s * 0.75 && low - top > s * 0.28 && wrists > s * 0.75;
}

/**
 * Cử chỉ Pha 6 (chờ duyệt): đưa một tay lên cằm như vuốt râu.
 * Chỉ dựa vào khoảng cách từ bàn tay tới điểm cằm trên mặt, không đòi đúng dáng ngón.
 */
function handNearChin(hand, face, aspect) {
  if (!face?.chin || !face?.top) return false;
  const chin = [face.chin.x * aspect, face.chin.y];
  const top = [face.top.x * aspect, face.top.y];
  const faceH = Math.max(0.08, D2(top, chin));
  // Kiểm tra các điểm đại diện bàn tay: đầu ngón trỏ (8), ngón giữa (12), cái (4), lòng bàn tay (9)
  const checkIdx = [8, 12, 4, 9];
  const minDist = Math.min(...checkIdx.map((i) => D2(hand.p[i], chin)));
  return minDist < faceH * 0.56;
}

/**
 * Trả về độ khớp 0..1:
 *  - 1.0: khớp đủ cử chỉ
 *  - 0.35: cử chỉ hai tay (palms / thumbs) nhưng mới thấy 1 tay -> vẫn nhận nếu giữ ~1 giây
 *  - 0: chưa khớp
 */
export function matchGesture(kind, hands, aspect = 1, face = null) {
  if (!hands?.length) return 0;
  const H = hands.map((h) => readHand(h, aspect));
  if (kind === 'heart') {
    return (H.length > 1 && twoHandHeart(H[0], H[1])) || H.some(fingerHeart) ? 1 : 0;
  }
  if (kind === 'chin') {
    return H.some((h) => handNearChin(h, face, aspect)) ? 1 : 0;
  }
  const n = H.filter((h) => isHand(kind, h)).length;
  if (kind === 'palms' || kind === 'thumbs') {
    return n > 1 ? 1 : n ? 0.35 : 0;
  }
  return n ? 1 : 0;
}

/**
 * Kiểm tra xem có 1 ngón trỏ đang giơ để vuốt đổi mũ ở Pha 1 hay không.
 * Trả về tọa độ chuẩn hóa (đã lật gương theo chiều nhìn) hoặc null.
 */
export function swipeFingerPoint(hands, aspect = 1) {
  if (!hands?.length) return null;
  for (const h of hands) {
    const r = readHand(h, aspect);
    // Cho phép ngón trỏ duỗi lên hoặc hơi nghiêng ngang khi đang vuốt
    const lm = Array.isArray(h) ? h : h.lm;
    const indexTip = lm[8];
    const wrist = lm[0];
    const indexReach = Math.hypot((indexTip.x - wrist.x) * aspect, indexTip.y - wrist.y);
    const midReach = Math.hypot((lm[12].x - wrist.x) * aspect, lm[12].y - wrist.y);
    if (r.f[0].out || (indexReach > midReach * 1.15 && r.f[2].in && r.f[3].in)) {
      return { x: 1 - indexTip.x, y: indexTip.y };
    }
  }
  return null;
}

/** Bộ tích lũy thời gian giữ cử chỉ (giống trang-web Hold, thêm tiến độ 0..1) */
export class HoldTracker {
  constructor(needSec = 0.34) {
    this.need = needSec;
    this.value = 0;
  }

  setNeed(needSec) {
    this.need = needSec;
  }

  update(strength, dt) {
    if (strength > 0) {
      this.value = Math.min(this.need, this.value + strength * dt);
    } else {
      this.value = Math.max(0, this.value - dt * 1.6);
    }
    const triggered = this.value >= this.need - 1e-6;
    return { triggered, progress: Math.min(1, this.value / Math.max(1e-4, this.need)) };
  }

  reset() {
    this.value = 0;
  }
}

/** Bộ phát hiện vuốt ngang 1 ngón tay (Pha 1) với chống kích hoạt lặp */
export class SwipeTracker {
  constructor({ threshold = 0.14, windowSec = 0.44, cooldownSec = 0.55 } = {}) {
    this.threshold = threshold;
    this.windowSec = windowSec;
    this.cooldownSec = cooldownSec;
    this.samples = [];
    this.lastFire = -Infinity;
  }

  push(x, nowSec) {
    if (x == null) {
      this.samples.length = 0;
      return 0;
    }
    this.samples.push({ x, t: nowSec });
    const cutoff = nowSec - this.windowSec;
    while (this.samples.length > 1 && this.samples[0].t < cutoff) {
      this.samples.shift();
    }
    if (nowSec - this.lastFire < this.cooldownSec || this.samples.length < 2) return 0;

    const dx = x - this.samples[0].x;
    if (Math.abs(dx) >= this.threshold) {
      this.lastFire = nowSec;
      this.samples = [{ x, t: nowSec }];
      return dx > 0 ? 1 : -1;
    }
    return 0;
  }

  reset() {
    this.samples.length = 0;
    this.lastFire = -Infinity;
  }
}

/** Bộ đo độ lắc quả cầu tuyết (Pha 4) — dùng chung cho tay camera và kéo chuột/chạm */
export class ShakeTracker {
  constructor({ target = 1.0 } = {}) {
    this.target = target;
    this.reset();
  }

  update(xNorm, yNorm, dt) {
    if (xNorm == null || dt <= 0) {
      this.intensity = Math.max(0, this.intensity - dt * 1.4);
      return { intensity: this.intensity, progress: Math.min(1, this.charge / this.target), completed: this.completed };
    }
    if (this.prevX == null) {
      this.prevX = xNorm;
      this.prevY = yNorm;
      return { intensity: this.intensity, progress: Math.min(1, this.charge / this.target), completed: this.completed };
    }

    const vx = (xNorm - this.prevX) / Math.max(dt, 0.012);
    const vy = (yNorm - this.prevY) / Math.max(dt, 0.012);
    this.prevX = xNorm;
    this.prevY = yNorm;

    const speed = Math.hypot(vx, vy * 0.65);
    const dir = Math.abs(vx) > 0.25 ? Math.sign(vx) : 0;
    const reversed = dir !== 0 && this.lastDir !== 0 && dir !== this.lastDir;
    if (dir !== 0) this.lastDir = dir;

    if (speed > 0.42) {
      const boost = Math.min(1.8, (speed - 0.35) * 0.62) + (reversed ? 0.42 : 0);
      this.intensity = Math.min(2.2, Math.max(this.intensity * Math.exp(-dt * 1.4), boost));
      this.charge += dt * (0.65 + boost * 0.9) + (reversed ? 0.26 : 0);
      if (this.charge >= this.target) this.completed = true;
    } else {
      this.intensity = Math.max(0, this.intensity - dt * 1.35);
    }

    return {
      intensity: this.intensity,
      progress: Math.min(1, this.charge / this.target),
      completed: this.completed,
    };
  }

  reset() {
    this.prevX = null;
    this.prevY = null;
    this.lastDir = 0;
    this.intensity = 0;
    this.charge = 0;
    this.completed = false;
  }
}
