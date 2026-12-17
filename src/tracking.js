import { OneEuroFilter } from './oneEuroFilter.js';
import {
  GestureHoldTracker,
  TwoThumbGraceDetector,
  crownPosition,
  matches,
} from './rules.js';

export function tracker(video, onGesture, onFailure) {
  let worker = null;
  let ready = false;
  let busy = false;
  let failed = false;
  let stream = null;
  let last = -Infinity;
  let sampleTime = -1;
  let face = null;
  let sequence = 0;
  let expected = -1;
  let requested = -1;
  let stageWidth = 375;
  let stageHeight = 812;
  let handAnchors = [];
  let rawHands = [];
  let holdProgress = 0;
  let lastHandsAt = -Infinity;

  const holdTracker = new GestureHoldTracker(240, 120);
  const twoThumbGrace = new TwoThumbGraceDetector(1500);

  // Smoothers for head crown
  const fx = new OneEuroFilter(1.8, 0.06);
  const fy = new OneEuroFilter(1.8, 0.06);
  const fw = new OneEuroFilter(1.4, 0.04);
  const ft = new OneEuroFilter(1.6, 0.05);

  // Smoothers for hand-anchored icon position (left / right / two-hand midpoint)
  const hx = new OneEuroFilter(2.2, 0.09);
  const hy = new OneEuroFilter(2.2, 0.09);
  const hs = new OneEuroFilter(1.6, 0.05);

  function resetFilters() {
    fx.reset();
    fy.reset();
    fw.reset();
    ft.reset();
    hx.reset();
    hy.reset();
    hs.reset();
  }

  function fail() {
    failed = true;
    worker?.terminate();
    if (stream) onFailure();
  }

  function preload() {
    if (worker || failed) return;
    if (!window.Worker || !window.createImageBitmap || !window.OffscreenCanvas) {
      return fail();
    }
    const workerUrl = new URL('./vision-worker.js', window.location.href);
    const visionBaseUrl = new URL('./assets/vision/', window.location.href).href;
    worker = new Worker(workerUrl);
    worker.onerror = fail;
    worker.onmessage = ({ data }) => {
      busy = false;
      if (data.failed) return fail();
      if (data.ready) {
        ready = true;
        return;
      }
      if (!stream) return;
      const now = performance.now();
      if (data.box) face = { ...data.box, time: now };

      rawHands = data.hands || [];
      if (data.handAnchors && data.handAnchors.length > 0) {
        lastHandsAt = now;
        handAnchors = data.handAnchors.map((a) => ({
          palmX: a.palmX * stageWidth,
          palmY: a.palmY * stageHeight,
          tipX: a.tipX * stageWidth,
          tipY: a.tipY * stageHeight,
          r: Math.max(15, a.spanNorm * stageWidth * 0.34),
        }));
      } else if (now - lastHandsAt > 260) {
        handAnchors = [];
      }

      if (requested !== expected || expected < 0) {
        holdProgress = 0;
        return;
      }

      const palmsForGrace = handAnchors.map((a) => ({ x: a.palmX, y: a.palmY }));
      const matched =
        expected === 4
          ? twoThumbGrace.update(rawHands, palmsForGrace, now, stageWidth)
          : matches(expected, rawHands);

      const state = holdTracker.update(matched, now);
      holdProgress = state.progress;
      if (state.triggered) {
        holdTracker.reset();
        twoThumbGrace.reset();
        holdProgress = 0;
        onGesture();
      }
    };
    worker.postMessage({ init: true, visionBaseUrl });
  }

  function stop() {
    sequence++;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
    video.hidden = true;
    face = null;
    handAnchors = [];
    rawHands = [];
    expected = -1;
    holdProgress = 0;
    holdTracker.reset();
    twoThumbGrace.reset();
    resetFilters();
  }

  async function start() {
    const id = ++sequence;
    if (failed) throw Error('tracking');
    const portrait = innerWidth < innerHeight;
    const media = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'user',
        width: { ideal: portrait ? 480 : 640 },
        height: { ideal: portrait ? 640 : 480 },
      },
      audio: false,
    });
    if (id !== sequence || failed) {
      media.getTracks().forEach((track) => track.stop());
      if (failed) throw Error('tracking');
      return false;
    }
    stream = media;
    media.getVideoTracks()[0].onended = () => {
      if (stream === media) onFailure();
    };
    video.srcObject = media;
    video.style.opacity = 1;
    video.hidden = false;
    await video.play();
    return id === sequence;
  }

  /**
   * Computes smoothed icon anchor (x, y, scale) following the user's actual raised left/right hand
   * (or midpoint of both hands for 2-hand icons like Globe, Heart, Gift Box).
   */
  function computeHandAnchor(stepIndex, w, h, nowMs) {
    if (!handAnchors.length) return null;
    const baseSize = Math.min(w * 0.42, h * 0.3, 235);
    const tSec = nowMs / 1000;
    let tx = w * 0.5;
    let ty = h * 0.46;
    let tScale = baseSize;

    if (stepIndex === 1) {
      // Star (1 hand V-sign): floats right above whichever hand (left/right) is raised
      const h0 = handAnchors[0];
      tx = h0.palmX;
      ty = h0.palmY - h0.r * 2.1;
      tScale = Math.max(baseSize * 0.62, Math.min(baseSize * 1.05, h0.r * 4.4));
    } else if (stepIndex === 2) {
      // Snowman (pointing 1 index finger): sits right at/above the pointing fingertip
      const h0 = handAnchors[0];
      tx = h0.tipX;
      ty = h0.tipY - h0.r * 1.9;
      tScale = Math.max(baseSize * 0.65, Math.min(baseSize * 1.08, h0.r * 4.6));
    } else if (stepIndex === 3 || stepIndex === 4 || stepIndex === 5) {
      // Snow Globe, Heart, Gift Box: midpoint between both hands (or single hand if 1-hand finger heart)
      if (handAnchors.length >= 2) {
        const a = handAnchors[0];
        const b = handAnchors[1];
        tx = (a.palmX + b.palmX) * 0.5;
        ty = (a.palmY + b.palmY) * 0.5;
        const spread = Math.hypot(a.palmX - b.palmX, a.palmY - b.palmY);
        tScale = Math.max(baseSize * 0.72, Math.min(baseSize * 1.25, spread * 0.62));
      } else {
        const h0 = handAnchors[0];
        tx = h0.palmX;
        ty = h0.palmY - h0.r * 1.2;
        tScale = Math.max(baseSize * 0.68, Math.min(baseSize * 1.05, h0.r * 4.5));
      }
    }

    // Clamp cleanly inside viewport margins
    const marginX = tScale * 0.52;
    const marginY = tScale * 0.52;
    tx = Math.max(marginX, Math.min(w - marginX, tx));
    ty = Math.max(marginY, Math.min(h - marginY, ty));

    return {
      x: hx.filter(tx, tSec),
      y: hy.filter(ty, tSec),
      unit: hs.filter(tScale, tSec),
    };
  }

  function update(now, w, h, prompt, activeStep) {
    stageWidth = w;
    stageHeight = h;
    if (!stream || !ready) return { face: null, handAnchor: null };
    if (prompt !== expected) {
      expected = prompt;
      holdProgress = 0;
      holdTracker.reset();
      twoThumbGrace.reset();
    }
    // Always track hands during play steps so icons follow raised left/right hand continuously!
    const shouldTrackHands = activeStep >= 0;
    if (
      !busy &&
      video.readyState >= 2 &&
      now - last > (shouldTrackHands ? 58 : 105) &&
      sampleTime !== video.currentTime
    ) {
      busy = true;
      requested = prompt;
      last = now;
      sampleTime = video.currentTime;
      const id = sequence;
      const scale = Math.max(w / video.videoWidth, h / video.videoHeight);
      const sw = Math.round(w / scale);
      const sh = Math.round(h / scale);
      const x = Math.floor((video.videoWidth - sw) / 2);
      const y = Math.floor((video.videoHeight - sh) / 2);
      createImageBitmap(video, x, y, sw, sh)
        .then((image) => {
          if (id !== sequence) {
            image.close();
            busy = false;
            return;
          }
          worker.postMessage({ image, now, trackHands: shouldTrackHands }, [image]);
        })
        .catch(fail);
    }

    let smoothedFace = null;
    if (face && now - face.time <= 1200) {
      const raw = crownPosition(face, w, h);
      const tSec = now / 1000;
      smoothedFace = {
        x: fx.filter(raw.x, tSec),
        y: fy.filter(raw.y, tSec),
        width: fw.filter(raw.width, tSec),
        tilt: ft.filter(raw.tilt, tSec),
      };
    }

    const handAnchor = computeHandAnchor(activeStep, w, h, now);
    return { face: smoothedFace, handAnchor };
  }

  return {
    preload,
    start,
    stop,
    update,
    get ready() {
      return ready;
    },
    get active() {
      return !!stream;
    },
    get palms() {
      return handAnchors.map((a) => ({ x: a.palmX, y: a.palmY, r: a.r }));
    },
    get holdProgress() {
      return holdProgress;
    },
  };
}
