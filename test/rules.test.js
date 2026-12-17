import { describe, expect, it } from 'vitest';
import {
  HEADWEARS,
  HoldTracker,
  PHASES,
  ShakeTracker,
  SwipeTracker,
  matchGesture,
  readName,
  swipeFingerPoint,
  treeRows,
} from '../src/rules.js';
import { PoseFilter, basis, coverMap, crownPose } from '../src/head.js';
import { PLAYLIST } from '../src/playlist.js';

// Tạo bàn tay chuẩn hóa 21 điểm (tọa độ 0..1 giống MediaPipe GestureRecognizer)
function makeNormHand(extended = [], thumbUp = false, offset = { x: 0.5, y: 0.55 }, label = '', score = 0) {
  const lm = Array.from({ length: 21 }, () => ({ x: offset.x, y: offset.y, z: 0 }));
  lm[0] = { x: offset.x, y: offset.y + 0.14, z: 0 }; // cổ tay
  lm[2] = { x: offset.x - 0.05, y: offset.y + 0.04, z: 0 };
  lm[4] = { x: offset.x - 0.06, y: thumbUp ? offset.y - 0.14 : offset.y + 0.03, z: 0 };
  for (let i = 0; i < 4; i++) {
    const base = 5 + i * 4;
    const fx = offset.x - 0.06 + i * 0.045;
    const up = extended.includes(i);
    lm[base] = { x: fx, y: offset.y, z: 0 };
    lm[base + 1] = { x: fx, y: up ? offset.y - 0.05 : offset.y + 0.02, z: 0 };
    lm[base + 2] = { x: fx, y: up ? offset.y - 0.1 : offset.y + 0.04, z: 0 };
    lm[base + 3] = { x: fx + (i === 1 && extended.includes(0) ? 0.03 : 0), y: up ? offset.y - 0.15 : offset.y + 0.06, z: 0 };
  }
  return { lm, label, score };
}

describe('Tên cây thông & cấu trúc 7 pha + 4 đồ đội đầu', () => {
  it('chuẩn hóa NFD/NFC tiếng Việt và từ chối tên lỗi hoặc > 12 chữ cái', () => {
    expect(readName('   minh   hiếu '.normalize('NFD'))).toEqual({ name: 'MINH HIẾU' });
    expect(readName('Đỗ Hà').name).toBe('ĐỖ HÀ');
    for (const bad of [' ', 'LONG1', 'Ngọc <An>', '123', 'aaaaaaaaa aaaa']) {
      expect(readName(bad).error).toBeTruthy();
    }
    expect(readName('ABCDEF GHIJKL').name).toBe('ABCDEF GHIJKL');
  });

  const cases = [
    ['Y', 9, 'YYYYYYYYY', 0],
    ['AN', 9, 'AN AN AN AN', 1],
    ['LAN', 9, 'LAN LAN LAN', 0],
    ['HIẾU', 9, 'HIẾU HIẾU', 1],
    ['TRANG', 10, 'TRANG TRANG', 0],
    ['PHƯƠNG', 12, 'PHƯƠNG PHƯƠNG', 0],
    ['BẢO TRÂN', 9, 'BẢO TRÂN', 2],
    ['MINH HIẾU', 9, 'MINH HIẾU', 1],
    ['THANH PHƯƠNG', 11, 'THANH PHƯƠNG', 0],
    ['ABCDEF GHIJKL', 12, 'ABCDEF GHIJKL', 0],
  ];

  for (const [name, expectedLen, full, extraHearts] of cases) {
    it(`xếp đúng ${expectedLen} tầng cho "${name}"`, () => {
      const rows = treeRows(name);
      expect(rows).toHaveLength(expectedLen);
      expect(rows.at(-1)).toEqual({ text: full, hearts: extraHearts });
      rows.forEach(({ text, hearts }, i) => {
        expect(text.trim()).toBe(text);
        expect(full.startsWith(text)).toBe(true);
        expect([...text.replaceAll(' ', '')].length + hearts).toBe(i + 1);
      });
    });
  }

  it('có đủ 4 đồ đội đầu, 7 pha và danh sách nhạc nền không chứa file bản quyền', () => {
    expect(HEADWEARS.map((h) => h.id)).toEqual(['crown', 'wreath', 'santa', 'bow']);
    expect(PHASES).toHaveLength(7);
    expect(PLAYLIST.length).toBeGreaterThanOrEqual(2);
    expect(PLAYLIST[0].synth).toBe('jingle');
  });
});

describe('Nhận diện cử chỉ 7 pha (kể cả giữ 1 tay dự phòng, vuốt, lắc và chạm cằm)', () => {
  it('nhận chữ V, ngón trỏ, xòe 2 tay (1 tay = 0.35), ghép tim, bắn tim, 2 ngón cái (1 tay = 0.35)', () => {
    const v = makeNormHand([0, 1], false, { x: 0.5, y: 0.55 }, 'Victory', 0.85);
    const pt = makeNormHand([0], false, { x: 0.5, y: 0.55 }, 'Pointing_Up', 0.85);
    const palmL = makeNormHand([0, 1, 2, 3], false, { x: 0.3, y: 0.55 }, 'Open_Palm', 0.85);
    const palmR = makeNormHand([0, 1, 2, 3], false, { x: 0.7, y: 0.55 }, 'Open_Palm', 0.85);
    const thumbL = makeNormHand([], true, { x: 0.3, y: 0.55 }, 'Thumb_Up', 0.85);
    const thumbR = makeNormHand([], true, { x: 0.7, y: 0.55 }, 'Thumb_Up', 0.85);

    expect(matchGesture('v', [v], 1.33)).toBe(1);
    expect(matchGesture('v', [pt], 1.33)).toBe(0);
    expect(matchGesture('point', [pt], 1.33)).toBe(1);
    expect(matchGesture('palms', [palmL, palmR], 1.33)).toBe(1);
    expect(matchGesture('palms', [palmL], 1.33)).toBeCloseTo(0.35, 2);
    expect(matchGesture('thumbs', [thumbL, thumbR], 1.33)).toBe(1);
    expect(matchGesture('thumbs', [thumbL], 1.33)).toBeCloseTo(0.35, 2);

    // Bắn tim 1 tay
    const fHeart = makeNormHand([], false, { x: 0.5, y: 0.55 });
    fHeart.lm[8] = { x: 0.45, y: 0.41, z: 0 };
    fHeart.lm[4] = { x: 0.46, y: 0.42, z: 0 };
    expect(matchGesture('heart', [fHeart], 1)).toBe(1);
  });

  it('nhận cử chỉ Pha 6 (đưa 1 tay lên cằm không cần đúng dáng ngón)', () => {
    const face = { top: { x: 0.5, y: 0.2 }, chin: { x: 0.5, y: 0.55 } };
    const nearHand = makeNormHand([], false, { x: 0.52, y: 0.56 });
    const farHand = makeNormHand([], false, { x: 0.1, y: 0.9 });
    expect(matchGesture('chin', [nearHand], 1, face)).toBe(1);
    expect(matchGesture('chin', [farHand], 1, face)).toBe(0);
  });

  it('HoldTracker nhận nhanh 2 tay (~0.34s) và nhận 1 tay sau ~1s', () => {
    const hold = new HoldTracker(0.34);
    expect(hold.update(1, 0.2).triggered).toBe(false);
    expect(hold.update(1, 0.2).triggered).toBe(true);
    hold.reset();
    let fired = false;
    for (let i = 0; i < 9; i++) fired = hold.update(0.35, 0.1).triggered;
    expect(fired).toBe(false);
    expect(hold.update(0.35, 0.1).triggered).toBe(true);
  });

  it('SwipeTracker và swipeFingerPoint phát hiện vuốt ngang đổi mũ ở Pha 1', () => {
    const ptHand = makeNormHand([0], false, { x: 0.3, y: 0.5 });
    const tip = swipeFingerPoint([ptHand], 1);
    expect(tip).toBeTruthy();

    const swipe = new SwipeTracker();
    expect(swipe.push(0.3, 1.0)).toBe(0);
    expect(swipe.push(0.49, 1.18)).toBe(1); // vuốt sang phải
    expect(swipe.push(0.25, 1.3)).toBe(0); // đang trong thời gian chờ chống lặp
    expect(swipe.push(0.25, 1.9)).toBe(0); // reset mẫu mới
    expect(swipe.push(0.05, 2.05)).toBe(-1); // vuốt sang trái
  });

  it('ShakeTracker đo cường độ lắc quả cầu và hoàn thành sau vài nhịp lắc', () => {
    const shake = new ShakeTracker({ target: 1.0 });
    let state = shake.update(0.5, 0.5, 0.05);
    expect(state.completed).toBe(false);
    for (let i = 0; i < 12; i++) {
      state = shake.update(i % 2 === 0 ? 0.3 : 0.7, 0.5, 0.07);
    }
    expect(state.intensity).toBeGreaterThan(0.4);
    expect(state.completed).toBe(true);
  });
});

describe('Bám đầu 3D (head.js: coverMap, basis, crownPose, PoseFilter)', () => {
  it('tính hệ trục trực chuẩn 3D và lọc mượt vị trí đầu + má + cằm', () => {
    const map = coverMap(640, 480, 390, 844);
    const face = {
      top: { x: 0.5, y: 0.25, z: 0 },
      chin: { x: 0.5, y: 0.65, z: 0 },
      a: { x: 0.35, y: 0.45, z: 0 },
      b: { x: 0.65, y: 0.45, z: 0 },
      nose: { x: 0.5, y: 0.47, z: -0.05 },
      mouthTop: { x: 0.5, y: 0.54, z: -0.02 },
      mouthBot: { x: 0.5, y: 0.58, z: -0.02 },
      cheekL: { x: 0.4, y: 0.48, z: 0 },
      cheekR: { x: 0.6, y: 0.48, z: 0 },
    };
    const pose = crownPose(face, map);
    expect(pose.scale).toBeGreaterThan(20);
    expect(pose.cheekL[0]).toBeLessThan(pose.cheekR[0]);
    const ortho = basis(pose.ex, pose.ey);
    expect(Math.hypot(...ortho.ez)).toBeCloseTo(1, 5);

    const filter = new PoseFilter();
    const p1 = filter.push(pose, 0.016);
    expect(p1.x).toBeCloseTo(pose.x, 4);
    const shifted = { ...pose, x: pose.x + 50 };
    const p2 = filter.push(shifted, 0.016);
    expect(p2.x).toBeGreaterThan(pose.x);
    expect(p2.x).toBeLessThan(shifted.x);
  });
});
