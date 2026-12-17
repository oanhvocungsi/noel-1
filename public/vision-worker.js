// Self-hosted MediaPipe Vision Worker (FaceDetector + HandLandmarker)
// Returns forehead box + eye-based head tilt, plus per-hand landmarks, palm centers, and index fingertips.
let face = null;
let hands = null;
let lastFace = -Infinity;
let ready = false;

async function init(visionBaseUrl) {
  const base = new URL(visionBaseUrl);
  const { FilesetResolver, FaceDetector, HandLandmarker } = await import(
    new URL('vision_bundle.mjs', base).href
  );
  const wasm = await FilesetResolver.forVisionTasks(base.href.replace(/\/$/, ''));
  const options = (file) => ({
    baseOptions: { modelAssetPath: new URL(file, base).href, delegate: 'CPU' },
    runningMode: 'VIDEO',
  });
  face = await FaceDetector.createFromOptions(wasm, {
    ...options('face.tflite'),
    minDetectionConfidence: 0.62,
  });
  hands = await HandLandmarker.createFromOptions(wasm, {
    ...options('hand.task'),
    numHands: 2,
    minHandDetectionConfidence: 0.4,
    minHandPresenceConfidence: 0.38,
    minTrackingConfidence: 0.4,
  });
  ready = true;
  self.postMessage({ ready: true });
}

self.onmessage = ({ data }) => {
  if (data.init) {
    init(data.visionBaseUrl).catch(() => self.postMessage({ failed: true }));
    return;
  }
  const { image, now, trackHands } = data;
  if (!ready || !image) {
    if (image) image.close();
    return;
  }
  try {
    const result = { hands: [], handAnchors: [] };
    if (now - lastFace > 90) {
      const det = face.detectForVideo(image, now).detections[0];
      lastFace = now;
      if (det?.boundingBox) {
        const box = det.boundingBox;
        let tilt = 0;
        if (det.keypoints && det.keypoints.length >= 2) {
          const e0 = det.keypoints[0];
          const e1 = det.keypoints[1];
          const dx = (e1.x - e0.x) * image.width;
          const dy = (e1.y - e0.y) * image.height;
          if (Math.hypot(dx, dy) > 8) {
            tilt = -Math.atan2(dy * Math.sign(dx), Math.abs(dx));
          }
        }
        result.box = {
          x: (box.originX + box.width / 2) / image.width,
          y: box.originY / image.height,
          w: box.width / image.width,
          h: box.height / image.height,
          tilt,
        };
      }
    }
    if (trackHands) {
      const found = hands.detectForVideo(image, now).landmarks;
      result.hands = found.map((points) =>
        points.map((p) => ({ x: p.x * image.width, y: p.y * image.height }))
      );
      // Mirror X (1 - p.x) to match mirrored front camera display so left/right hand aligns 1:1
      result.handAnchors = found.map((points) => {
        const wrist = points[0];
        const mid = points[9];
        const tip = points[8];
        const spanNorm =
          Math.hypot((wrist.x - mid.x) * image.width, (wrist.y - mid.y) * image.height) /
          Math.max(1, image.width);
        return {
          palmX: 1 - (wrist.x * 0.37 + mid.x * 0.63),
          palmY: wrist.y * 0.37 + mid.y * 0.63,
          tipX: 1 - tip.x,
          tipY: tip.y,
          spanNorm,
        };
      });
    }
    self.postMessage(result);
  } catch {
    self.postMessage({ failed: true });
  } finally {
    image.close();
  }
};
