// Nạp và chạy bộ nhận diện MediaPipe bản 0.10.35 (ưu tiên GPU, dự phòng CPU).
// Khóa bản 0.10.35: từ bản 1.0 thư viện gửi số liệu sử dụng về Google.
const LIB = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35';
const MODEL = 'https://storage.googleapis.com/mediapipe-models';

export async function createDetector(inWorker, onReady) {
  const { FilesetResolver, GestureRecognizer, FaceLandmarker } = await import(
    /* @vite-ignore */ `${LIB}/vision_bundle.mjs`
  );
  const files = await FilesetResolver.forVisionTasks(`${LIB}/wasm`, inWorker);

  const load = async (Task, modelAssetPath, opts) => {
    for (const delegate of ['GPU', 'CPU']) {
      try {
        if (inWorker) {
          self.ModuleFactory = (await import(/* @vite-ignore */ files.wasmLoaderPath)).default;
        }
        const task = await Task.createFromOptions(files, {
          baseOptions: { modelAssetPath, delegate },
          runningMode: 'VIDEO',
          ...opts,
        });
        task.kind = delegate;
        return task;
      } catch (e) {
        if (delegate === 'CPU') throw e;
      }
    }
  };

  const tools = {};
  const pt = (p) => ({ x: p.x, y: p.y, z: p.z });

  const run = (what, image) => {
    const t = performance.now();
    if (what === 'face') {
      const f = tools.face.detectForVideo(image, t).faceLandmarks?.[0];
      return {
        face: f
          ? {
              top: pt(f[10]),
              chin: pt(f[152]),
              a: pt(f[234]),
              b: pt(f[454]),
              nose: pt(f[2]),
              mouthTop: pt(f[13]),
              mouthBot: pt(f[14]),
              cheekL: pt(f[116]),
              cheekR: pt(f[345]),
            }
          : null,
        ms: performance.now() - t,
      };
    }
    const r = tools.hand.recognizeForVideo(image, t);
    return {
      hands: (r.landmarks || []).map((lm, i) => ({
        lm: lm.map(pt),
        label: r.gestures?.[i]?.[0]?.categoryName || '',
        score: r.gestures?.[i]?.[0]?.score || 0,
      })),
      ms: performance.now() - t,
    };
  };

  const blank = inWorker
    ? new OffscreenCanvas(64, 64)
    : Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  blank.getContext('2d').fillRect(0, 0, 64, 64);

  const prep = async (what, ...args) => {
    tools[what] = await load(...args);
    run(what, blank); // chạy nháp một lần vì lần đầu luôn chậm
    onReady(what, tools[what].kind);
  };

  const all = (async () => {
    await prep(
      'face',
      FaceLandmarker,
      `${MODEL}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
      { numFaces: 1 }
    );
    await prep(
      'hand',
      GestureRecognizer,
      `${MODEL}/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task`,
      {
        numHands: 2,
        minHandDetectionConfidence: 0.42,
        minHandPresenceConfidence: 0.42,
        minTrackingConfidence: 0.42,
      }
    );
  })();

  return { run, all };
}
