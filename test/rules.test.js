import { describe, expect, it } from 'vitest';
import { OneEuroFilter } from '../src/oneEuroFilter.js';
import {
  GestureHoldTracker,
  TwoThumbGraceDetector,
  crownPosition,
  matches,
  readName,
  treeRows,
} from '../src/rules.js';

function makeHand(extended = [], thumb = false) {
  const p = Array.from({ length: 21 }, () => ({ x: 50, y: 90 }));
  p[0] = { x: 50, y: 160 };
  p[2] = { x: 20, y: 102 };
  p[4] = { x: 15, y: thumb ? 33 : 92 };
  for (let i = 0; i < 4; i++) {
    const tip = 8 + 4 * i;
    const x = 16 + i * 25;
    p[tip - 3] = { x, y: 85 };
    p[tip - 2] = { x, y: 55 };
    p[tip] = { x, y: extended.includes(i) ? 8 : 110 };
  }
  return p;
}

describe('Name validation and 9-12 tier Christmas tree formatting', () => {
  it('normalizes Vietnamese NFD/NFC and rejects invalid characters or >12 letters', () => {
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
    it(`builds exact ${expectedLen}-tier tree for ${name}`, () => {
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
});

describe('Crown tracking, gestures, and One-Euro filter', () => {
  it('mirrors face coordinates, keeps crown in bounds, and clamps head tilt', () => {
    for (const [w, h] of [
      [320, 568],
      [1440, 900],
    ]) {
      for (const x of [-0.5, 0.1, 0.9, 1.1]) {
        const hat = crownPosition({ x, y: 0.01, w: 0.55, h: 0.5, tilt: 1.5 }, w, h);
        expect(hat.x).toBeGreaterThanOrEqual(hat.width / 2);
        expect(hat.x + hat.width / 2).toBeLessThanOrEqual(w);
        expect(hat.y).toBeGreaterThanOrEqual(hat.width * 0.34);
        expect(hat.x > w / 2).toBe(x < 0.5);
        expect(hat.tilt).toBeCloseTo(0.48, 4);
      }
    }
  });

  it('recognizes all five gestures including one-hand and two-hand hearts', () => {
    const peace = makeHand([0, 1]);
    const point = makeHand([0]);
    const open = makeHand([0, 1, 2, 3]);
    const thumb = makeHand([], true);

    expect(matches(0, [peace])).toBe(true);
    expect(matches(0, [point])).toBe(false);
    expect(matches(1, [point])).toBe(true);
    expect(matches(1, [peace])).toBe(false);
    expect(matches(2, [open, open])).toBe(true);
    expect(matches(2, [open])).toBe(false);

    const pinch = makeHand([0], true);
    expect(matches(3, [pinch])).toBe(true);

    const left = makeHand([0]);
    const right = makeHand([0]);
    right[8].x += 32;
    right[4].x += 32;
    expect(matches(3, [left, right])).toBe(true);
    expect(matches(3, [makeHand()])).toBe(false);

    expect(matches(4, [thumb, thumb])).toBe(true);
    expect(matches(4, [thumb])).toBe(false);
  });

  it('tolerates brief 1-frame flicker in GestureHoldTracker', () => {
    const tracker = new GestureHoldTracker(240, 120);
    expect(tracker.update(true, 1000).triggered).toBe(false);
    expect(tracker.update(true, 1140).triggered).toBe(false);
    const blip = tracker.update(false, 1200);
    expect(blip.triggered).toBe(false);
    expect(blip.progress).toBeGreaterThan(0.5);
    expect(tracker.update(true, 1250).triggered).toBe(true);
  });

  it('supports 1.5s edge-occlusion grace in TwoThumbGraceDetector', () => {
    const grace = new TwoThumbGraceDetector(1500);
    const thumbA = makeHand([], true);
    const thumbB = makeHand([], true);
    expect(
      grace.update([thumbA, thumbB], [{ x: 100, y: 300 }, { x: 280, y: 300 }], 1000, 375)
    ).toBe(true);
    expect(grace.update([thumbA], [{ x: 106, y: 304 }], 1450, 375)).toBe(true);
    expect(grace.update([thumbA], [{ x: 106, y: 304 }], 3100, 375)).toBe(false);
  });

  it('smoothly converges in OneEuroFilter', () => {
    const f = new OneEuroFilter(1.6, 0.08);
    expect(f.filter(0, 0)).toBe(0);
    let val = 0;
    for (let i = 1; i <= 30; i++) {
      val = f.filter(100, i * 0.016);
    }
    expect(val).toBeGreaterThan(85);
    expect(val).toBeLessThanOrEqual(100);
  });
});
