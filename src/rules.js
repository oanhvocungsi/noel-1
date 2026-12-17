export function readName(input) {
  const value = input.normalize('NFC').trim().replace(/\s+/gu, ' ');
  if (!value) return { error: 'Bạn nhập tên trước nhé.' };
  if (!/^[\p{L} ]+$/u.test(value))
    return { error: 'Tên chỉ gồm chữ cái và khoảng trắng nhé.' };
  const name = value.toLocaleUpperCase('vi');
  if ([...name.replaceAll(' ', '')].length > 12)
    return { error: 'Nhập tối đa 12 chữ cái, không tính dấu cách.' };
  return { name };
}

export function treeRows(name) {
  const count = [...name.replaceAll(' ', '')].length;
  const times = [0, 9, 4, 3, 2, 2, 2][count] || 1;
  const full = Array(times)
    .fill(name)
    .join(count === 1 ? '' : ' ');
  const rows = [];
  let text = '';
  for (const letter of full) {
    text += letter;
    if (letter !== ' ') rows.push({ text, hearts: 0 });
  }
  for (let hearts = 1; rows.length < 9; hearts++) rows.push({ text, hearts });
  return rows;
}

export const scenes = [
  { name: 'Vương miện', hint: 'Giơ hai ngón hình chữ V' },
  { name: 'Ngôi sao', hint: 'Giơ một ngón trỏ' },
  { name: 'Người tuyết', hint: 'Xòe cả hai bàn tay' },
  { name: 'Quả cầu tuyết', hint: 'Ghép tim hoặc bắn tim' },
  { name: 'Trái tim', hint: 'Giơ hai ngón cái' },
  { name: 'Hộp quà' },
];
export const greeting = 'Giáng sinh an lành!';

export function crownPosition(face, w, h) {
  const width = Math.min(h * 0.25, w * 0.45, face.w * w * 0.91);
  const x = (1 - face.x) * w;
  const rawTilt = Number.isFinite(face.tilt) ? face.tilt : 0;
  const tilt = Math.max(-0.48, Math.min(0.48, rawTilt));
  return {
    x: Math.min(w - width * 0.5, Math.max(width * 0.5, x)),
    y: Math.max(width * 0.35, (face.y - face.h * 0.2) * h),
    width,
    tilt,
  };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function fingers(p) {
  const span = Math.max(distance(p[5], p[17]), distance(p[0], p[9]) * 0.8);
  const up = [8, 12, 16, 20].map(
    (i) =>
      distance(p[i], p[0]) > distance(p[i - 2], p[0]) + span * 0.24 &&
      distance(p[i], p[i - 3]) > 1.38 * distance(p[i - 2], p[i - 3])
  );
  const thumb = p[4].y < p[2].y - span * 0.38 && p[4].y < p[5].y - span * 0.24;
  return { p, span, up, thumb };
}

export function isSingleThumb(hand) {
  const { up, thumb } = fingers(hand);
  return thumb && up.filter(Boolean).length <= 1;
}

// Only the current prompt may advance the story. Landmarks are normalized
// against the same frame axis before being compared.
export function matches(scene, hands) {
  const list = hands.map(fingers);
  const [a, b] = list;
  if (!a) return false;
  switch (scene) {
    case 0:
      return list.some(
        ({ p, up: [i, m, r, l], span }) =>
          i && m && !r && !l && distance(p[8], p[12]) > 0.29 * span
      );
    case 1:
      return list.some(({ up: [i, m, r, l] }) => i && !m && !r && !l);
    case 2:
      return !!b && list.every(({ up }) => up.filter(Boolean).length >= 3);
    case 3: {
      if (b) {
        const size = (a.span + b.span) / 2;
        const near = (i) => distance(a.p[i], b.p[i]) < 0.85 * size;
        if (
          near(4) &&
          near(8) &&
          a.p[8].y + b.p[8].y < a.p[4].y + b.p[4].y - 0.6 * size
        )
          return true;
      }
      return list.some(
        ({ p, up: [, m, r, l], span }) =>
          !m &&
          !r &&
          !l &&
          distance(p[4], p[8]) < span * 0.52 &&
          p[8].y < p[5].y - span * 0.22 &&
          p[4].y < p[9].y &&
          distance(p[8], p[0]) > distance(p[12], p[0]) + 0.15 * span
      );
    }
    case 4:
      return !!b && list.every(({ up, thumb }) => thumb && up.filter(Boolean).length <= 1);
    default:
      return false;
  }
}

/**
 * Flicker-proof continuous hold tracker (240ms hold with 120ms single-frame drop grace)
 * so webcam blur never wipes progress.
 */
export class GestureHoldTracker {
  constructor(holdMs = 240, graceMs = 120) {
    this.holdMs = holdMs;
    this.graceMs = graceMs;
    this.startMs = null;
    this.lastHitMs = null;
  }

  update(matched, nowMs) {
    if (matched) {
      if (this.startMs === null) this.startMs = nowMs;
      this.lastHitMs = nowMs;
      const elapsed = nowMs - this.startMs;
      return {
        triggered: elapsed >= this.holdMs,
        progress: Math.min(1, elapsed / this.holdMs),
      };
    }

    if (
      this.lastHitMs !== null &&
      nowMs - this.lastHitMs <= this.graceMs &&
      this.startMs !== null
    ) {
      const elapsed = nowMs - this.startMs;
      return {
        triggered: false,
        progress: Math.min(0.95, elapsed / this.holdMs),
      };
    }

    this.reset();
    return { triggered: false, progress: 0 };
  }

  reset() {
    this.startMs = null;
    this.lastHitMs = null;
  }
}

/**
 * Edge-occlusion tolerance for Step 4 (2 thumbs up -> Gift Box), adapted from code Noel.zip.
 * If 2 hands were recently visible within 1500ms and 1 thumb slips slightly past frame edge,
 * a single thumb near one of the prior hand positions still confirms.
 */
export class TwoThumbGraceDetector {
  constructor(windowMs = 1500) {
    this.windowMs = windowMs;
    this.pairPalms = null;
    this.pairUntil = -1;
    this.thumbSides = [-Infinity, -Infinity];
  }

  update(hands, palms, nowMs, stageWidth) {
    if (hands.length >= 2 && palms.length >= 2) {
      this.pairPalms = [
        { x: palms[0].x, y: palms[0].y },
        { x: palms[1].x, y: palms[1].y },
      ];
      this.pairUntil = nowMs + this.windowMs;
    }

    hands.forEach((h, i) => {
      if (isSingleThumb(h) && palms[i]) {
        const side = palms[i].x < stageWidth * 0.5 ? 0 : 1;
        this.thumbSides[side] = nowMs;
      }
    });

    if (matches(4, hands)) return true;

    if (hands.length === 1 && isSingleThumb(hands[0]) && palms[0]) {
      if (Math.min(this.thumbSides[0], this.thumbSides[1]) > nowMs - 360) {
        return true;
      }
      if (this.pairPalms && nowMs < this.pairUntil) {
        const d0 = Math.hypot(
          this.pairPalms[0].x - palms[0].x,
          this.pairPalms[0].y - palms[0].y
        );
        const d1 = Math.hypot(
          this.pairPalms[1].x - palms[0].x,
          this.pairPalms[1].y - palms[0].y
        );
        if (Math.min(d0, d1) < Math.max(100, stageWidth * 0.28)) {
          return true;
        }
      }
    }

    return false;
  }

  reset() {
    this.pairPalms = null;
    this.pairUntil = -1;
    this.thumbSides = [-Infinity, -Infinity];
  }
}
