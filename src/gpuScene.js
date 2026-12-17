// Động cơ hạt 3D WebGL gọn nhẹ, chạy mượt 60 FPS với chế độ pha trộn nửa cộng sáng nửa phủ
// (rực rỡ trên nền tối mà vẫn rõ nét trên áo sáng màu qua camera), hỗ trợ ma trận xoay 3D bám đầu.
import {
  STRIDE,
  createBeardAndBlush,
  createCrescentMoon,
  createCrown,
  createDust,
  createGiftBox,
  createHeart,
  createPinkBow,
  createReindeerSleigh,
  createSantaHat,
  createSnowGlobe,
  createSnowman,
  createStar,
  createWreath,
} from './particleShapes.js';

const IDENT_FRAME = { ex: [1, 0, 0], ey: [0, 1, 0], ez: [0, 0, 1] };

// Tính ma trận xoay 3x3 (column-major cho WebGL) từ khung đầu (ex, ey, ez) và góc xoay riêng (rx, ry)
function buildRotMat3({ frame = IDENT_FRAME, rx = 0, ry = 0, rz = 0 }) {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  // R = Rz * Rx * Ry
  const r00 = cz * cy - sz * sx * sy, r01 = -sz * cx, r02 = cz * sy + sz * sx * cy;
  const r10 = sz * cy + cz * sx * sy, r11 = cz * cx, r12 = sz * sy - cz * sx * cy;
  const r20 = -cx * sy,               r21 = sx,       r22 = cx * cy;

  const { ex, ey, ez } = frame;
  // Nhân [ex, ey, ez] * R (column-major: cột 0, cột 1, cột 2)
  const mul = (c0, c1, c2) => [
    ex[0] * c0 + ey[0] * c1 + ez[0] * c2,
    ex[1] * c0 + ey[1] * c1 + ez[1] * c2,
    ex[2] * c0 + ey[2] * c1 + ez[2] * c2,
  ];
  const col0 = mul(r00, r10, r20);
  const col1 = mul(r01, r11, r21);
  const col2 = mul(r02, r12, r22);
  return new Float32Array([...col0, ...col1, ...col2]);
}

const MORPH_VERT = `
attribute vec3 aPosA;
attribute vec3 aNormA;
attribute vec3 aColA;
attribute float aSizeA;

attribute vec3 aPosB;
attribute vec3 aNormB;
attribute vec3 aColB;
attribute float aSizeB;
attribute float aTag;
attribute float aSeed;

uniform vec2 uView;
uniform float uDpr;
uniform vec3 uAtA;        // x, y, scale
uniform vec3 uAtB;
uniform mat3 uRotA;
uniform mat3 uRotB;
uniform float uTime;
uniform float uMorph;     // 0..1 (~0.7s)
uniform float uSpread;
uniform float uPointSize;
uniform float uAlpha;
uniform float uGiftOpen;  // 0..1 (nắp xoay quanh cạnh sau)
uniform float uHeartBeat; // 0..1
uniform float uShake;     // 0..2 (lắc quả cầu tuyết)
uniform float uBurst;     // 0..1 (lóe khi chạm ngọn cây)

varying vec4 vColor;

float easeCubic(float t) {
  return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
}

vec4 place(vec3 p, vec3 n, mat3 rot, vec3 at, float isTarget) {
  // Tuyết bên trong quả cầu tuyết phản ứng với cường độ lắc uShake (tag == 4)
  if (isTarget > 0.5 && aTag > 3.5 && aTag < 4.5) {
    float speed = 0.2 + uShake * 1.45;
    float swirl = uShake * 0.42;
    p.y = mod(p.y + 0.96 + uTime * speed + aSeed * 1.6, 1.48) - 0.88;
    float lim = sqrt(max(0.02, 0.74 - (p.y + 0.06) * (p.y + 0.06)));
    p.x = clamp(p.x + sin(uTime * (1.8 + uShake * 5.0) + aSeed * 19.0) * (0.06 + swirl), -lim, lim);
    p.z = clamp(p.z + cos(uTime * (1.5 + uShake * 4.5) + aSeed * 13.0) * (0.05 + swirl * 0.6), -lim, lim);
  }

  // Nắp hộp quà xoay mở quanh cạnh sau (tag == 1, bản lề tại y = -0.26, z = -0.74)
  if (isTarget > 0.5 && aTag > 0.5 && aTag < 1.5 && uGiftOpen > 0.001) {
    float ang = uGiftOpen * 1.95;
    float c = cos(ang);
    float s = sin(ang);
    float dy = p.y + 0.26;
    float dz = p.z + 0.74;
    p.y = -0.26 + dy * c - dz * s;
    p.z = -0.74 + dy * s + dz * c;
    n = vec3(n.x, n.y * c - n.z * s, n.y * s + n.z * c);
  }

  // Nhịp đập trái tim (tag == 3)
  if (isTarget > 0.5 && aTag > 2.5 && aTag < 3.5 && uHeartBeat > 0.001) {
    p *= (1.0 + uHeartBeat * 0.16);
  }

  // Nổ nhẹ khi đồ đội đầu chạm đỉnh cây
  if (uBurst > 0.001) {
    p += vec3(cos(aSeed * 31.0), sin(aSeed * 23.0), sin(aSeed * 17.0)) * uBurst * 0.3;
  }

  p = rot * p;
  n = rot * n;
  float k = 1.0 / max(0.35, 1.0 - p.z * 0.16);
  bool isGlass = (aTag > 1.5 && aTag < 2.5);
  float a = isGlass
    ? 0.08 + 0.94 * pow(1.0 - min(1.0, abs(n.z)), 1.9)
    : mix(0.16, 1.0, smoothstep(-0.18, 0.12, n.z));
  if (aTag > 0.5 && aTag < 1.5) a = max(a, 0.82 * uGiftOpen);
  if (aTag > 4.5) a = max(a, 0.85); // râu & má hồng luôn rõ
  return vec4(at.xy + p.xy * at.z * k, a, k);
}

void main() {
  if (uAlpha <= 0.005) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vColor = vec4(0.0);
    return;
  }

  float u = clamp((uMorph - aSeed * 0.32) / 0.68, 0.0, 1.0);
  float e = easeCubic(u);
  float mid = sin(3.14159265 * u);

  vec4 A = place(aPosA, aNormA, uRotA, uAtA, 0.0);
  vec4 B = place(aPosB, aNormB, uRotB, uAtB, 1.0);
  vec4 P = mix(A, B, e);

  float ang = aSeed * 25.1327 + uTime * 2.4;
  vec2 xy = P.xy + vec2(cos(ang), sin(ang * 0.85)) * mid * uSpread;

  vec2 ndc = vec2(xy.x * 2.0 / uView.x - 1.0, 1.0 - xy.y * 2.0 / uView.y);
  gl_Position = vec4(ndc, 0.0, 1.0);

  float sz = mix(aSizeA, aSizeB, e);
  float tw = 0.82 + 0.18 * sin(uTime * 3.4 + aSeed * 43.0);
  float sparkle = sin(uTime * 4.2 + aSeed * 131.0);
  float glint = sparkle > 0.955 ? (sparkle - 0.955) * 18.0 : 0.0;

  gl_PointSize = clamp(uPointSize * sz * P.w * (1.0 + mid * 0.22 + glint * 0.35) * uDpr, 1.2, 26.0);

  vec3 col = mix(aColA, aColB, e);
  col = mix(col, vec3(1.0, 0.97, 0.9), mid * 0.58) + vec3(0.42, 0.36, 0.24) * glint;
  float alpha = min(1.0, P.z * tw + mid * 0.12) * uAlpha;
  vColor = vec4(col, alpha);
}
`;

// Hybrid semi-additive shader: rực trên nền tối, vẫn rõ nét trên nền camera sáng / áo trắng!
const HYBRID_FRAG = `
precision mediump float;
varying vec4 vColor;

void main() {
  if (vColor.a <= 0.01) discard;
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float a = smoothstep(1.0, 0.12, d) * 0.45 + smoothstep(0.52, 0.16, d);
  a = min(a, 1.0) * vColor.a;
  if (a < 0.01) discard;
  vec3 c = mix(vColor.rgb, vec3(1.0), smoothstep(0.36, 0.0, d) * 0.42);
  gl_FragColor = vec4(c * a, a * 0.8);
}
`;

// Chương trình vẽ đốm sáng 2D động (tuyết rơi, vệt ngón tay vuốt, pháo bụi hộp quà, tia lấp lánh)
const SPARK_VERT = `
attribute vec2 aPos;
attribute vec3 aColor;
attribute float aAlpha;
attribute float aSize;
attribute float aType;

uniform vec2 uView;
uniform float uDpr;

varying vec3 vColor;
varying float vAlpha;
varying float vType;

void main() {
  vec2 ndc = vec2(aPos.x * 2.0 / uView.x - 1.0, 1.0 - aPos.y * 2.0 / uView.y);
  gl_Position = vec4(ndc, 0.0, 1.0);
  gl_PointSize = clamp(aSize * uDpr, 1.0, 56.0);
  vColor = aColor;
  vAlpha = aAlpha;
  vType = aType;
}
`;

const SPARK_FRAG = `
precision mediump float;
varying vec3 vColor;
varying float vAlpha;
varying float vType;

void main() {
  if (vAlpha <= 0.005) discard;
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(uv, uv);
  if (r2 > 1.0) discard;
  float a;
  vec3 c;
  if (vType < 0.5) {
    float halo = exp(-r2 * 4.5);
    float core = smoothstep(0.32, 0.0, sqrt(r2));
    a = clamp(halo * 0.82 + core * 0.62, 0.0, 1.0) * vAlpha;
    c = mix(vColor, vec3(1.0, 0.99, 0.95), core * 0.65);
  } else {
    vec2 k = abs(uv);
    float star = clamp(exp(-k.y * 10.0) * exp(-k.x * 2.5) + exp(-k.x * 10.0) * exp(-k.y * 2.5), 0.0, 1.0);
    float halo = exp(-r2 * 5.0) * 0.42;
    a = clamp(star + halo, 0.0, 1.0) * vAlpha;
    c = mix(vColor, vec3(1.0, 0.99, 0.9), star * 0.78);
  }
  gl_FragColor = vec4(c * a, a * 0.76);
}
`;

const SPARK_STRIDE = 8;
const MAX_SPARKS = 3200;

function compileProgram(gl, vsSrc, fsSrc) {
  const prog = gl.createProgram();
  const build = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || 'Shader error');
    }
    gl.attachShader(prog, sh);
    return sh;
  };
  const vs = build(gl.VERTEX_SHADER, vsSrc);
  const fs = build(gl.FRAGMENT_SHADER, fsSrc);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || 'Program link error');
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  return prog;
}

export class GpuScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.available = false;
    this.w = 1;
    this.h = 1;
    this.dpr = 1;
    this.dprCap = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ? 1.25 : 1.5;

    const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    // Cân bằng độ dày đẹp của noel-1 và độ mượt 60 FPS ổn định
    this.mainCount = mobile ? 7500 : 12000;
    this.hatCount = mobile ? 2400 : 3600;
    this.miniCount = mobile ? 850 : 1350;
    this.beardCount = mobile ? 2000 : 3000;

    this.sparkCount = 0;
    this.sparkData = new Float32Array(MAX_SPARKS * SPARK_STRIDE);

    this.mainModels = new Map();
    this.hatModels = new Map();
    this.staticBuffers = new Map();
    this.activeMain = null;
    this.activeHat = null;
    this.drawnParticles = 0;

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });
    if (!gl) return;

    try {
      this.gl = gl;
      this.initMorph(gl);
      this.initSparks(gl);

      const alloc = (buf, count) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(count * STRIDE), gl.DYNAMIC_DRAW);
      };
      alloc(this.mainBufA, this.mainCount);
      alloc(this.mainBufB, this.mainCount);
      alloc(this.hatBufA, this.hatCount);
      alloc(this.hatBufB, this.hatCount);

      gl.clearColor(0, 0, 0, 0);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      // Hybrid premultiplied semi-additive blend
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      this.available = true;
      this.resize();
      new ResizeObserver(() => this.resize()).observe(canvas);
    } catch (e) {
      console.warn('GpuScene init failed:', e);
      this.available = false;
    }
  }

  initMorph(gl) {
    const p = compileProgram(gl, MORPH_VERT, HYBRID_FRAG);
    this.morphProg = p;
    this.mainBufA = gl.createBuffer();
    this.mainBufB = gl.createBuffer();
    this.hatBufA = gl.createBuffer();
    this.hatBufB = gl.createBuffer();
    this.mLoc = {
      aPosA: gl.getAttribLocation(p, 'aPosA'),
      aNormA: gl.getAttribLocation(p, 'aNormA'),
      aColA: gl.getAttribLocation(p, 'aColA'),
      aSizeA: gl.getAttribLocation(p, 'aSizeA'),
      aPosB: gl.getAttribLocation(p, 'aPosB'),
      aNormB: gl.getAttribLocation(p, 'aNormB'),
      aColB: gl.getAttribLocation(p, 'aColB'),
      aSizeB: gl.getAttribLocation(p, 'aSizeB'),
      aTag: gl.getAttribLocation(p, 'aTag'),
      aSeed: gl.getAttribLocation(p, 'aSeed'),
      uView: gl.getUniformLocation(p, 'uView'),
      uDpr: gl.getUniformLocation(p, 'uDpr'),
      uAtA: gl.getUniformLocation(p, 'uAtA'),
      uAtB: gl.getUniformLocation(p, 'uAtB'),
      uRotA: gl.getUniformLocation(p, 'uRotA'),
      uRotB: gl.getUniformLocation(p, 'uRotB'),
      uTime: gl.getUniformLocation(p, 'uTime'),
      uMorph: gl.getUniformLocation(p, 'uMorph'),
      uSpread: gl.getUniformLocation(p, 'uSpread'),
      uPointSize: gl.getUniformLocation(p, 'uPointSize'),
      uAlpha: gl.getUniformLocation(p, 'uAlpha'),
      uGiftOpen: gl.getUniformLocation(p, 'uGiftOpen'),
      uHeartBeat: gl.getUniformLocation(p, 'uHeartBeat'),
      uShake: gl.getUniformLocation(p, 'uShake'),
      uBurst: gl.getUniformLocation(p, 'uBurst'),
    };
  }

  initSparks(gl) {
    const p = compileProgram(gl, SPARK_VERT, SPARK_FRAG);
    this.sparkProg = p;
    this.sparkBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sparkBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.sparkData.byteLength, gl.DYNAMIC_DRAW);
    this.sLoc = {
      aPos: gl.getAttribLocation(p, 'aPos'),
      aColor: gl.getAttribLocation(p, 'aColor'),
      aAlpha: gl.getAttribLocation(p, 'aAlpha'),
      aSize: gl.getAttribLocation(p, 'aSize'),
      aType: gl.getAttribLocation(p, 'aType'),
      uView: gl.getUniformLocation(p, 'uView'),
      uDpr: gl.getUniformLocation(p, 'uDpr'),
    };
  }

  setDprCap(cap) {
    this.dprCap = Math.max(0.85, Math.min(2, cap));
    this.resize();
  }

  resize() {
    if (!this.available) return;
    const w = Math.max(1, this.canvas.clientWidth || innerWidth);
    const h = Math.max(1, this.canvas.clientHeight || innerHeight);
    const dpr = Math.min(this.dprCap, devicePixelRatio || 1, Math.sqrt(2600000 / (w * h)));
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  }

  _buildShape(id, count) {
    switch (id) {
      case 'crown': return createCrown(count);
      case 'wreath': return createWreath(count);
      case 'santa': return createSantaHat(count);
      case 'bow': return createPinkBow(count);
      case 'star': return createStar(count, false);
      case 'starOrange': return createStar(count, true);
      case 'moon': return createCrescentMoon(count);
      case 'snowman': return createSnowman(count);
      case 'globe': return createSnowGlobe(count);
      case 'heart': return createHeart(count);
      case 'beard': return createBeardAndBlush(count);
      case 'gift': return createGiftBox(count);
      case 'sleigh': return createReindeerSleigh(count);
      default: return createDust(count);
    }
  }

  ensureMain(id) {
    if (!this.mainModels.has(id)) this.mainModels.set(id, this._buildShape(id, this.mainCount));
    return this.mainModels.get(id);
  }

  ensureHat(id) {
    if (!this.hatModels.has(id)) this.hatModels.set(id, this._buildShape(id, this.hatCount));
    return this.hatModels.get(id);
  }

  ensureStatic(id, count = this.miniCount) {
    const key = `${id}_${count}`;
    if (this.staticBuffers.has(key)) return this.staticBuffers.get(key);
    const gl = this.gl;
    const data = this._buildShape(id, count);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const entry = { buf, count };
    this.staticBuffers.set(key, entry);
    return entry;
  }

  setHatShape(nextId, fromId = null) {
    if (!this.available) return;
    const gl = this.gl;
    const prevData = fromId ? this.ensureHat(fromId) : this.activeHat ? this.ensureHat(this.activeHat) : this.ensureHat('dust');
    const nextData = this.ensureHat(nextId);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.hatBufA);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, prevData);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.hatBufB);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, nextData);
    this.activeHat = nextId;
  }

  setMainShape(nextId, fromId = null) {
    if (!this.available) return;
    const gl = this.gl;
    const prevData = fromId ? this.ensureMain(fromId) : this.activeMain ? this.ensureMain(this.activeMain) : this.ensureMain('dust');
    const nextData = this.ensureMain(nextId);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.mainBufA);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, prevData);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.mainBufB);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, nextData);
    this.activeMain = nextId;
  }

  beginFrame() {
    this.sparkCount = 0;
    this.drawnParticles = 0;
    if (!this.available) return;
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  pushSpark(x, y, r, g, b, alpha, sizePx, type = 0) {
    if (this.sparkCount >= MAX_SPARKS || alpha <= 0.006 || sizePx <= 0.4) return;
    const i = this.sparkCount++ * SPARK_STRIDE;
    const d = this.sparkData;
    d[i] = x;
    d[i + 1] = y;
    d[i + 2] = r;
    d[i + 3] = g;
    d[i + 4] = b;
    d[i + 5] = alpha;
    d[i + 6] = sizePx;
    d[i + 7] = type;
  }

  _disableAttribs() {
    const gl = this.gl;
    for (let i = 0; i < 10; i++) gl.disableVertexAttribArray(i);
  }

  _drawPair(bufA, bufB, count, opts) {
    if (!this.available || opts.alpha <= 0.01) return;
    const gl = this.gl;
    const L = this.mLoc;
    const bytes = STRIDE * 4;
    this._disableAttribs();
    gl.useProgram(this.morphProg);

    gl.bindBuffer(gl.ARRAY_BUFFER, bufA);
    gl.enableVertexAttribArray(L.aPosA);
    gl.vertexAttribPointer(L.aPosA, 3, gl.FLOAT, false, bytes, 0);
    gl.enableVertexAttribArray(L.aNormA);
    gl.vertexAttribPointer(L.aNormA, 3, gl.FLOAT, false, bytes, 12);
    gl.enableVertexAttribArray(L.aColA);
    gl.vertexAttribPointer(L.aColA, 3, gl.FLOAT, false, bytes, 24);
    gl.enableVertexAttribArray(L.aSizeA);
    gl.vertexAttribPointer(L.aSizeA, 1, gl.FLOAT, false, bytes, 36);

    gl.bindBuffer(gl.ARRAY_BUFFER, bufB);
    gl.enableVertexAttribArray(L.aPosB);
    gl.vertexAttribPointer(L.aPosB, 3, gl.FLOAT, false, bytes, 0);
    gl.enableVertexAttribArray(L.aNormB);
    gl.vertexAttribPointer(L.aNormB, 3, gl.FLOAT, false, bytes, 12);
    gl.enableVertexAttribArray(L.aColB);
    gl.vertexAttribPointer(L.aColB, 3, gl.FLOAT, false, bytes, 24);
    gl.enableVertexAttribArray(L.aSizeB);
    gl.vertexAttribPointer(L.aSizeB, 1, gl.FLOAT, false, bytes, 36);
    gl.enableVertexAttribArray(L.aTag);
    gl.vertexAttribPointer(L.aTag, 1, gl.FLOAT, false, bytes, 40);
    gl.enableVertexAttribArray(L.aSeed);
    gl.vertexAttribPointer(L.aSeed, 1, gl.FLOAT, false, bytes, 44);

    const atB = opts.atB || opts;
    const atA = opts.atA || atB;
    const rotB = buildRotMat3(opts.rotB || opts);
    const rotA = opts.rotA ? buildRotMat3(opts.rotA) : rotB;

    gl.uniform2f(L.uView, this.w, this.h);
    gl.uniform1f(L.uDpr, this.dpr);
    gl.uniform3f(L.uAtA, atA.x, atA.y, atA.scale);
    gl.uniform3f(L.uAtB, atB.x, atB.y, atB.scale);
    gl.uniformMatrix3fv(L.uRotA, false, rotA);
    gl.uniformMatrix3fv(L.uRotB, false, rotB);
    gl.uniform1f(L.uTime, opts.time || 0);
    gl.uniform1f(L.uMorph, opts.morph ?? 1);
    gl.uniform1f(L.uSpread, opts.spread || 0);
    gl.uniform1f(L.uPointSize, opts.pointSize || Math.max(4.4, atB.scale * 0.068));
    gl.uniform1f(L.uAlpha, opts.alpha ?? 1);
    gl.uniform1f(L.uGiftOpen, opts.giftOpen || 0);
    gl.uniform1f(L.uHeartBeat, opts.heartBeat || 0);
    gl.uniform1f(L.uShake, opts.shake || 0);
    gl.uniform1f(L.uBurst, opts.burst || 0);

    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS, 0, count);
    this.drawnParticles += count;
  }

  drawHat(opts) {
    if (!this.activeHat) return;
    this._drawPair(this.hatBufA, this.hatBufB, this.hatCount, opts);
  }

  drawMain(opts) {
    if (!this.activeMain) return;
    this._drawPair(this.mainBufA, this.mainBufB, this.mainCount, opts);
  }

  drawStatic(id, opts, count = this.miniCount) {
    if (!this.available || opts.alpha <= 0.01) return;
    const entry = this.ensureStatic(id, count);
    this._drawPair(entry.buf, entry.buf, entry.count, { ...opts, morph: 1, spread: 0 });
  }

  flushSparks() {
    if (!this.available || this.sparkCount === 0) return;
    const gl = this.gl;
    const L = this.sLoc;
    this._disableAttribs();
    gl.useProgram(this.sparkProg);

    const bytes = SPARK_STRIDE * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sparkBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.sparkData.subarray(0, this.sparkCount * SPARK_STRIDE));

    gl.enableVertexAttribArray(L.aPos);
    gl.vertexAttribPointer(L.aPos, 2, gl.FLOAT, false, bytes, 0);
    gl.enableVertexAttribArray(L.aColor);
    gl.vertexAttribPointer(L.aColor, 3, gl.FLOAT, false, bytes, 8);
    gl.enableVertexAttribArray(L.aAlpha);
    gl.vertexAttribPointer(L.aAlpha, 1, gl.FLOAT, false, bytes, 20);
    gl.enableVertexAttribArray(L.aSize);
    gl.vertexAttribPointer(L.aSize, 1, gl.FLOAT, false, bytes, 24);
    gl.enableVertexAttribArray(L.aType);
    gl.vertexAttribPointer(L.aType, 1, gl.FLOAT, false, bytes, 28);

    gl.uniform2f(L.uView, this.w, this.h);
    gl.uniform1f(L.uDpr, this.dpr);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS, 0, this.sparkCount);
    this.drawnParticles += this.sparkCount;
  }

  get activeParticleCount() {
    return this.drawnParticles;
  }
}
