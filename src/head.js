// Hệ tọa độ 3D bám theo đầu & khuôn mặt (nghiêng, cúi, quay) lấy từ trang-web/js/head.js
// Mở rộng thêm điểm mũi, miệng, cằm, hai má cho Pha 6 (râu ông già Noel và má hồng).

export function coverMap(vw, vh, w, h) {
  const s = Math.max(w / vw, h / vh);
  return (x, y, z = 0) => [
    w / 2 + (0.5 - x) * vw * s,
    h / 2 + (y - 0.5) * vh * s,
    -z * vw * s,
  ];
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mix3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const mix2 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

export function basis(x, y) {
  const ex = unit(x);
  const d = dot(y, ex);
  const ey = unit([y[0] - ex[0] * d, y[1] - ex[1] * d, y[2] - ex[2] * d]);
  return {
    ex,
    ey,
    ez: [
      ex[1] * ey[2] - ex[2] * ey[1],
      ex[2] * ey[0] - ex[0] * ey[2],
      ex[0] * ey[1] - ex[1] * ey[0],
    ],
  };
}

/**
 * Từ các điểm khuôn mặt FaceLandmarker, tính vị trí & hướng 3D cho:
 *  - Đồ đội đầu (vương miện, vòng lá, nón Noel, nơ hồng)
 *  - Khuôn mặt Pha 6 (râu cằm, ria mép, má hồng hai bên — không che mắt và miệng)
 */
export function crownPose(face, map) {
  const P = (k) => (face[k] ? map(face[k].x, face[k].y, face[k].z || 0) : null);
  const top = P('top');
  const chin = P('chin');
  const a = P('a');
  const b = P('b');
  const across = sub(a, b);
  const down = sub(chin, top);
  const { ex, ey, ez } = basis(across, down);
  const width = Math.hypot(...across);
  const tall = Math.hypot(...down);
  const scale = width * 0.59;
  const back = scale * 0.56;
  const lift = scale * 0.38 + tall * 0.14;
  const at = (i) => top[i] - ez[i] * back - ey[i] * lift;

  const nose = P('nose') || [
    (top[0] + chin[0]) * 0.5,
    top[1] + (chin[1] - top[1]) * 0.58,
    0,
  ];
  const mouthBot = P('mouthBot') || [
    (top[0] + chin[0]) * 0.5,
    top[1] + (chin[1] - top[1]) * 0.77,
    0,
  ];
  const mouthTop = P('mouthTop') || [
    (top[0] + chin[0]) * 0.5,
    top[1] + (chin[1] - top[1]) * 0.71,
    0,
  ];
  // Sau khi soi gương: điểm a (x nhỏ hơn trong ảnh gốc) nằm bên PHẢI màn hình, b nằm bên TRÁI màn hình
  const cheekL = P('cheekR') || [
    nose[0] - width * 0.3,
    nose[1] + tall * 0.03,
    0,
  ];
  const cheekR = P('cheekL') || [
    nose[0] + width * 0.3,
    nose[1] + tall * 0.03,
    0,
  ];

  // Đảm bảo cheekL luôn ở bên trái màn hình, cheekR ở bên phải màn hình
  const leftCheek = cheekL[0] <= cheekR[0] ? [cheekL[0], cheekL[1]] : [cheekR[0], cheekR[1]];
  const rightCheek = cheekL[0] <= cheekR[0] ? [cheekR[0], cheekR[1]] : [cheekL[0], cheekL[1]];

  return {
    x: at(0),
    y: at(1),
    scale,
    ex,
    ey,
    ez,
    chin: chin[1],
    chinPt: [chin[0], chin[1]],
    nosePt: [nose[0], nose[1]],
    mouthTopPt: [mouthTop[0], mouthTop[1]],
    mouthBotPt: [mouthBot[0], mouthBot[1]],
    cheekL: leftCheek,
    cheekR: rightCheek,
    faceW: width,
    faceH: tall,
  };
}

/** Bộ lọc rung thích ứng theo tốc độ di chuyển */
export class PoseFilter {
  constructor() {
    this.p = null;
  }

  reset() {
    this.p = null;
  }

  push(q, dt) {
    if (!this.p) return (this.p = q);
    const p = this.p;
    const move = Math.hypot(q.x - p.x, q.y - p.y) / Math.max(1, q.scale) / Math.max(dt, 1e-3);
    const k = (c) => 1 - Math.exp(-dt * c);
    const kp = k(8 + move * 14);
    const kr = k(9);
    const ks = k(7);
    const next = {
      x: p.x + (q.x - p.x) * kp,
      y: p.y + (q.y - p.y) * kp,
      scale: p.scale + (q.scale - p.scale) * ks,
      ...basis(mix3(p.ex, q.ex, kr), mix3(p.ey, q.ey, kr)),
      chin: p.chin + (q.chin - p.chin) * kp,
      faceW: p.faceW + (q.faceW - p.faceW) * ks,
      faceH: p.faceH + (q.faceH - p.faceH) * ks,
      chinPt: mix2(p.chinPt, q.chinPt, kp),
      nosePt: mix2(p.nosePt, q.nosePt, kp),
      mouthTopPt: mix2(p.mouthTopPt, q.mouthTopPt, kp),
      mouthBotPt: mix2(p.mouthBotPt, q.mouthBotPt, kp),
      cheekL: mix2(p.cheekL, q.cheekL, kp),
      cheekR: mix2(p.cheekR, q.cheekR, kp),
    };
    return (this.p = next);
  }
}
