import {
  TAU,
  clamp,
  ease,
  glint,
  glow,
  mix,
  path,
  random,
  surface,
} from './art.js';

const STEP_TO_SHAPE = [null, 'star', 'snowman', 'globe', 'heart', 'gift'];

const palmPaths = [
  'M34 88Q30 75 24 68L15 50Q12 39 23 43L35 55L23 17Q22 6 32 11L48 45L57 9Q63 1 68 11L61 45Q70 37 74 50Q86 47 84 61Q83 76 72 87Q51 95 34 88ZM61 45L56 57Q55 66 65 64L74 50M65 64Q74 74 81 59M35 55Q61 43 57 57L45 65Q53 70 51 78',
  'M33 89Q28 74 18 60Q12 46 22 46L36 56L35 13Q39 2 47 11L49 41Q58 34 62 45Q72 39 75 51Q87 47 84 63Q83 79 72 89Q51 96 33 89ZM49 41V53Q52 64 62 58V45M62 58Q65 67 74 62L75 51M74 62Q78 70 83 63M36 56Q45 61 47 74',
  'M34 90Q29 78 17 61L8 47Q7 38 16 41L30 54L20 22Q19 12 29 15L41 44L39 11Q42 2 49 9L53 42L58 13Q62 5 68 13L65 47L77 26Q84 19 87 29L80 57Q79 74 70 90Q53 96 34 90ZM30 54Q50 58 51 75',
  'M38 91Q14 70 18 50Q21 41 31 47L40 57L34 25Q32 14 42 16L54 48Q59 39 67 48Q75 44 79 56Q89 54 85 68L73 88Q56 97 38 91ZM39 58L60 30Q70 22 72 33L59 59Q56 65 46 61M59 59Q63 73 72 62L79 56M72 62Q74 74 85 65',
  'M24 46Q42 33 44 12Q50 1 57 15Q62 24 56 37H81Q93 43 84 51Q91 60 82 65Q86 75 77 77Q79 88 67 89H46Q34 89 24 82ZM84 51H67M82 65H65M77 77H62M12 42H24V87H12Z',
];

function buildHandSprite(id) {
  const c = surface(200, 200);
  const ctx = c.getContext('2d');
  ctx.translate(100, 100);
  ctx.scale(1.5, 1.5);
  ctx.translate(-50, -50);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowBlur = 14;
  ctx.shadowColor = '#ffab13';
  path(ctx, palmPaths[id], '#38233f66', '#ffac3a', 4.2);
  path(ctx, palmPaths[id], null, '#fffad3', 2.25);
  if (id === 3) {
    path(ctx, 'M66 19C40 6 59-5 66 5C75-5 87 8 66 19Z', '#ffd983', '#fffacf');
  }
  return c;
}

export class Effects {
  constructor(canvas, gpu) {
    this.canvas = canvas;
    this.gpu = gpu;
    this.c = canvas.getContext('2d');
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const rand = random(40);
    this.flakes = Array.from({ length: 340 }, () => ({
      x: rand(),
      y: rand(),
      z: rand(),
      a: rand() * TAU,
    }));

    this.handSprites = [];
    this.scatter = [];
    this.topper = null;
    this.anchorPos = null;
    this.gift = null;
    this.currentStep = -1;
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const dpr = Math.min(2, devicePixelRatio || 1, Math.sqrt(3500000 / Math.max(1, w * h)));
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.c.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = w;
    this.h = h;
    this.topper = null;
  }

  prepare() {
    if (this.handSprites.length) return;
    this.handSprites = Array.from({ length: 5 }, (_, i) => buildHandSprite(i));
    // Pre-build 3D pure-particle point clouds so step switches are instantaneous
    for (const id of ['star', 'snowman', 'globe', 'heart', 'gift']) {
      this.gpu.ensureModel(id);
    }
  }

  onEnterStep(stepIndex) {
    this.currentStep = stepIndex;
    const shapeId = STEP_TO_SHAPE[stepIndex];
    if (shapeId) {
      this.gpu.setShape(shapeId);
    }
  }

  snow(time, scene) {
    const { c, w, h, gpu } = this;
    c.clearRect(0, 0, w, h);
    if (scene === 'movie') return;
    const t = this.reduced ? 0 : time;
    const n = clamp(Math.round((w * h) / 3100), 140, 340);

    for (let i = 0; i < n; i++) {
      const { x, y, z, a } = this.flakes[i];
      const px = w * x + Math.sin(t * 0.52 + a) * 18;
      const py = ((y * (h + 24) + t * (12 + z * 38)) % (h + 24)) - 12;
      const alpha = 0.22 + 0.56 * z + 0.14 * Math.sin(t * 2 + a);
      const sz = i % 11 === 0 ? 7 + z * 11 : 2.5 + z * z * 5.2;
      gpu.pushSpark(px, py, 0.88, 0.95, 1.0, alpha, sz, 0);
      if (i % 9 === 1) {
        const r = clamp(Math.sin(t * 1.46 + a)) * (4 + z * 7.5);
        if (r > 0.6) {
          gpu.pushSpark(w * x, y * h, 1.0, 0.9, 0.62, 0.85, r * 3.1, 1);
        }
      }
    }
  }

  /**
   * Captures lit LED pixels from intro.mp4 at 4.4s and blasts them as GPU sparks.
   */
  capture(video) {
    const canvas = surface(144, 256);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, 144, 256);
    const rgb = ctx.getImageData(0, 0, 144, 256).data;
    const scale = (getComputedStyle(video).objectFit === 'cover' ? Math.max : Math.min)(
      this.w / 144,
      this.h / 256
    );
    const rand = random(133);
    this.scatter = [];
    for (let y = 104; y < 224; y++) {
      for (let x = 22; x < 134; x++) {
        const i = (144 * y + x) * 4;
        if (rgb[i + 2] < 65 || rgb[i + 2] < rgb[i] * 1.1) continue;
        for (let j = 0; j < 6 && this.scatter.length < 1600; j++) {
          const theta = TAU * rand();
          const speed = Math.pow(rand(), 0.66);
          this.scatter.push({
            x: this.w * 0.5 + (x - 72 + rand()) * scale,
            y: this.h * 0.5 + (y - 128 + rand()) * scale,
            dx: Math.cos(theta) * speed * Math.min(this.w * 0.72, this.h * 0.6),
            dy: (Math.sin(theta) * speed * 0.45 - 0.26) * this.h,
            a: rand(),
          });
        }
      }
    }
  }

  disintegrate(t) {
    const { scatter, h, gpu } = this;
    if (t > 2.35 || !scatter.length) return;
    const fade = 1 - ease((t - 1.05) / 1.25);
    const blueMix = t < 0.28;
    for (let i = 0; i < scatter.length; i++) {
      const f = scatter[i];
      const x = f.x + f.dx * (1 - Math.exp(-t * 2.1));
      const y = f.y + f.dy * t + 0.2 * h * t * t;
      const alpha = fade * (0.4 + f.a * 0.6);
      gpu.pushSpark(
        x,
        y,
        blueMix ? 0.52 : 1.0,
        blueMix ? 0.78 : 0.94,
        blueMix ? 1.0 : 0.72,
        alpha,
        6 + f.a * 12,
        i % 13 === 0 ? 1 : 0
      );
    }
  }

  drawGestureGuide(index, t, holdProgress) {
    const { c, w, h, gpu } = this;
    const sprite = this.handSprites[index];
    if (!sprite) return;
    const pair = index === 2 || index === 4;
    const size = Math.min(108, w * 0.246, h * 0.13);
    const y = h * (h < 490 ? 0.575 : 0.646);
    const pulse = this.reduced ? 0 : Math.sin(t * 3);
    const p = ease(t / 0.62);
    const boost = 1 + holdProgress * 0.14;

    c.save();
    c.translate(w * 0.5, y);
    if (holdProgress > 0.04) {
      c.globalAlpha = 0.25 + holdProgress * 0.55;
      glow(c, 0, 0, size * (0.85 + holdProgress * 0.4), '#ffd466');
    }
    for (let i = 0; i < (pair ? 2 : 1); i++) {
      c.save();
      const offsetX = pair ? (i ? 1 : -1) * size * 0.55 : 0;
      c.translate(offsetX, 3 * pulse);
      c.rotate((i ? 1 : -1) * 0.08 * pulse);
      const drawW = size * 1.33 * (0.92 + 0.055 * pulse) * boost;
      c.scale(i ? -1 : 1, 1);
      c.globalAlpha = p;
      c.drawImage(sprite, -drawW * 0.5, -drawW * 0.5, drawW, drawW);
      c.restore();

      const gatherAlpha = clamp(1.25 - p + holdProgress * 0.65);
      if (gatherAlpha > 0.05) {
        const cx = w * 0.5 + offsetX;
        for (let j = 0; j < 28; j++) {
          const a = j * 2.4 + t * 0.72;
          const r =
            (size * 0.36 + 10 * Math.sin(j * 43) + (1 - p) * 76) * (1 - holdProgress * 0.2);
          gpu.pushSpark(
            cx + Math.cos(a) * r,
            y + Math.sin(a) * r,
            1.0,
            0.84,
            0.44,
            gatherAlpha * 0.85,
            5 + 5 * Math.cos(2 * t + j) ** 2,
            j % 7 === 0 ? 1 : 0
          );
        }
      }
    }
    c.restore();
  }

  drawPalms(palms) {
    if (!palms || !palms.length) return;
    const { c } = this;
    c.save();
    for (const p of palms) {
      c.globalAlpha = 0.85;
      c.strokeStyle = '#ffdf91';
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(p.x, p.y, p.r, 0, TAU);
      c.stroke();
      c.globalAlpha = 0.34;
      glow(c, p.x, p.y, p.r * 1.85, '#ffbe55');
    }
    c.restore();
  }

  /**
   * Renders pure-particle 3D sculptures (Video #1 Wreath-Crown on head, and hand-anchored
   * Star / Snowman / Snow Globe / Heart / centered Opening Gift Box).
   */
  particles(
    index,
    t,
    dt,
    cameraFace,
    handAnchor,
    guideTime,
    loading,
    palms = [],
    holdProgress = 0
  ) {
    const { c, w, h, gpu } = this;
    const smoothK = 1 - Math.exp(-Math.min(dt, 0.05) * 11);

    // 1. Video #1 Wreath-Crown tracking forehead (or upper center when camera off)
    const targetHat = cameraFace || {
      x: w * 0.5,
      y: h * (index === 0 ? 0.36 : 0.16),
      width: Math.min(w * 0.44, h * 0.23, 210),
      tilt: 0,
    };
    const hat = (this.topper = this.topper
      ? {
          x: mix(this.topper.x, targetHat.x, smoothK),
          y: mix(this.topper.y, targetHat.y, smoothK),
          width: mix(this.topper.width, targetHat.width, smoothK),
          tilt: mix(this.topper.tilt || 0, targetHat.tilt || 0, smoothK),
        }
      : { ...targetHat });

    // Waiting for camera AI: golden swirling particles around forehead
    if (index === 0 && loading) {
      for (let i = 0; i < 220; i++) {
        const a = i * 45 + t * 1.7;
        gpu.pushSpark(
          hat.x + Math.cos(a) * hat.width * 0.5,
          hat.y + Math.sin(a) * hat.width * 0.24,
          1.0,
          0.84,
          0.42,
          0.85,
          6 + (i % 7),
          i % 15 === 0 ? 1 : 0
        );
      }
      return;
    }

    // Draw Video #1 Wreath-Crown (green pine + red blossoms + golden star apex) via GPU 3D particles!
    const crownMorph = index === 0 ? ease(t / 1.05) : 1;
    const crownUnit = hat.width * 0.54;
    gpu.drawWreathCrown({
      x: hat.x,
      y: hat.y,
      unit: crownUnit,
      yaw: Math.sin(t * 0.9) * 0.12,
      pitch: 0.06,
      roll: hat.tilt || 0,
      time: t,
      morph: crownMorph,
      alpha: 1,
    });
    // Subtle starburst glint on the Wreath-Crown's golden star apex
    c.save();
    c.globalAlpha = 0.72 * crownMorph;
    glint(c, hat.x, hat.y - crownUnit * 0.36, 7 + Math.sin(t * 3.4) * 3.5);
    c.restore();

    // 2. Active 3D Particle Sculpture for steps 1..5 (Star, Snowman, Globe, Heart, Gift)
    if (index > 0) {
      if (this.currentStep !== index) {
        this.onEnterStep(index);
      }

      const defaultUnit = Math.min(w * 0.31, h * 0.22, 165);
      const giftOpen = index === 5 ? ease((t - 1.55) / 0.82) : 0;

      // Always keep Gift Box centered horizontally (never pushed to a corner!)
      // For steps 1..4 (and Gift before opening), follow exact raised left/right hand!
      let targetX = w * 0.5;
      let targetY = h * (index === 5 ? 0.45 : 0.43);
      let targetUnit = defaultUnit;

      if (handAnchor) {
        if (index === 5 && giftOpen > 0.01) {
          // Smoothly glide opening Gift Box to dead center before tree finale
          targetX = mix(handAnchor.x, w * 0.5, giftOpen);
          targetY = mix(handAnchor.y, h * 0.45, giftOpen);
          targetUnit = mix(handAnchor.unit * 0.65, defaultUnit * 1.05, giftOpen);
        } else {
          targetX = handAnchor.x;
          targetY = handAnchor.y;
          targetUnit = handAnchor.unit * 0.68;
        }
      }

      const pos = (this.anchorPos = this.anchorPos
        ? {
            x: mix(this.anchorPos.x, targetX, smoothK),
            y: mix(this.anchorPos.y, targetY, smoothK),
            unit: mix(this.anchorPos.unit, targetUnit, smoothK),
          }
        : { x: targetX, y: targetY, unit: targetUnit });

      const bobY = this.reduced ? 0 : Math.sin(t * 2.1) * 5;
      const drawX = pos.x;
      const drawY = pos.y + bobY;
      const drawUnit = pos.unit;

      if (index === 5) {
        this.gift = { x: drawX, y: drawY, unit: drawUnit };
      }

      const heartBeat =
        index === 4
          ? Math.exp(-((t - 1.45) ** 2) / 0.028) + Math.exp(-((t - 2.02) ** 2) / 0.028)
          : 0;

      // Soft warm ambient aura behind sculpture on #fx
      c.save();
      c.globalAlpha = 0.24 * ease(t / 0.8);
      glow(c, drawX, drawY, drawUnit * 1.9, index === 4 || index === 5 ? '#ff3b48' : '#ffd275');
      c.restore();

      const yawBase = index === 5 ? -0.46 : index === 2 ? -0.16 : 0;
      const pitchBase = index === 5 ? 0.26 : 0.04;
      const idleYaw = this.reduced ? 0 : Math.sin(t * 0.82) * (index === 5 ? 0.16 : 0.28);

      gpu.drawMainSculpture({
        x: drawX,
        y: drawY,
        unit: drawUnit,
        yaw: yawBase + idleYaw,
        pitch: pitchBase,
        roll: this.reduced ? 0 : Math.cos(t * 0.9) * 0.03,
        time: t,
        morph: clamp(t / 0.95),
        giftOpen,
        heartBeat,
        treeGrow: 1,
        alpha: 1,
      });

      // Rising golden star + luminous fountain sparks out of opening Gift Box
      if (index === 5 && giftOpen > 0.02) {
        c.save();
        c.globalAlpha = giftOpen * 0.92;
        glow(c, drawX, drawY - drawUnit * 0.28, drawUnit * 1.35 * giftOpen, '#ffbe48');
        glint(c, drawX, drawY - drawUnit * 0.28, drawUnit * 0.42 * giftOpen, '#fff6c7');
        c.restore();

        for (let i = 0; i < 360; i++) {
          const a = ((t - 1.55) * 0.72 + i / 360) % 1;
          const sx = drawX + Math.sin(i * 338) * drawUnit * 1.55 * a;
          const sy = drawY - (0.1 + 1.45 * a) * drawUnit;
          gpu.pushSpark(
            sx,
            sy,
            1.0,
            0.88,
            0.46,
            giftOpen * (1 - a),
            5.5 + (i % 9),
            i % 9 === 0 ? 1 : 0
          );
        }
      }

      // Transition golden spark burst rising from guide hand
      if (t < 0.78) {
        const k = ease(t / 0.78);
        for (let i = 0; i < 140; i++) {
          const r = (0.2 + 0.45 * k) * drawUnit;
          gpu.pushSpark(
            mix(w * 0.5, drawX, k) + r * Math.sin(i * 12.8),
            mix(h * 0.647, drawY, k) + r * Math.cos(i * 3.5),
            1.0,
            0.88,
            0.5,
            1 - k,
            5 + (i % 8),
            i % 11 === 0 ? 1 : 0
          );
        }
      }
    }

    if (palms.length > 0 && guideTime >= 0) {
      this.drawPalms(palms);
    }
    if (guideTime >= 0) {
      this.drawGestureGuide(index, guideTime, holdProgress);
    }
  }

  /**
   * Transitions the open Gift Box sparks smoothly into the base of the rising 3D Particle Tree.
   */
  unwrap(t) {
    if (!this.gift || t > 0.98) return;
    const { x, y, unit } = this.gift;
    const { w, h, gpu } = this;
    const base = h * 0.68;
    for (let i = 0; i < 320; i++) {
      const a = ease(t * 1.65 - (i % 10) * 0.035);
      const dx = Math.sin(i * 38.3) * unit * (0.65 + 0.45 * Math.sin(Math.PI * a));
      const dy = Math.cos(i * 18.72) * unit * 0.25;
      gpu.pushSpark(
        mix(x, w * 0.5, a) + dx,
        mix(y, base, a) + dy - Math.sin(a * Math.PI) * unit * 0.9,
        1.0,
        0.86,
        0.46,
        1 - a,
        6.5 + (i % 10),
        i % 10 === 0 ? 1 : 0
      );
    }
  }
}
