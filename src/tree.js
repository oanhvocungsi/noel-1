import {
  TAU,
  clamp,
  dot,
  ease,
  glint,
  glow,
  heartPath,
  mix,
  path,
  random,
  surface,
} from './art.js';
import { greeting, treeRows } from './rules.js';

function measure(name) {
  const rows = treeRows(name);
  const ctx = surface(1).getContext('2d');
  ctx.font = '100px Coiny';
  const unit = (row) => ctx.measureText(row.text).width / 100 + 1.35 * row.hearts;
  const step = 457 / rows.length;
  const font = Math.min(step * 0.845, 318 / Math.max(...rows.map(unit)));
  const measures = rows.map((row, i) => ({
    ...row,
    y: 146 + (i + 0.5) * step,
    width: unit(row) * font,
  }));
  // Normalized radii in 3D tree model coordinates (tree unit ~ 295 virtual px)
  const rowRadii = measures.map((row, i) => {
    const rPx = Math.max(24 + row.width * 0.5, 16 + (i + 1) * 12);
    return Math.min(1.06, rPx / 248);
  });
  return { measures, font, step, rowRadii };
}

function bakeRowSprites(layout) {
  const { measures, font } = layout;
  const rowH = Math.ceil(font * 2.2);
  return measures.map((row) => {
    const c = surface(540 * 2, rowH * 2);
    const ctx = c.getContext('2d');
    ctx.scale(2, 2);
    ctx.translate(270, rowH / 2);
    ctx.font = `${font}px Coiny`;
    ctx.textAlign = 'center';
    const normal = ctx.measureText('MINH');
    const center = (normal.actualBoundingBoxAscent - normal.actualBoundingBoxDescent) / 2;
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#021615';
    ctx.shadowBlur = font * 0.14;
    ctx.shadowOffsetY = font * 0.07;
    ctx.strokeStyle = '#032621d8';
    ctx.lineWidth = font * 0.12;
    ctx.strokeText(row.text, 0, center);
    ctx.fillStyle = '#fffefa';
    ctx.fillText(row.text, 0, center);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    if (row.hearts) {
      const width = ctx.measureText(row.text).width;
      for (let j = 0; j < row.hearts; j++) {
        for (const d of [-1, 1]) {
          ctx.save();
          ctx.translate(d * (width / 2 + font * (0.375 + 0.66 * j)), 0);
          ctx.scale(font * 0.0064, font * 0.0064);
          ctx.translate(-50, -50);
          path(ctx, heartPath, '#ff545f', '#ffdfb9', 4);
          ctx.restore();
        }
      }
    }
    return { sprite: c, h: rowH };
  });
}

function bakeGreetingSprite() {
  const w = 540;
  const h = 110;
  const c = surface(w * 2, h * 2);
  const ctx = c.getContext('2d');
  ctx.scale(2, 2);
  ctx.translate(w / 2, h / 2 + 12);
  ctx.font = '52px Script';
  ctx.textAlign = 'center';
  ctx.shadowColor = '#00132f';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#fff2cb';
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#fff2cb';
  ctx.strokeText(greeting, 0, 0);
  ctx.fillText(greeting, 0, 0);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  const gap = ctx.measureText(greeting).width / 2 + 24;
  for (const d of [-1, 1]) glint(ctx, d * gap, -16, 10, '#ffdb79');
  return { sprite: c, w, h };
}

/**
 * Pure-particle 3D Christmas Tree choreographer:
 * - Tree foliage, fairy lights, ruby ornaments, snow base, snowman & blush are 100% WebGL 3D particles!
 * - Video #1 Wreath-Crown arcs gracefully onto the treetop and triggers a golden starburst!
 * - 9 pure-particle mini-icons orbit on 2 crossed 3D rings!
 * - Crisp Coiny name rows & Great Vibes greeting render strictly on top via #fx!
 */
export function createTree(name, gpu) {
  const layout = measure(name);
  const rowSprites = bakeRowSprites(layout);
  const greetingSprite = bakeGreetingSprite();
  const rand = random(903);
  const spiralDust = Array.from({ length: 340 }, () => [rand(), rand(), rand()]);

  // Upload custom-width 3D particle Christmas Tree geometry to GPU
  gpu.setShape('tree', layout.rowRadii);

  function computeTreeTransform(w, h) {
    const s = Math.min(w / 540, h / 915);
    const originX = w * 0.5;
    const originY = h * 0.4 - 384 * s;
    const treeCenterX = originX;
    const treeCenterY = originY + 388 * s;
    const treeUnit = 266 * s;
    return { s, originX, originY, treeCenterX, treeCenterY, treeUnit };
  }

  function renderWebGL(w, h, t, from, dpr) {
    const { s, originX, originY, treeCenterX, treeCenterY, treeUnit } =
      computeTreeTransform(w, h);

    const growProgress = ease((t - 0.2) / 2.15);
    const orbitSpread = ease((t - 5.3) / 1.25);

    // 1. 3D Pure-Particle Christmas Tree (spirals up from trunk to tip!)
    gpu.drawMainSculpture({
      x: treeCenterX,
      y: treeCenterY,
      unit: treeUnit,
      yaw: Math.sin(t * 0.42) * 0.14,
      pitch: 0.05,
      roll: 0,
      time: t,
      morph: clamp(t / 1.05),
      giftOpen: 0,
      heartBeat: 0,
      treeGrow: growProgress,
      alpha: 1,
      viewW: w,
      viewH: h,
      dpr,
    });

    // 2. 9 Pure-Particle Orbiting Mini-Icons on 2 crossed 3D rings
    if (orbitSpread > 0.005) {
      gpu.drawOrbitIcons({
        x: treeCenterX,
        y: treeCenterY,
        unit: treeUnit,
        time: t,
        spread: orbitSpread,
        alpha: 1,
        viewW: w,
        viewH: h,
        dpr,
      });
    }

    // 3. Video #1 Wreath-Crown flying gracefully from forehead to treetop!
    const fly = ease((t - 4.05) / 1.15);
    const topTargetX = treeCenterX;
    const topTargetY = originY + 116 * s;
    const startX = from ? from.x : topTargetX;
    const startY = from ? from.y : topTargetY;
    const cx = mix(startX, topTargetX, fly) + Math.sin(fly * Math.PI) * 115 * s;
    const cy = mix(startY, topTargetY, fly) - Math.sin(fly * Math.PI) * 48 * s;
    const crownUnit = mix(from ? from.width * 0.54 : 66 * s, 68 * s, fly);
    const flash = clamp(1 - Math.abs(t - 5.22) * 2.1);

    gpu.drawWreathCrown({
      x: cx,
      y: cy,
      unit: crownUnit,
      yaw: Math.sin(t * 0.85) * 0.16,
      pitch: 0.06,
      roll: (from?.tilt || 0) * (1 - fly) + 0.25 * Math.sin(fly * TAU),
      time: t,
      morph: 1,
      alpha: 1,
      burst: flash * 0.45,
      viewW: w,
      viewH: h,
      dpr,
    });

    // 4. Spiral golden growth dust during tree buildup
    if (t < 2.7) {
      const dustAlpha = ease(t / 0.38) * (1 - ease((t - 2.15) / 0.55));
      for (let i = 0; i < spiralDust.length; i++) {
        const [a, b, d] = spiralDust[i];
        const p = clamp(growProgress - a * 0.18);
        const ly = 626 - 500 * p;
        const lx = (196 - p * 179) * Math.cos(31 * p + b * 1.2) * (0.7 + 0.38 * d);
        gpu.pushSpark(
          originX + (lx + (a - 0.5) * 36) * s,
          originY + (ly + (d - 0.5) * 65) * s,
          1.0,
          0.88,
          0.48,
          dustAlpha * 0.9,
          (3.5 + 12 * b) * s,
          i % 10 === 0 ? 1 : 0
        );
      }
    }

    // 5. Starburst explosion sparks on crown landing
    if (flash > 0.02) {
      for (let k = 0; k < 56; k++) {
        const ang = (k / 56) * TAU + t * 0.9;
        const dist = (1 - flash * 0.55) * 165 * (0.35 + (k % 5) * 0.16) * s;
        gpu.pushSpark(
          topTargetX + Math.cos(ang) * dist,
          topTargetY + Math.sin(ang) * dist,
          1.0,
          0.9,
          0.56,
          flash * 0.95,
          (8 + (k % 6) * 2.2) * s,
          k % 4 === 0 ? 1 : 0
        );
      }
    }

    return { cx, cy, crownUnit, flash, topTargetX, topTargetY };
  }

  function paintOverlay2D(c, w, h, t, glState, emitRowSparks) {
    const { s, originX, originY } = computeTreeTransform(w, h);
    c.save();
    c.translate(originX, originY);
    c.scale(s, s);

    // Warm subtle glow behind the particle tree + soft crimson aura behind particle blush cheeks
    c.save();
    c.globalAlpha = 0.22 * ease(t / 1.1);
    glow(c, 0, 385, 290, '#ffb948');
    const blushReveal = ease((t - 2.9) / 0.7);
    if (blushReveal > 0.01) {
      const midR = layout.rowRadii[Math.floor(layout.rowRadii.length * 0.52)] * 266;
      c.globalAlpha = 0.45 * blushReveal;
      glow(c, -(midR + 38), 382, 52, '#ff4554');
      glow(c, midR + 38, 382, 52, '#ff4554');
    }
    c.restore();

    // Treetop crown flash & star glint
    if (glState.flash > 0.01) {
      glow(c, 0, 116, glState.flash * 175);
      glint(c, 0, 116, glState.flash * 105);
    }
    const localCx = (glState.cx - originX) / s;
    const localCy = (glState.cy - originY) / s;
    glint(c, localCx, localCy - (glState.crownUnit / s) * 0.34, 11 + 5 * Math.sin(t * 3.2));

    // Pre-baked crisp Coiny name tiers (STRICTLY ABOVE WebGL particle tree & orbiting icons!)
    for (let i = 0; i < layout.measures.length; i++) {
      const row = layout.measures[i];
      const appear = ease((t - 2.1 - (i * 1.8) / layout.measures.length) / 0.36);
      if (!appear) continue;
      const { sprite, h: rowH } = rowSprites[i];
      c.save();
      c.globalAlpha = appear;
      const dy = row.y + 7 * (1 - appear);
      c.drawImage(sprite, -270, dy - rowH / 2, 540, rowH);
      c.restore();

      if (emitRowSparks && appear > 0.08 && appear < 0.96) {
        const sparkAlpha = Math.sin(appear * Math.PI);
        for (let j = 0; j < 12; j++) {
          const u = (j / 11) * 2 - 1;
          gpu.pushSpark(
            originX + u * (row.width * 0.56 + 16) * s,
            originY + (row.y + Math.sin(j * 9 + t * 6) * 7) * s,
            1.0,
            0.92,
            0.62,
            sparkAlpha * 0.9,
            10 * s,
            j % 3 === 0 ? 1 : 0
          );
        }
      }
    }

    // Cached Great Vibes greeting below tree
    if (t > 6.05) {
      const ga = ease((t - 6.05) / 0.78);
      c.save();
      c.globalAlpha = ga;
      const dy = 720 + 12 * (1 - ga);
      c.drawImage(
        greetingSprite.sprite,
        -greetingSprite.w / 2,
        dy - greetingSprite.h / 2 - 12,
        greetingSprite.w,
        greetingSprite.h
      );
      c.restore();
    }
    c.restore();
  }

  return {
    rowRadii: layout.rowRadii,
    paintLive(c, w, h, t, from) {
      const glState = renderWebGL(w, h, t, from, gpu.dpr);
      paintOverlay2D(c, w, h, t, glState, true);
    },
    renderForPostcard(outCtx, W, H) {
      // Temporarily render WebGL at crisp postcard aspect into gpu.canvas, copy immediately, then restore!
      const glCanvas = gpu.canvas;
      const prevW = glCanvas.width;
      const prevH = glCanvas.height;
      glCanvas.width = W;
      glCanvas.height = H;
      gpu.gl.viewport(0, 0, W, H);
      gpu.gl.depthMask(true);
      gpu.gl.clear(gpu.gl.COLOR_BUFFER_BIT | gpu.gl.DEPTH_BUFFER_BIT);
      gpu.sparkCount = 0;

      const glState = renderWebGL(W, H, 9.0, null, 1.0);
      gpu.flushSparks(W, H, 1.0);
      outCtx.drawImage(glCanvas, 0, 0, W, H);

      // Restore live canvas backing size immediately
      glCanvas.width = prevW;
      glCanvas.height = prevH;
      gpu.gl.viewport(0, 0, prevW, prevH);

      paintOverlay2D(outCtx, W, H, 9.0, glState, false);
    },
  };
}

export async function postcard(tree) {
  const bg = new Image();
  bg.src = './assets/winter.webp';
  await bg.decode();
  const canvas = surface(1080, 1920);
  const c = canvas.getContext('2d');
  c.drawImage(bg, 0, 0, 1080, 1920);
  const shade = c.createLinearGradient(0, 910, 0, 1920);
  shade.addColorStop(0, '#04123516');
  shade.addColorStop(0.56, '#01133f91');
  shade.addColorStop(1, '#00194722');
  c.fillStyle = shade;
  c.fillRect(0, 0, 1080, 1920);
  const rand = random(55);
  for (let i = 0; i < 300; i++) {
    dot(c, rand() * 1080, rand() * 1920, rand() * 3 + 0.65, '#ffffffc0');
  }
  tree.renderForPostcard(c, 1080, 1920);
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}
