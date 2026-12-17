import {
  POINT_STRIDE,
  createGiftBox,
  createHeart,
  createOrbitIconParticles,
  createParticleTree,
  createSnowGlobe,
  createSnowman,
  createStar,
  createWreathCrown,
} from './particleShapes.js';

// --- PROGRAM A: 3D Morphing Particle Sculptures + Video #1 Wreath-Crown ---
const MORPH_VERT = `
attribute vec3 aStartPos;
attribute vec3 aStartColor;
attribute float aStartSize;
attribute vec3 aTargetPos;
attribute vec3 aTargetColor;
attribute float aTargetSize;
attribute float aPartTag;
attribute float aHeightIdx;
attribute float aSeed;

uniform vec2 uView;
uniform float uDpr;
uniform vec2 uCenter;
uniform float uUnit;
uniform vec3 uAngles;      // x=yaw, y=pitch, z=roll
uniform float uTime;
uniform float uMorph;      // 0..1
uniform float uGiftOpen;   // 0..1
uniform float uHeartBeat;  // 0..1
uniform float uTreeGrow;   // 0..1
uniform float uAlpha;      // 0..1
uniform float uDiameter;
uniform float uPass;       // 0 = solid depth-tested, 1 = fresnel glass shell (partTag == 2)
uniform float uBurst;      // 0..1 radial flash burst on crown landing

varying vec3 vColor;
varying float vAlpha;
varying float vIsGlow;

float easeCubic(float t) {
  return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
}

void main() {
  bool isGlass = (aPartTag > 1.5 && aPartTag < 2.5);
  if ((uPass < 0.5 && isGlass) || (uPass > 0.5 && !isGlass)) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vAlpha = 0.0;
    vColor = vec3(0.0);
    vIsGlow = 0.0;
    return;
  }

  float stagger = aSeed * 0.3;
  float localT = clamp((uMorph - stagger) / 0.7, 0.0, 1.0);
  float m = easeCubic(localT);
  float arc = sin(localT * 3.14159265);

  vec3 pos = mix(aStartPos, aTargetPos, m);
  vec3 col = mix(aStartColor, aTargetColor, m);
  float sz = mix(aStartSize, aTargetSize, m);

  // Mid-flight organic vortex cloud spread + golden-white flash
  if (arc > 0.001) {
    float sw = aSeed * 18.8495 + uTime * 2.1;
    pos.x += cos(sw) * 0.44 * arc;
    pos.y += (sin(sw * 0.7) * 0.36 + 0.12) * arc;
    pos.z += sin(sw) * 0.38 * arc;
    col = mix(col, vec3(1.0, 0.96, 0.86), arc * 0.56);
  }

  // Detachable Gift Box lid (partTag == 1) tilts & lifts open
  if (uGiftOpen > 0.001) {
    if (aPartTag > 0.5 && aPartTag < 1.5) {
      float ls = sin(uGiftOpen * 0.25);
      float lc = cos(uGiftOpen * 0.25);
      float dx = pos.x * lc - pos.y * ls;
      pos.y = pos.x * ls + pos.y * lc + uGiftOpen * 0.68;
      pos.x = dx - uGiftOpen * 0.06;
    }
    pos.y -= uGiftOpen * 0.24;
  }

  // Heartbeat double-pulse (partTag == 3)
  if (aPartTag > 2.5 && aPartTag < 3.5 && uHeartBeat > 0.001) {
    pos *= (1.0 + uHeartBeat * 0.12);
  }

  // Crown landing starburst expansion
  if (uBurst > 0.001) {
    pos += vec3(cos(aSeed * 31.0), sin(aSeed * 23.0), sin(aSeed * 17.0)) * uBurst * 0.36;
  }

  // Spiral bottom-to-top tree growth
  float reveal = 1.0;
  if (uTreeGrow < 0.999) {
    reveal = smoothstep(aHeightIdx - 0.045, aHeightIdx + 0.035, uTreeGrow);
    float frontier = exp(-pow((aHeightIdx - uTreeGrow) / 0.055, 2.0));
    float twist = (1.0 - reveal) * 2.6;
    float ct = cos(twist);
    float st = sin(twist);
    pos.xz = vec2(pos.x * ct - pos.z * st, pos.x * st + pos.z * ct);
    pos.y -= (1.0 - reveal) * 0.22;
    col = mix(col, vec3(1.0, 0.9, 0.56), frontier * 0.85);
    sz *= (0.45 + 0.55 * reveal + frontier * 0.55);
  }

  // Subtle breathing shimmer & glints
  float sparkle = sin(uTime * 3.6 + aSeed * 139.0);
  float glint = sparkle > 0.955 ? (sparkle - 0.955) * 24.0 : 0.0;
  float lamp = 0.94 + 0.09 * sparkle + glint;
  col = col * lamp + vec3(0.55, 0.44, 0.3) * glint;

  // 3D rotation (yaw, pitch, roll) & perspective projection matching code Noel.zip
  float cy = cos(uAngles.x), sy = sin(uAngles.x);
  float cp = cos(uAngles.y), sp = sin(uAngles.y);
  float cr = cos(uAngles.z), sr = sin(uAngles.z);

  float xp = cy * pos.x + sy * pos.z;
  float zp = cy * pos.z - sy * pos.x;
  float yp = cp * pos.y - sp * zp;
  float depth = cp * zp + sp * pos.y;

  float persp = 6.0 / max(1.5, 6.0 - depth);
  float k1 = persp * uUnit;
  float sx = uCenter.x + (cr * xp - sr * yp) * k1;
  float sy2 = uCenter.y - (sr * xp + cr * yp) * k1;

  vec2 ndc = vec2(sx * 2.0 / uView.x - 1.0, 1.0 - sy2 * 2.0 / uView.y);
  gl_Position = vec4(ndc, clamp(-depth * 0.26, -0.98, 0.98), 1.0);

  float alpha = uAlpha * reveal;
  if (isGlass) {
    vec3 n = normalize(vec3(xp, yp, depth) - vec3(0.0, 0.02, 0.0));
    float fresnel = pow(1.0 - abs(n.z), 2.15);
    alpha *= (0.055 + 0.92 * fresnel);
    sz *= (0.6 + 0.85 * fresnel);
    vIsGlow = 1.0;
  } else if (aPartTag > 3.5) {
    // Blush cloud particles render softly glowing
    alpha *= 0.82;
    vIsGlow = 1.0;
  } else {
    vIsGlow = 0.0;
  }

  vColor = col;
  vAlpha = alpha;
  gl_PointSize = clamp(uDiameter * uDpr * persp * (sz + glint * 0.55), 1.2, 26.0);
}
`;

const MORPH_FRAG = `
precision mediump float;
varying vec3 vColor;
varying float vAlpha;
varying float vIsGlow;

void main() {
  if (vAlpha <= 0.01) discard;
  vec2 v = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(v, v);
  if (r2 > 1.0) discard;

  if (vIsGlow > 0.5) {
    float halo = exp(-r2 * 4.4);
    gl_FragColor = vec4(vColor, halo * vAlpha);
  } else {
    float shade = 1.19 - r2 * 0.38;
    gl_FragColor = vec4(vColor * shade, vAlpha);
  }
}
`;

// --- PROGRAM B: 9 Pure-Particle Orbiting Mini-Icons on 2 Crossed 3D Rings ---
const ORBIT_VERT = `
attribute vec3 aLocalPos;
attribute vec3 aColor;
attribute float aSize;
attribute float aPlaneDir;
attribute float aBaseAngle;
attribute float aTrailLag;

uniform vec2 uView;
uniform float uDpr;
uniform vec2 uCenter;
uniform float uUnit;
uniform float uTime;
uniform float uSpread;  // 0..1 bloom outward from treetop
uniform float uAlpha;

varying vec3 vColor;
varying float vAlpha;

void main() {
  if (uAlpha <= 0.01 || uSpread <= 0.005) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 0.0;
    vAlpha = 0.0;
    vColor = vec3(0.0);
    return;
  }

  float period = aPlaneDir > 0.0 ? 12.8 : 14.6;
  float ang = aBaseAngle + (uTime - aTrailLag) * (6.2831853 / period) * aPlaneDir;
  float radiusX = 1.08;
  float ox = cos(ang) * radiusX;
  float oz = sin(ang) * 0.72;
  float oy = -0.02 + aPlaneDir * ox * 0.48 + oz * 0.24;

  // Gently rock each mini-icon in XY plane so stars/hearts/gifts always face the viewer clearly
  float rock = sin(uTime * 1.5 + aBaseAngle) * 0.28 * aPlaneDir;
  float cs = cos(rock);
  float sn = sin(rock);
  vec3 lp = vec3(aLocalPos.x * cs - aLocalPos.y * sn, aLocalPos.x * sn + aLocalPos.y * cs, aLocalPos.z) * 1.45;

  vec3 topOrigin = vec3(0.0, 0.96, 0.0);
  vec3 pos = mix(topOrigin, vec3(ox, oy, oz) + lp, uSpread);

  float persp = 6.0 / max(1.5, 6.0 - pos.z);
  float sx = uCenter.x + pos.x * persp * uUnit;
  float sy = uCenter.y - pos.y * persp * uUnit;
  vec2 ndc = vec2(sx * 2.0 / uView.x - 1.0, 1.0 - sy * 2.0 / uView.y);
  gl_Position = vec4(ndc, clamp(-pos.z * 0.26, -0.98, 0.98), 1.0);

  float isTrail = step(0.001, aTrailLag);
  float depthFade = smoothstep(-0.72, 0.72, oz);
  // Gently dim when passing across center front so Coiny text always stays crisp
  float centerSoft = (oz > 0.0 && abs(ox) < 0.56) ? 0.65 : 1.0;

  vColor = aColor;
  vAlpha = uAlpha * uSpread * mix(0.32, 0.96, depthFade) * centerSoft * mix(1.0, 0.45, isTrail);
  gl_PointSize = clamp(2.8 * uDpr * persp * aSize * mix(0.65, 1.15, depthFade) * mix(1.0, 0.65, isTrail), 1.2, 18.0);
}
`;

const ORBIT_FRAG = `
precision mediump float;
varying vec3 vColor;
varying float vAlpha;

void main() {
  if (vAlpha <= 0.008) discard;
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(uv, uv);
  if (r2 > 1.0) discard;
  float glow = exp(-r2 * 4.5);
  float core = smoothstep(0.3, 0.0, sqrt(r2)) * 0.6;
  gl_FragColor = vec4(mix(vColor, vec3(1.0, 0.98, 0.9), core * 0.65), clamp(glow + core, 0.0, 1.0) * vAlpha);
}
`;

// --- PROGRAM C: Dynamic Screen-Space Snow, LED Burst, Fountain Sparks & 4-Point Glints ---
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
  gl_Position = vec4(ndc, -0.95, 1.0);
  gl_PointSize = clamp(aSize * uDpr, 1.0, 64.0);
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
  if (vAlpha <= 0.004) discard;
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(uv, uv);
  if (r2 > 1.0) discard;

  if (vType < 0.5) {
    float halo = exp(-r2 * 4.8);
    float core = smoothstep(0.28, 0.0, sqrt(r2));
    gl_FragColor = vec4(mix(vColor, vec3(1.0, 0.99, 0.94), core * 0.72), clamp(halo * 0.85 + core * 0.65, 0.0, 1.0) * vAlpha);
  } else {
    vec2 a = abs(uv);
    float star = clamp(exp(-a.y * 10.5) * exp(-a.x * 2.6) + exp(-a.x * 10.5) * exp(-a.y * 2.6), 0.0, 1.0);
    float halo = exp(-r2 * 5.2) * 0.45;
    gl_FragColor = vec4(mix(vColor, vec3(1.0, 0.99, 0.9), star * 0.82), clamp(star + halo, 0.0, 1.0) * vAlpha);
  }
}
`;

const SPARK_STRIDE = 8;
const MAX_SPARKS = 4200;

function compileProgram(gl, vsSrc, fsSrc) {
  const prog = gl.createProgram();
  const build = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(sh) || 'Shader compile error');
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

    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    this.mainCount = isMobile ? 16500 : 28000;
    this.crownCount = isMobile ? 3200 : 4800;
    this.orbitCount = isMobile ? 1800 : 2700;

    this.sparkCount = 0;
    this.sparkData = new Float32Array(MAX_SPARKS * SPARK_STRIDE);

    this.models = new Map();
    this.activeModelId = null;

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: true,
      premultipliedAlpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!gl) return;

    try {
      this.gl = gl;
      this.initMorphProgram(gl);
      this.initOrbitProgram(gl);
      this.initSparkProgram(gl);

      // Upload static Video #1 Wreath-Crown & Orbit Mini-Icons once
      const crownData = createWreathCrown(this.crownCount);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.crownBuf);
      gl.bufferData(gl.ARRAY_BUFFER, crownData, gl.STATIC_DRAW);

      const orbitData = createOrbitIconParticles(this.orbitCount);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.orbitBuf);
      gl.bufferData(gl.ARRAY_BUFFER, orbitData, gl.STATIC_DRAW);

      // Pre-allocate Start/Target buffers for Main Morphing Pool
      const empty = new Float32Array(this.mainCount * POINT_STRIDE);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.mainStartBuf);
      gl.bufferData(gl.ARRAY_BUFFER, empty, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.mainTargetBuf);
      gl.bufferData(gl.ARRAY_BUFFER, empty, gl.DYNAMIC_DRAW);

      gl.clearColor(0, 0, 0, 0);
      this.available = true;
      this.resize();
      new ResizeObserver(() => this.resize()).observe(canvas);
    } catch (err) {
      console.warn('GpuScene WebGL init failed:', err);
      this.available = false;
    }
  }

  initMorphProgram(gl) {
    const p = compileProgram(gl, MORPH_VERT, MORPH_FRAG);
    this.morphProg = p;
    this.mainStartBuf = gl.createBuffer();
    this.mainTargetBuf = gl.createBuffer();
    this.crownBuf = gl.createBuffer();

    this.mLoc = {
      aStartPos: gl.getAttribLocation(p, 'aStartPos'),
      aStartColor: gl.getAttribLocation(p, 'aStartColor'),
      aStartSize: gl.getAttribLocation(p, 'aStartSize'),
      aTargetPos: gl.getAttribLocation(p, 'aTargetPos'),
      aTargetColor: gl.getAttribLocation(p, 'aTargetColor'),
      aTargetSize: gl.getAttribLocation(p, 'aTargetSize'),
      aPartTag: gl.getAttribLocation(p, 'aPartTag'),
      aHeightIdx: gl.getAttribLocation(p, 'aHeightIdx'),
      aSeed: gl.getAttribLocation(p, 'aSeed'),

      uView: gl.getUniformLocation(p, 'uView'),
      uDpr: gl.getUniformLocation(p, 'uDpr'),
      uCenter: gl.getUniformLocation(p, 'uCenter'),
      uUnit: gl.getUniformLocation(p, 'uUnit'),
      uAngles: gl.getUniformLocation(p, 'uAngles'),
      uTime: gl.getUniformLocation(p, 'uTime'),
      uMorph: gl.getUniformLocation(p, 'uMorph'),
      uGiftOpen: gl.getUniformLocation(p, 'uGiftOpen'),
      uHeartBeat: gl.getUniformLocation(p, 'uHeartBeat'),
      uTreeGrow: gl.getUniformLocation(p, 'uTreeGrow'),
      uAlpha: gl.getUniformLocation(p, 'uAlpha'),
      uDiameter: gl.getUniformLocation(p, 'uDiameter'),
      uPass: gl.getUniformLocation(p, 'uPass'),
      uBurst: gl.getUniformLocation(p, 'uBurst'),
    };
  }

  initOrbitProgram(gl) {
    const p = compileProgram(gl, ORBIT_VERT, ORBIT_FRAG);
    this.orbitProg = p;
    this.orbitBuf = gl.createBuffer();
    this.oLoc = {
      aLocalPos: gl.getAttribLocation(p, 'aLocalPos'),
      aColor: gl.getAttribLocation(p, 'aColor'),
      aSize: gl.getAttribLocation(p, 'aSize'),
      aPlaneDir: gl.getAttribLocation(p, 'aPlaneDir'),
      aBaseAngle: gl.getAttribLocation(p, 'aBaseAngle'),
      aTrailLag: gl.getAttribLocation(p, 'aTrailLag'),
      uView: gl.getUniformLocation(p, 'uView'),
      uDpr: gl.getUniformLocation(p, 'uDpr'),
      uCenter: gl.getUniformLocation(p, 'uCenter'),
      uUnit: gl.getUniformLocation(p, 'uUnit'),
      uTime: gl.getUniformLocation(p, 'uTime'),
      uSpread: gl.getUniformLocation(p, 'uSpread'),
      uAlpha: gl.getUniformLocation(p, 'uAlpha'),
    };
  }

  initSparkProgram(gl) {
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

  resize() {
    if (!this.available) return;
    const w = Math.max(1, this.canvas.clientWidth);
    const h = Math.max(1, this.canvas.clientHeight);
    const dpr = Math.min(2, devicePixelRatio || 1, Math.sqrt(3500000 / (w * h)));
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  }

  ensureModel(id, rowRadii = null) {
    if (id === 'tree') {
      const data = createParticleTree(this.mainCount, rowRadii);
      this.models.set('tree', data);
      return data;
    }
    if (this.models.has(id)) return this.models.get(id);
    let data;
    switch (id) {
      case 'star':
        data = createStar(this.mainCount);
        break;
      case 'snowman':
        data = createSnowman(this.mainCount);
        break;
      case 'globe':
        data = createSnowGlobe(this.mainCount);
        break;
      case 'heart':
        data = createHeart(this.mainCount);
        break;
      case 'gift':
        data = createGiftBox(this.mainCount);
        break;
      default:
        data = createStar(this.mainCount);
    }
    this.models.set(id, data);
    return data;
  }

  /**
   * Switches the active 3D particle sculpture on GPU (copies previous target -> start for seamless morph).
   */
  setShape(id, rowRadii = null) {
    if (!this.available) return;
    const gl = this.gl;
    const nextData = this.ensureModel(id, rowRadii);
    const prevData =
      this.activeModelId && this.models.has(this.activeModelId)
        ? this.models.get(this.activeModelId)
        : nextData;

    gl.bindBuffer(gl.ARRAY_BUFFER, this.mainStartBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, prevData);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.mainTargetBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, nextData);
    this.activeModelId = id;
  }

  beginFrame() {
    this.sparkCount = 0;
    if (!this.available) return;
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  pushSpark(x, y, r, g, b, alpha, sizePx, type = 0) {
    if (this.sparkCount >= MAX_SPARKS || alpha <= 0.005 || sizePx <= 0.4) return;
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

  bindMorphBuffers(startBuf, targetBuf) {
    const gl = this.gl;
    const L = this.mLoc;
    const stride = POINT_STRIDE * 4;

    gl.bindBuffer(gl.ARRAY_BUFFER, startBuf);
    gl.enableVertexAttribArray(L.aStartPos);
    gl.vertexAttribPointer(L.aStartPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(L.aStartColor);
    gl.vertexAttribPointer(L.aStartColor, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(L.aStartSize);
    gl.vertexAttribPointer(L.aStartSize, 1, gl.FLOAT, false, stride, 24);

    gl.bindBuffer(gl.ARRAY_BUFFER, targetBuf);
    gl.enableVertexAttribArray(L.aTargetPos);
    gl.vertexAttribPointer(L.aTargetPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(L.aTargetColor);
    gl.vertexAttribPointer(L.aTargetColor, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(L.aTargetSize);
    gl.vertexAttribPointer(L.aTargetSize, 1, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(L.aPartTag);
    gl.vertexAttribPointer(L.aPartTag, 1, gl.FLOAT, false, stride, 28);
    gl.enableVertexAttribArray(L.aHeightIdx);
    gl.vertexAttribPointer(L.aHeightIdx, 1, gl.FLOAT, false, stride, 32);
    gl.enableVertexAttribArray(L.aSeed);
    gl.vertexAttribPointer(L.aSeed, 1, gl.FLOAT, false, stride, 36);
  }

  disableAllAttribs() {
    const gl = this.gl;
    for (let i = 0; i < 10; i++) {
      gl.disableVertexAttribArray(i);
    }
  }

  drawMainSculpture(opts) {
    if (!this.available || !this.activeModelId || opts.alpha <= 0.01) return;
    const gl = this.gl;
    const L = this.mLoc;
    this.disableAllAttribs();
    gl.useProgram(this.morphProg);
    this.bindMorphBuffers(this.mainStartBuf, this.mainTargetBuf);

    const viewW = opts.viewW ?? this.w;
    const viewH = opts.viewH ?? this.h;
    const dpr = opts.dpr ?? this.dpr;
    const scaleFactor = this.mainCount < 20000 ? 0.0165 : 0.0122;
    const diameter = Math.min(5.2, Math.max(1.75, opts.unit * scaleFactor));

    gl.uniform2f(L.uView, viewW, viewH);
    gl.uniform1f(L.uDpr, dpr);
    gl.uniform2f(L.uCenter, opts.x, opts.y);
    gl.uniform1f(L.uUnit, opts.unit);
    gl.uniform3f(L.uAngles, opts.yaw || 0, opts.pitch || 0, opts.roll || 0);
    gl.uniform1f(L.uTime, opts.time || 0);
    gl.uniform1f(L.uMorph, opts.morph ?? 1);
    gl.uniform1f(L.uGiftOpen, opts.giftOpen || 0);
    gl.uniform1f(L.uHeartBeat, opts.heartBeat || 0);
    gl.uniform1f(L.uTreeGrow, opts.treeGrow ?? 1);
    gl.uniform1f(L.uAlpha, opts.alpha ?? 1);
    gl.uniform1f(L.uDiameter, diameter);
    gl.uniform1f(L.uBurst, 0);

    // Pass 0: Crisp depth-tested 3D solid particles (Snowman, Gift, Star, Heart, Pine Tree)
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(L.uPass, 0.0);
    gl.drawArrays(gl.POINTS, 0, this.mainCount);

    // Pass 1: Translucent Fresnel glass shell (for Snow Globe only)
    if (this.activeModelId === 'globe') {
      gl.depthMask(false);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.uniform1f(L.uPass, 1.0);
      gl.drawArrays(gl.POINTS, 0, this.mainCount);
      gl.depthMask(true);
    }
  }

  /**
   * Draws Video #1 Wreath-Crown (green pine headband + red flowers + golden star apex)
   * on the user's forehead OR flying onto the treetop!
   */
  drawWreathCrown(opts) {
    if (!this.available || opts.alpha <= 0.01) return;
    const gl = this.gl;
    const L = this.mLoc;
    this.disableAllAttribs();
    gl.useProgram(this.morphProg);
    this.bindMorphBuffers(this.crownBuf, this.crownBuf);

    const viewW = opts.viewW ?? this.w;
    const viewH = opts.viewH ?? this.h;
    const dpr = opts.dpr ?? this.dpr;
    const diameter = Math.min(4.6, Math.max(1.75, opts.unit * 0.02));

    gl.uniform2f(L.uView, viewW, viewH);
    gl.uniform1f(L.uDpr, dpr);
    gl.uniform2f(L.uCenter, opts.x, opts.y);
    gl.uniform1f(L.uUnit, opts.unit);
    gl.uniform3f(L.uAngles, opts.yaw || 0, opts.pitch || 0.08, opts.roll || 0);
    gl.uniform1f(L.uTime, opts.time || 0);
    gl.uniform1f(L.uMorph, opts.morph ?? 1);
    gl.uniform1f(L.uGiftOpen, 0);
    gl.uniform1f(L.uHeartBeat, 0);
    gl.uniform1f(L.uTreeGrow, 1);
    gl.uniform1f(L.uAlpha, opts.alpha ?? 1);
    gl.uniform1f(L.uDiameter, diameter);
    gl.uniform1f(L.uBurst, opts.burst || 0);

    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(L.uPass, 0.0);
    gl.drawArrays(gl.POINTS, 0, this.crownCount);
  }

  drawOrbitIcons(opts) {
    if (!this.available || opts.alpha <= 0.01 || opts.spread <= 0.005) return;
    const gl = this.gl;
    const L = this.oLoc;
    this.disableAllAttribs();
    gl.useProgram(this.orbitProg);

    const stride = POINT_STRIDE * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.orbitBuf);
    gl.enableVertexAttribArray(L.aLocalPos);
    gl.vertexAttribPointer(L.aLocalPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(L.aColor);
    gl.vertexAttribPointer(L.aColor, 3, gl.FLOAT, false, stride, 12);
    gl.enableVertexAttribArray(L.aSize);
    gl.vertexAttribPointer(L.aSize, 1, gl.FLOAT, false, stride, 24);
    gl.enableVertexAttribArray(L.aPlaneDir);
    gl.vertexAttribPointer(L.aPlaneDir, 1, gl.FLOAT, false, stride, 28);
    gl.enableVertexAttribArray(L.aBaseAngle);
    gl.vertexAttribPointer(L.aBaseAngle, 1, gl.FLOAT, false, stride, 32);
    gl.enableVertexAttribArray(L.aTrailLag);
    gl.vertexAttribPointer(L.aTrailLag, 1, gl.FLOAT, false, stride, 36);

    gl.uniform2f(L.uView, opts.viewW ?? this.w, opts.viewH ?? this.h);
    gl.uniform1f(L.uDpr, opts.dpr ?? this.dpr);
    gl.uniform2f(L.uCenter, opts.x, opts.y);
    gl.uniform1f(L.uUnit, opts.unit);
    gl.uniform1f(L.uTime, opts.time || 0);
    gl.uniform1f(L.uSpread, opts.spread || 0);
    gl.uniform1f(L.uAlpha, opts.alpha || 0);

    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, this.orbitCount);
    gl.depthMask(true);
  }

  flushSparks(viewW = this.w, viewH = this.h, dpr = this.dpr) {
    if (!this.available || this.sparkCount === 0) return;
    const gl = this.gl;
    const L = this.sLoc;
    this.disableAllAttribs();
    gl.useProgram(this.sparkProg);

    const byteStride = SPARK_STRIDE * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sparkBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.sparkData.subarray(0, this.sparkCount * SPARK_STRIDE));

    gl.enableVertexAttribArray(L.aPos);
    gl.vertexAttribPointer(L.aPos, 2, gl.FLOAT, false, byteStride, 0);
    gl.enableVertexAttribArray(L.aColor);
    gl.vertexAttribPointer(L.aColor, 3, gl.FLOAT, false, byteStride, 8);
    gl.enableVertexAttribArray(L.aAlpha);
    gl.vertexAttribPointer(L.aAlpha, 1, gl.FLOAT, false, byteStride, 20);
    gl.enableVertexAttribArray(L.aSize);
    gl.vertexAttribPointer(L.aSize, 1, gl.FLOAT, false, byteStride, 24);
    gl.enableVertexAttribArray(L.aType);
    gl.vertexAttribPointer(L.aType, 1, gl.FLOAT, false, byteStride, 28);

    gl.uniform2f(L.uView, viewW, viewH);
    gl.uniform1f(L.uDpr, dpr);

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, this.sparkCount);
  }

  get activeParticleCount() {
    return (this.activeModelId ? this.mainCount : 0) + this.crownCount + this.sparkCount;
  }
}
