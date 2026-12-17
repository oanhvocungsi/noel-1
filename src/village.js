// Cảnh làng tuyết tông Hồng tuyết vẽ bằng code (khớp bảng màu SKY của cảnh kết, không dùng ảnh ngoài).
// Vẽ sẵn vào canvas đệm mỗi khi đổi cỡ màn hình nên gần như 0 ms/khung hình.

export const HONG_TUYET = {
  stops: ['#2a1a40', '#56305f', '#9a4f78', '#e08a92', '#ffd0b4'],
  cloud: ['#64376b', '#c8718a'],
  ridgeFar: '#3a2252',
  ridgeNear: '#2f1b45',
  snow: ['#f1cedd', '#9e729f', '#6b477c'],
  glow: [255, 196, 130],
};

function seeded(seed = 2026) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawPine(ctx, x, y, h, fill, lit = false, R) {
  const w = h * 0.42;
  ctx.fillStyle = fill;
  for (let tier = 0; tier < 3; tier++) {
    const ty = y - h * (0.28 + tier * 0.24);
    const tw = w * (1 - tier * 0.24);
    const th = h * (0.46 - tier * 0.06);
    ctx.beginPath();
    ctx.moveTo(x, ty - th);
    ctx.lineTo(x + tw, ty);
    ctx.lineTo(x - tw, ty);
    ctx.closePath();
    ctx.fill();
  }
  // Chút tuyết hồng đậu mép tán
  ctx.fillStyle = 'rgba(255, 224, 232, 0.28)';
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x + w * 0.34, y - h * 0.66);
  ctx.lineTo(x - w * 0.24, y - h * 0.69);
  ctx.closePath();
  ctx.fill();

  if (lit && R) {
    for (let i = 0; i < 6; i++) {
      const f = 0.2 + R() * 0.68;
      const lx = x + (R() - 0.5) * w * 1.15 * (1 - f * 0.72);
      const ly = y - h * (0.14 + f * 0.75);
      ctx.fillStyle = i % 2 ? '#ffe599' : '#ffb870';
      ctx.beginPath();
      ctx.arc(lx, ly, Math.max(1.2, h * 0.022), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawCottage(ctx, x, y, w, h, scale) {
  ctx.save();
  ctx.translate(x, y);

  // Vầng ánh sáng vàng hắt xuống tuyết trước cửa
  const puddle = ctx.createRadialGradient(0, h * 0.08, 2, 0, h * 0.08, w * 0.95);
  puddle.addColorStop(0, 'rgba(255, 204, 126, 0.45)');
  puddle.addColorStop(1, 'rgba(255, 204, 126, 0)');
  ctx.fillStyle = puddle;
  ctx.beginPath();
  ctx.ellipse(0, h * 0.08, w * 0.95, h * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Thân nhà gỗ tối ấm
  ctx.fillStyle = '#361f47';
  ctx.fillRect(-w * 0.46, -h * 0.72, w * 0.92, h * 0.74);

  // Ống khói + khói mờ nhẹ
  const cx = w * 0.24;
  ctx.fillStyle = '#2d183e';
  ctx.fillRect(cx - w * 0.07, -h * 1.18, w * 0.14, h * 0.35);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = `rgba(255, 224, 228, ${0.18 - i * 0.036})`;
    ctx.beginPath();
    ctx.arc(cx + i * w * 0.09, -h * (1.25 + i * 0.15), (4 + i * 3.5) * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mái nhọn phủ tuyết hồng kem
  ctx.fillStyle = '#261436';
  ctx.beginPath();
  ctx.moveTo(-w * 0.6, -h * 0.66);
  ctx.lineTo(0, -h * 1.24);
  ctx.lineTo(w * 0.6, -h * 0.66);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8dce6';
  ctx.beginPath();
  ctx.moveTo(-w * 0.62, -h * 0.68);
  ctx.quadraticCurveTo(-w * 0.32, -h * 0.96, 0, -h * 1.28);
  ctx.quadraticCurveTo(w * 0.32, -h * 0.96, w * 0.62, -h * 0.68);
  ctx.lineTo(w * 0.52, -h * 0.62);
  ctx.quadraticCurveTo(0, -h * 1.07, -w * 0.52, -h * 0.62);
  ctx.closePath();
  ctx.fill();

  // Cửa sổ sáng đèn ấm áp
  const winW = w * 0.21;
  const winH = h * 0.25;
  for (const sx of [-w * 0.21, w * 0.21]) {
    const glow = ctx.createRadialGradient(sx, -h * 0.4, 1, sx, -h * 0.4, winW * 1.8);
    glow.addColorStop(0, 'rgba(255, 220, 140, 0.55)');
    glow.addColorStop(1, 'rgba(255, 190, 110, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - winW * 1.8, -h * 0.4 - winH * 1.8, winW * 3.6, winH * 3.6);

    ctx.fillStyle = '#ffe094';
    ctx.fillRect(sx - winW / 2, -h * 0.52, winW, winH);
    ctx.strokeStyle = '#4e2844';
    ctx.lineWidth = Math.max(1, scale * 1.2);
    ctx.beginPath();
    ctx.moveTo(sx, -h * 0.52);
    ctx.lineTo(sx, -h * 0.52 + winH);
    ctx.moveTo(sx - winW / 2, -h * 0.52 + winH / 2);
    ctx.lineTo(sx + winW / 2, -h * 0.52 + winH / 2);
    ctx.stroke();
  }

  // Cửa gỗ nhỏ ở giữa
  ctx.fillStyle = '#5c2d49';
  ctx.fillRect(-w * 0.08, -h * 0.3, w * 0.16, h * 0.3);
  ctx.restore();
}

export function renderHongTuyetVillage(w, h, dpr = 1) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * dpr));
  c.height = Math.max(1, Math.round(h * dpr));
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);

  const R = seeded(1224);
  const horizon = h * 0.69;
  const scale = Math.min(w, h) / 420;

  // 1. Trời Hồng tuyết đồng bộ 100% cảnh kết
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizon + h * 0.05);
  HONG_TUYET.stops.forEach((col, i) => skyGrad.addColorStop([0, 0.32, 0.6, 0.84, 1][i], col));
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Vầng hoàng hôn ấm ở chân trời
  const sunGlow = ctx.createRadialGradient(w * 0.5, horizon * 0.96, 10, w * 0.5, horizon * 0.96, Math.max(w, h) * 0.58);
  sunGlow.addColorStop(0, 'rgba(255, 214, 174, 0.42)');
  sunGlow.addColorStop(0.55, 'rgba(224, 138, 146, 0.14)');
  sunGlow.addColorStop(1, 'rgba(42, 26, 64, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h);

  // 2. Sao nhỏ lấp lánh trên nền trời tím sẫm
  for (let i = 0; i < 65; i++) {
    const sx = R() * w;
    const sy = R() * horizon * 0.62;
    const sr = 0.6 + R() * 1.4;
    ctx.fillStyle = `rgba(255, 242, 226, ${0.25 + R() * 0.65})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Mây vệt ngang mềm
  for (let i = 0; i < 24; i++) {
    const cy = horizon * (0.1 + R() * 0.72);
    const rw = w * (0.24 + R() * 0.46);
    const rh = h * (0.008 + R() * 0.018);
    ctx.save();
    ctx.translate(R() * w, cy);
    ctx.scale(rw, rh);
    const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    const col = HONG_TUYET.cloud[cy > horizon * 0.48 ? 1 : 0];
    cg.addColorStop(0, `${col}84`);
    cg.addColorStop(1, `${col}00`);
    ctx.fillStyle = cg;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  // 4. Hai lớp rặng núi thông xa
  for (const [amp, base, alpha, color] of [
    [0.085, -0.025, 0.55, HONG_TUYET.ridgeFar],
    [0.048, 0.008, 0.92, HONG_TUYET.ridgeNear],
  ]) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, horizon + 12);
    for (let px = 0; px <= w + 4; px += 4) {
      const edge = Math.abs(px / w - 0.5) * 2;
      const ridge =
        horizon +
        base * h -
        h * amp * (0.25 + 0.75 * Math.sin(px * 0.014 + amp * 40) ** 2 + 0.35 * R()) * (0.3 + edge * 0.95);
      ctx.lineTo(px, ridge);
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 5. Đồi tuyết hồng ở trung cảnh
  const hillBack = ctx.createLinearGradient(0, horizon - 10, 0, h);
  hillBack.addColorStop(0, '#eec5d7');
  hillBack.addColorStop(0.45, '#b282a8');
  hillBack.addColorStop(1, '#58386d');
  ctx.fillStyle = hillBack;
  ctx.beginPath();
  ctx.moveTo(0, horizon + h * 0.02);
  ctx.quadraticCurveTo(w * 0.25, horizon - h * 0.045, w * 0.52, horizon + h * 0.012);
  ctx.quadraticCurveTo(w * 0.78, horizon + h * 0.06, w, horizon - h * 0.015);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // 6. Rừng thông nhỏ & những ngôi nhà gỗ ấm áp dọc thung lũng tuyết
  const villageY = horizon + h * 0.065;
  const cottages = [
    { u: 0.14, dy: 0.012, s: 1.05 },
    { u: 0.31, dy: 0.032, s: 0.85 },
    { u: 0.7, dy: 0.028, s: 0.92 },
    { u: 0.87, dy: 0.01, s: 1.08 },
  ];

  // Thông nền sau nhà
  for (let i = 0; i < 16; i++) {
    const px = ((i + 0.3 + R() * 0.5) / 16) * w;
    if (Math.abs(px / w - 0.5) < 0.13) continue; // chừa khoảng thoáng giữa cho nút CTA
    const py = villageY - h * 0.02 + R() * h * 0.045;
    const ph = (32 + R() * 34) * Math.max(0.7, scale);
    drawPine(ctx, px, py, ph, '#311d49', i % 3 === 0, R);
  }

  for (const house of cottages) {
    const cw = Math.min(82, Math.max(46, w * 0.115)) * house.s;
    const ch = cw * 0.78;
    drawCottage(ctx, w * house.u, villageY + h * house.dy, cw, ch, Math.max(0.7, scale) * house.s);
  }

  // 7. Đồi tuyết tiền cảnh mượt mà ôm đáy màn hình
  const hillFront = ctx.createLinearGradient(0, horizon + h * 0.09, 0, h);
  hillFront.addColorStop(0, '#f4d2e0');
  hillFront.addColorStop(0.45, '#b685aa');
  hillFront.addColorStop(1, '#4c2f63');
  ctx.fillStyle = hillFront;
  ctx.beginPath();
  ctx.moveTo(0, horizon + h * 0.115);
  ctx.quadraticCurveTo(w * 0.3, horizon + h * 0.155, w * 0.58, horizon + h * 0.11);
  ctx.quadraticCurveTo(w * 0.82, horizon + h * 0.075, w, horizon + h * 0.125);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Hai cây thông lớn có đèn vàng ở mép trái & phải tiền cảnh
  const sideH = Math.min(h * 0.22, 175);
  drawPine(ctx, w * 0.06, h * 0.96, sideH, '#25153a', true, R);
  drawPine(ctx, w * 0.94, h * 0.97, sideH * 0.95, '#25153a', true, R);

  return c;
}
