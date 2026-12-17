/**
 * Pure-particle 3D point cloud generators (NO flat 2D stickers!).
 * Every point packs 10 floats:
 *   [0] x, [1] y, [2] z
 *   [3] r, [4] g, [5] b
 *   [6] size
 *   [7] partTag   (0=normal, 1=gift lid, 2=fresnel globe shell, 3=heartbeat, 4=blush/spark)
 *   [8] heightIdx (0..1 bottom-to-top spiral index for tree growth)
 *   [9] seed      (0..1 deterministic per-particle phase/stagger)
 */
export const POINT_STRIDE = 10;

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
    this.data = new Float32Array(count * POINT_STRIDE);
    this.rand = randomSequence(seed);
    this.cursor = 0;
    this.partTag = 0;
    this.heightIdx = 0;
  }

  j() {
    return this.rand() - 0.5;
  }

  dot(x, y, z, hex, brightness = 1, size = 1, partOverride = null, heightOverride = null) {
    if (this.cursor >= this.count) return;
    const t = this.cursor++ * POINT_STRIDE;
    const r = this.rand();
    const light = (brightness * (0.66 + r * 0.58 + (r > 0.93 ? 0.58 : 0))) / 255;
    this.data[t] = x;
    this.data[t + 1] = y;
    this.data[t + 2] = z;
    this.data[t + 3] = ((hex >> 16) & 255) * light;
    this.data[t + 4] = ((hex >> 8) & 255) * light;
    this.data[t + 5] = (hex & 255) * light;
    this.data[t + 6] = size * (0.64 + this.rand() * 0.74);
    this.data[t + 7] = partOverride !== null ? partOverride : this.partTag;
    this.data[t + 8] = heightOverride !== null ? heightOverride : this.heightIdx;
    this.data[t + 9] = this.rand();
  }

  fill(ratio, fn) {
    const end = min(this.count, this.cursor + Math.round(this.count * ratio));
    while (this.cursor < end) fn();
  }

  fillRemaining(fn) {
    while (this.cursor < this.count) fn();
  }

  ball(ratio, cx, cy, cz, rx, ry, rz, hex, brightness = 1, tilt = 0) {
    const ct = cos(tilt);
    const st = sin(tilt);
    this.fill(ratio, () => {
      const a = TAU * this.rand();
      const v = this.j() * 2;
      const r = sqrt(max(0, 1 - v * v));
      const u = cos(a) * r;
      const w = sin(a) * r;
      const l = 0.79 + 0.25 * v + 0.17 * w - 0.17 * u;
      this.dot(
        cx + rx * u * ct - ry * v * st,
        cy + rx * u * st + ry * v * ct,
        cz + w * rz,
        hex,
        brightness * l
      );
    });
  }

  line(ratio, a, b, rad, hex, brightness = 1.15) {
    this.fill(ratio, () => {
      const t = this.rand();
      this.dot(
        a[0] + t * (b[0] - a[0]) + this.j() * rad,
        a[1] + t * (b[1] - a[1]) + this.j() * rad,
        a[2] + t * (b[2] - a[2]) + this.j() * rad,
        hex,
        brightness
      );
    });
  }

  star5(ratio, cx, cy, cz, radius, spin = 0, depth = 0.14) {
    this.fill(ratio, () => {
      const i = floor(this.rand() * 10);
      const a = (i * TAU) / 10 + spin;
      const b = a + TAU / 10;
      const m = i % 2 ? 0.44 : 1.0;
      const k = 1.44 - m;
      const t = this.rand();
      const q = this.rand() < 0.22 ? 1.0 : sqrt(this.rand());
      const side = this.rand() < 0.5 ? 1 : -1;
      this.dot(
        cx + radius * q * ((1 - t) * m * sin(a) + t * k * sin(b)),
        cy + radius * q * ((1 - t) * m * cos(a) + t * k * cos(b)),
        cz + side * depth * (1 - q),
        q === 1 ? 0xffecab : 0xffb534,
        i % 2 ? 1.32 : 1.0,
        q === 1 ? 1.18 : 1.0
      );
    });
  }

  shuffle() {
    const d = this.data;
    for (let i = this.count - 1; i > 0; i--) {
      const k = floor(this.rand() * (i + 1));
      if (i === k) continue;
      const iOff = i * POINT_STRIDE;
      const kOff = k * POINT_STRIDE;
      for (let c = 0; c < POINT_STRIDE; c++) {
        const tmp = d[iOff + c];
        d[iOff + c] = d[kOff + c];
        d[kOff + c] = tmp;
      }
    }
    return this.data;
  }
}

const GOLD = 0xffb534;
const CREAM = 0xffecab;
const RED = 0xf20c32;
const WINE = 0x970d31;
const WHITE = 0xebf6ff;
const COAL = 0x181b35;

/**
 * Video #1 Wreath-Crown (cũng_có_trenb_nè.mp4 00:00–00:01):
 * Sparkling Christmas pine-leaf headband arched across the forehead,
 * glowing red-and-gold holly/flower clusters, white fairy sparkles,
 * topped with a radiant golden 5-point Star at top center!
 */
export function createWreathCrown(count) {
  const b = new CloudBuilder(count, 108);

  // 1. Curved sparkling pine-leaf headband arch
  b.fill(0.5, () => {
    const u = b.j() * 2; // -1..1 across forehead
    const arcAngle = u * 1.18;
    const bandX = sin(arcAngle) * 1.04;
    const bandY = (cos(arcAngle) - 0.72) * 0.56 - 0.14;
    const bandZ = (cos(arcAngle) - 0.5) * 0.28;
    const radial = 0.04 + sqrt(b.rand()) * 0.14;
    const theta = b.rand() * TAU;
    const greens = [0x0f8a5f, 0x1bb376, 0x3bd48d, 0x8be89e, 0x0b5e46];
    const hex = greens[floor(b.rand() * greens.length)];
    b.dot(
      bandX + cos(theta) * radial * 0.75,
      bandY + sin(theta) * radial,
      bandZ + b.j() * 0.12,
      hex,
      1.18,
      0.95
    );
  });

  // 2. Five luminous red/orange Christmas blossom & berry clusters along the wreath
  const blossomAngles = [-0.95, -0.48, 0.0, 0.48, 0.95];
  for (const ang of blossomAngles) {
    const cx = sin(ang) * 1.02;
    const cy = (cos(ang) - 0.72) * 0.56 - 0.14;
    const cz = (cos(ang) - 0.5) * 0.28 + 0.08;
    b.ball(0.036, cx, cy, cz, 0.12, 0.11, 0.09, RED, 1.38);
    b.ball(0.014, cx, cy, cz + 0.06, 0.055, 0.055, 0.04, 0xffd970, 1.45);
  }

  // 3. White & golden twinkling fairy-light dust drifting around the wreath
  b.fill(0.11, () => {
    const u = b.j() * 2;
    const arcAngle = u * 1.24;
    const x = sin(arcAngle) * 1.08 + b.j() * 0.26;
    const y = (cos(arcAngle) - 0.72) * 0.56 - 0.14 + b.j() * 0.28;
    const z = (cos(arcAngle) - 0.5) * 0.28 + b.j() * 0.2;
    b.dot(x, y, z, b.rand() < 0.55 ? WHITE : CREAM, 1.45, 0.9);
  });

  // 4. Radiant golden 5-point Star right at the crown apex (just like Video #1!)
  b.star5(0.24, 0, 0.34, 0.18, 0.38, 0, 0.1);
  b.fillRemaining(() => {
    const a = b.rand() * TAU;
    const r = 0.05 + b.rand() * 0.32;
    b.dot(cos(a) * r, 0.34 + sin(a) * r, 0.18 + b.j() * 0.08, CREAM, 1.35, 0.85);
  });

  return b.shuffle();
}

/**
 * Scene 2: Faceted 3D Golden Star (1 tay chữ V).
 */
export function createStar(count) {
  const b = new CloudBuilder(count, 212);
  b.star5(0.8, 0, 0.04, 0, 0.86, 0, 0.22);
  // Inner warm diamond core + subtle halo sparkles
  b.ball(0.08, 0, 0.04, 0, 0.2, 0.2, 0.18, CREAM, 1.45);
  b.fillRemaining(() => {
    const a = b.rand() * TAU;
    const r = 0.56 + b.rand() * 0.45;
    b.dot(cos(a) * r, 0.04 + sin(a) * r, b.j() * 0.35, b.rand() < 0.5 ? CREAM : GOLD, 1.2, 0.85);
  });
  return b.shuffle();
}

function appendSnowman(b, cx, cy, cz, sc, heightFrac = 0.05) {
  b.heightIdx = heightFrac;
  // Lower torso & head
  b.ball(0.35, cx, cy - 0.34 * sc, cz, 0.54 * sc, 0.52 * sc, 0.5 * sc, WHITE, 1.06);
  b.ball(0.22, cx, cy + 0.36 * sc, cz, 0.36 * sc, 0.35 * sc, 0.36 * sc, WHITE, 1.15);

  // Crimson scarf wrap + draped tail
  b.fill(0.085, () => {
    const a = TAU * b.rand();
    b.dot(
      cx + 0.365 * sc * cos(a),
      cy + (0.075 + b.j() * 0.14 - 0.03 * sin(a * 2)) * sc,
      cz + 0.365 * sc * sin(a),
      RED,
      1.12
    );
  });
  b.fill(0.04, () => {
    const t = b.rand();
    b.dot(
      cx + (0.16 + 0.16 * t + b.j() * 0.12) * sc,
      cy + (0.09 - 0.48 * t) * sc,
      cz + (0.54 - 0.16 * (1 - t) ** 2) * sc,
      b.rand() < 0.08 ? CREAM : RED,
      1.15
    );
  });

  // Eyes, twig arms, rosy cheeks
  for (const d of [-1, 1]) {
    b.ball(0.011, cx + d * 0.135 * sc, cy + 0.41 * sc, cz + 0.33 * sc, 0.033 * sc, 0.037 * sc, 0.031 * sc, COAL, 0.9);
    b.line(0.018, [cx + d * 0.38 * sc, cy - 0.16 * sc, cz], [cx + d * 0.82 * sc, cy + 0.11 * sc, cz], 0.036 * sc, 0xaa6038);
    b.line(0.008, [cx + d * 0.69 * sc, cy + 0.03 * sc, cz], [cx + d * 0.71 * sc, cy + 0.17 * sc, cz], 0.025 * sc, 0xaa6038);
    b.ball(0.009, cx + d * 0.19 * sc, cy + 0.32 * sc, cz + 0.3 * sc, 0.054 * sc, 0.026 * sc, 0.02 * sc, 0xf69481, 1.15);
  }

  // Coal smile & buttons
  for (let i = -2; i <= 2; i++) {
    b.ball(0.003, cx + i * 0.05 * sc, cy + (0.21 + 0.01 * i * i) * sc, cz + 0.34 * sc, 0.017 * sc, 0.017 * sc, 0.015 * sc, COAL, 0.9);
  }
  for (let i = 0; i < 3; i++) {
    b.ball(0.007, cx, cy - (0.12 + i * 0.19) * sc, cz + (0.51 - abs(i - 1) * 0.035) * sc, 0.04 * sc, 0.04 * sc, 0.028 * sc, COAL, 0.9);
  }

  // Carrot nose
  b.fill(0.02, () => {
    const a = TAU * b.rand();
    const t = b.rand();
    const r = (1 - t) * 0.058 * sc;
    b.dot(
      cx + 0.14 * t * sc + r * sin(a),
      cy + (0.33 - t * 0.035) * sc + r * cos(a),
      cz + (0.35 + t * 0.2) * sc,
      0xff761c,
      1.28
    );
  });

  // Knit red beanie + white brim + pom-pom
  b.fill(0.082, () => {
    const a = TAU * b.rand();
    const t = b.rand();
    const r = 0.305 * sqrt(max(0, 1 - t * t)) * sc;
    b.dot(
      cx + cos(a) * r - 0.105 * t * sc,
      cy + (0.56 + t * 0.3) * sc,
      cz + sin(a) * r,
      RED,
      1.0 + 0.24 * sin(18 * a)
    );
  });
  b.fill(0.032, () => {
    const a = TAU * b.rand();
    b.dot(cx + cos(a) * 0.33 * sc, cy + (0.58 + b.j() * 0.085) * sc, cz + 0.33 * sc * sin(a), WHITE, 1.1);
  });
  b.ball(0.03, cx - 0.11 * sc, cy + 0.87 * sc, cz, 0.088 * sc, 0.084 * sc, 0.088 * sc, WHITE, 1.16);
}

/**
 * Scene 3: Detailed 3D Particle Snowman (giơ ngón trỏ).
 */
export function createSnowman(count) {
  const b = new CloudBuilder(count, 303);
  appendSnowman(b, 0, -0.05, 0, 1.0);
  b.fillRemaining(() => {
    const a = b.rand() * TAU;
    const r = 0.65 + b.rand() * 0.55;
    b.dot(cos(a) * r, b.j() * 1.8, sin(a) * r * 0.5, WHITE, 1.1, 0.8);
  });
  return b.shuffle();
}

/**
 * Scene 4: Snowman CLEARLY visible inside a Fresnel-translucent Glass Snow Globe (xòe 2 tay).
 * Inner Snowman has partTag = 0 (opaque, bright); outer glass shell has partTag = 2 (Fresnel transparent center, glowing ice rim!).
 */
export function createSnowGlobe(count) {
  const b = new CloudBuilder(count, 404);

  // 1. Dense, bright Snowman inside (54% of particles so it pops clearly!)
  const smCount = floor(count * 0.54);
  const smBuilder = new CloudBuilder(smCount, 405);
  appendSnowman(smBuilder, 0, -0.04, 0, 0.68);
  smBuilder.fillRemaining(() => smBuilder.dot(0, -0.04, 0, WHITE, 1.0, 0.7));
  b.data.set(smBuilder.data, 0);
  b.cursor = smCount;

  // 2. Crimson & gold pedestal base under the globe
  b.partTag = 0;
  b.fill(0.11, () => {
    const a = b.rand() * TAU;
    const t = b.rand();
    const r = 0.5 + t * 0.18;
    const y = -0.68 - t * 0.24;
    const isTrim = t < 0.18 || abs(t - 0.5) < 0.1 || t > 0.88;
    b.dot(cos(a) * r, y, sin(a) * r * 0.55, isTrim ? GOLD : 0xb01b2e, isTrim ? 1.3 : 1.0);
  });

  // 3. Snowy mound floor inside bottom of globe
  b.fill(0.06, () => {
    const a = b.rand() * TAU;
    const r = sqrt(b.rand()) * 0.72;
    b.dot(cos(a) * r, -0.58 + b.j() * 0.08, sin(a) * r * 0.5, 0xd8f4ff, 1.15, 0.9);
  });

  // 4. Outer Fresnel glass sphere (partTag = 2 -> shader hides front center, lights up icy rim!)
  b.partTag = 2;
  const globeR = 0.92;
  const centerY = 0.02;
  b.fillRemaining(() => {
    const v = b.j() * 2;
    const a = b.rand() * TAU;
    const r = globeR * sqrt(max(0, 1 - v * v));
    const ice = [0x89ccff, WHITE, 0x9ef0ff, 0x56a8f5][floor(b.rand() * 4)];
    b.dot(cos(a) * r, centerY + globeR * v, sin(a) * r, ice, 1.28, 1.0, 2);
  });

  return b.shuffle();
}

/**
 * Scene 5: Lush 3D Ruby-Crimson Particle Heart (ghép tim / bắn tim).
 */
export function createHeart(count) {
  const b = new CloudBuilder(count, 505);
  b.partTag = 3; // pulses twice with uHeartBeat
  b.fill(0.92, () => {
    const t = b.rand() * TAU;
    const fill = pow(b.rand(), 0.42);
    const hx = 16 * pow(sin(t), 3);
    const hy = 13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t);
    const sc = 0.056 * fill;
    const thickness = (1 - fill * 0.32) * 0.36 * (b.rand() - 0.5);
    const isRim = fill > 0.87;
    const light = 0.85 + 0.25 * (hy / 16) + 0.22 * (thickness / 0.2);
    b.dot(
      hx * sc,
      hy * sc + 0.08,
      thickness,
      isRim ? 0xffd5a6 : b.rand() < 0.28 ? 0xff4d6d : RED,
      isRim ? 1.38 : light * 1.15,
      isRim ? 1.15 : 1.0,
      3
    );
  });
  b.fillRemaining(() => {
    const a = b.rand() * TAU;
    const r = 0.78 + b.rand() * 0.35;
    b.dot(cos(a) * r, 0.08 + sin(a) * r, b.j() * 0.25, 0xff9eb5, 1.2, 0.8, 3);
  });
  return b.shuffle();
}

/**
 * Scene 6: 3D Velvet-Red Opening Gift Box with woven gold ribbons & detachable bow lid (2 ngón cái).
 * Ported from code Noel.zip shapes.js! Lid points have partTag = 1 so uGiftOpen tilts & lifts them.
 */
export function createGiftBox(count) {
  const b = new CloudBuilder(count, 606);

  function walls(amount, width, low, high, isLid) {
    const tag = isLid ? 1 : 0;
    b.fill(amount, () => {
      const face = floor(b.rand() * 4);
      const a = (face * PI) / 2;
      const x = b.j() * 2 * width;
      const y = low + b.rand() * (high - low);
      let z = width;
      const ribbon = abs(x) < 0.135;
      const edge = min(width - abs(x), y - low, high - y);
      const border = edge < 0.009 || abs(abs(x) - 0.13) < 0.007;
      let c = face === 1 ? 0xc10c2c : 0xf01139;
      let k = 0.84 + 0.34 * ((y - low) / (high - low));
      if (!isLid && high - y < 0.062) k *= 0.54;
      if (ribbon) {
        z += 0.005;
        c = abs(x) > 0.108 ? 0xffd157 : GOLD;
        k = 1.09 + 0.25 * cos(x * 33) + 0.11 * cos(y * 19);
      }
      if (border) {
        c = CREAM;
        k = 1.42;
      }
      if (b.rand() < 0.02) {
        c = ribbon ? 0xfffce1 : 0xffb276;
        k = 1.6;
      }
      b.dot(x * cos(a) + z * sin(a), y, z * cos(a) - x * sin(a), c, k, 1.04, tag);
    });
  }

  walls(0.46, 0.66, -0.8, 0.24, false);
  b.fill(0.028, () => b.dot(b.j() * 1.32, -0.8, b.j() * 1.32, WINE, 0.72, 1.0, 0));

  // Detachable Lid + Bow (partTag = 1)
  b.partTag = 1;
  walls(0.145, 0.71, 0.22, 0.45, true);
  b.fill(0.122, () => {
    const x = b.j() * 1.42;
    const z = b.j() * 1.42;
    const m = min(abs(x), abs(z));
    const edge = max(abs(x), abs(z)) > 0.695;
    b.dot(
      x,
      m < 0.135 ? 0.46 : 0.45,
      z,
      edge ? CREAM : m < 0.134 ? GOLD : RED,
      m < 0.134 ? 1.32 : 1.09,
      1.0,
      1
    );
  });

  for (const dir of [-1, 1]) {
    b.fill(0.074, () => {
      const t = b.rand() * TAU;
      const w = b.j() * 2;
      const a = (1 - cos(t)) / 2;
      const x = dir * (0.025 + 0.56 * a + 0.03 * w * sin(t));
      const y = 0.5 + 0.26 * a + 0.175 * sin(t) + 0.05 * w * cos(t) + 0.014 * w * w;
      const z = w * 0.12 + 0.064 * sin(t) + 0.084 * dir * a;
      const k = 0.98 + 0.32 * cos(t - 0.3) + 0.18 * sin(3 * t) + 0.18 * sin(w * 4);
      b.dot(x, y, z, abs(w) > 0.87 ? CREAM : GOLD, k * 1.14, 1.07, 1);
    });
    b.fill(0.03, () => {
      const w = b.j() * 2;
      const t = b.rand();
      const x = dir * (0.04 + t * 0.44 + 0.07 * w);
      const z = 0.08 + t * 0.46 - 0.075 * w + 0.052 * abs(w) * t;
      b.dot(
        x,
        0.48 + 0.072 * sin(t * 4.2) + 0.045 * t + 0.014 * w * w,
        z,
        abs(w) > 0.83 ? CREAM : GOLD,
        1.18 + 0.2 * sin(w * 3 + t * 5),
        1.0,
        1
      );
    });
  }
  b.ball(0.04, 0, 0.54, 0.08, 0.13, 0.11, 0.14, GOLD, 1.4);
  b.fillRemaining(() => b.dot(b.j() * 0.05, 0.54, 0.08, CREAM, 1.2, 0.9, 1));
  return b.shuffle();
}

/**
 * Scene 7: 100% Pure-Particle 3D Christmas Tree!
 * Shaped dynamically around `rowRadii` (normalized tree-space half-widths from top row to bottom row).
 * Includes tiered scalloped pine boughs, spiral golden fairy-light garland, 3D ruby ornaments,
 * particle trunk + snow drift, resting particle Snowman, and glowing crimson particle blush clouds!
 */
export function createParticleTree(count, rowRadii) {
  const b = new CloudBuilder(count, 707);
  const radii = rowRadii && rowRadii.length ? rowRadii : [0.22, 0.45, 0.72, 0.95];
  const topY = 0.92;
  const bottomY = -0.82;
  const spanY = topY - bottomY;

  const sampleRadius = (hFromBottom) => {
    const hFromTop = 1 - clamp01(hFromBottom);
    const idxF = hFromTop * max(1, radii.length - 1);
    const i0 = min(radii.length - 1, floor(idxF));
    const i1 = min(radii.length - 1, i0 + 1);
    const f = idxF - i0;
    const textR = radii[i0] * (1 - f) + radii[i1] * f;
    // Tiered pine bough scallop wave for unmistakable evergreen silhouette
    const tierCount = max(7, radii.length);
    const tierFrac = (hFromTop * tierCount) % 1;
    const boughFlare = 0.86 + 0.22 * tierFrac;
    const minCone = 0.1 + hFromTop * 0.78;
    return min(1.08, max(textR, minCone) * boughFlare);
  };

  // 1. Lush layered pine-needle 3D particle boughs (63%)
  b.fill(0.63, () => {
    const hFromBottom = pow(b.rand(), 0.78);
    const maxR = sampleRadius(hFromBottom);
    const angle = b.rand() * TAU;
    const shell = 0.32 + 0.68 * pow(b.rand(), 0.42);
    const r = maxR * shell;
    const y = bottomY + hFromBottom * spanY + b.j() * 0.055;
    const x = cos(angle) * r;
    const z = sin(angle) * r * 0.72;
    const frosted = shell > 0.9 && b.rand() < 0.24;
    const greens = [0x094d3f, 0x0f6e56, 0x1a8f6a, 0x32b584, 0x0b3e37];
    const hex = frosted ? 0xaef0e2 : greens[floor(b.rand() * greens.length)];
    const light = (0.72 + 0.42 * shell + 0.2 * (z / max(0.2, maxR))) * (frosted ? 1.15 : 1.0);
    b.dot(x, y, z, hex, light, frosted ? 0.95 : 1.04, 0, hFromBottom);
  });

  // 2. Spiraling golden fairy-light garland & sparkling warm bokeh lights (15%)
  b.fill(0.15, () => {
    const hFromBottom = b.rand();
    const turns = 6.5;
    const baseAngle = hFromBottom * turns * TAU;
    const isGarland = b.rand() < 0.65;
    const angle = isGarland ? baseAngle + b.j() * 0.24 : b.rand() * TAU;
    const r = sampleRadius(hFromBottom) * (0.94 + b.rand() * 0.1);
    const y = bottomY + hFromBottom * spanY + b.j() * 0.03;
    b.dot(
      cos(angle) * r,
      y,
      sin(angle) * r * 0.76 + 0.05,
      b.rand() < 0.45 ? CREAM : GOLD,
      1.52,
      1.22,
      0,
      hFromBottom
    );
  });

  // 3. Ruby-red 3D particle ornaments perched around pine boughs (6%)
  const ornamentCount = 24;
  for (let i = 0; i < ornamentCount; i++) {
    const hFromBottom = 0.08 + (i / ornamentCount) * 0.84;
    const angle = i * 2.39996; // golden angle spread
    const r = sampleRadius(hFromBottom) * 0.95;
    const ox = cos(angle) * r;
    const oy = bottomY + hFromBottom * spanY;
    const oz = sin(angle) * r * 0.72 + 0.06;
    b.heightIdx = hFromBottom;
    b.ball(0.06 / ornamentCount, ox, oy, oz, 0.055, 0.055, 0.055, RED, 1.32);
  }

  // 4. Warm brown trunk + glowing snow drift at the base (5%)
  b.fill(0.025, () => {
    const a = b.rand() * TAU;
    const r = sqrt(b.rand()) * 0.11;
    b.dot(cos(a) * r, bottomY - 0.02 - b.rand() * 0.26, sin(a) * r * 0.8, 0x7c4824, 0.92, 1.0, 0, 0.02);
  });
  b.fill(0.025, () => {
    const a = b.rand() * TAU;
    const r = sqrt(b.rand()) * 0.88;
    b.dot(cos(a) * r, bottomY - 0.26 + b.j() * 0.06, sin(a) * r * 0.42, 0xd8f3ff, 1.15, 0.92, 0, 0.01);
  });

  // 5. Two glowing crimson particle blush cheeks flanking mid-tree (3%)
  const midR = sampleRadius(0.48);
  b.fill(0.03, () => {
    const side = b.rand() < 0.5 ? -1 : 1;
    const strokeIdx = floor(b.rand() * 3) - 1; // -1, 0, 1 for ///
    const t = b.j();
    const bx = side * (midR + 0.16) + strokeIdx * 0.055 + t * 0.045 + b.j() * 0.022;
    const by = bottomY + 0.48 * spanY + t * 0.11 + b.j() * 0.022;
    b.dot(bx, by, 0.24 + b.j() * 0.05, 0xff5462, 1.42, 1.12, 4, 0.48);
  });

  // 6. Detailed 3D Particle Snowman standing beside the base (remaining ~8%)
  const smCount = b.count - b.cursor;
  if (smCount > 40) {
    const smB = new CloudBuilder(smCount, 709);
    appendSnowman(smB, -0.78, bottomY - 0.08, 0.25, 0.34, 0.05);
    smB.fillRemaining(() => smB.dot(-0.78, bottomY - 0.08, 0.25, WHITE, 1.0, 0.8, 0, 0.05));
    b.data.set(smB.data, b.cursor * POINT_STRIDE);
    b.cursor = b.count;
  }

  return b.shuffle();
}

/**
 * Generates 9 miniature pure-particle icons (3 stars, 3 hearts, 3 gift boxes) + luminous trails
 * for the 2 tilted crossed orbital rings around the 3D Particle Tree.
 * Packs 10 floats per point:
 *   [0..2] local (lx, ly, lz)
 *   [3..5] r, g, b
 *   [6] size
 *   [7] planeDir (+1 or -1)
 *   [8] baseAngle (0..TAU)
 *   [9] packed (trailLag in frac, period/radius derived in shader)
 */
export function createOrbitIconParticles(count) {
  const data = new Float32Array(count * POINT_STRIDE);
  const rand = randomSequence(909);
  const iconCount = 9;
  const perIcon = floor(count / iconCount);

  for (let idx = 0; idx < iconCount; idx++) {
    const ring = idx % 2;
    const planeDir = ring ? 1 : -1;
    const baseAngle = (floor(idx / 2) / (ring ? 4 : 5)) * TAU + ring;
    const kind = idx % 3; // 0: star, 1: heart, 2: gift
    const start = idx * perIcon;
    const end = idx === iconCount - 1 ? count : start + perIcon;

    for (let i = start; i < end; i++) {
      const f = (i - start) / max(1, end - start);
      const isTrail = f > 0.72;
      const trailLag = isTrail ? 0.08 + rand() * 0.36 : 0.0;

      let lx = 0,
        ly = 0,
        lz = 0;
      let hex = GOLD;

      if (isTrail) {
        lx = (rand() - 0.5) * 0.035;
        ly = (rand() - 0.5) * 0.035;
        hex = CREAM;
      } else if (kind === 0) {
        // Mini 5-point particle star
        const k = floor(rand() * 10);
        const a = (k * TAU) / 10;
        const bAng = a + TAU / 10;
        const m = k % 2 ? 0.44 : 1;
        const t = rand();
        const q = sqrt(rand()) * 0.11;
        lx = q * ((1 - t) * m * sin(a) + t * (1.44 - m) * sin(bAng));
        ly = q * ((1 - t) * m * cos(a) + t * (1.44 - m) * cos(bAng));
        hex = rand() < 0.3 ? CREAM : GOLD;
      } else if (kind === 1) {
        // Mini particle heart
        const u = rand() * TAU;
        const q = 0.0062 * pow(rand(), 0.45);
        lx = 16 * pow(sin(u), 3) * q;
        ly = (13 * cos(u) - 5 * cos(2 * u) - 2 * cos(3 * u)) * q;
        hex = rand() < 0.25 ? 0xffb3c1 : RED;
      } else {
        // Mini particle gift box
        lx = (rand() - 0.5) * 0.16;
        ly = (rand() - 0.5) * 0.16;
        const ribbon = abs(lx) < 0.024 || abs(ly) < 0.024;
        hex = ribbon ? GOLD : RED;
      }

      const off = i * POINT_STRIDE;
      const light = (isTrail ? 1.15 : 1.35) / 255;
      data[off] = lx;
      data[off + 1] = ly;
      data[off + 2] = lz;
      data[off + 3] = ((hex >> 16) & 255) * light;
      data[off + 4] = ((hex >> 8) & 255) * light;
      data[off + 5] = (hex & 255) * light;
      data[off + 6] = isTrail ? 0.65 + rand() * 0.55 : 1.0 + rand() * 0.55;
      data[off + 7] = planeDir;
      data[off + 8] = baseAngle;
      data[off + 9] = trailLag;
    }
  }
  return data;
}

function clamp01(v) {
  return max(0, min(1, v));
}
