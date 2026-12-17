// Quản lý camera + luồng nhận diện mặt (FaceLandmarker 3D) và tay (GestureRecognizer GPU-first).
import { PoseFilter, coverMap, crownPose } from './head.js';
import { HoldTracker, SwipeTracker, matchGesture, swipeFingerPoint } from './rules.js';

export class VisionTracker {
  constructor(video, { onGesture, onSwipe, onFailure }) {
    this.video = video;
    this.onGesture = onGesture;
    this.onSwipe = onSwipe;
    this.onFailure = onFailure;

    this.worker = null;
    this.runLocal = null;
    this.where = 'luồng phụ';
    this.ready = { face: false, hand: false };
    this.kind = { face: '', hand: '' };
    this.failed = '';
    this.busy = false;
    this.started = false;
    this.stream = null;
    this.seq = 0;
    this.turn = 0;

    this.times = { face: [], hand: [] };
    this.rawFace = null;
    this.faceAt = -99;
    this.rawHands = [];
    this.handsAt = -99;

    this.poseFilter = new PoseFilter();
    this.hold = new HoldTracker(0.34);
    this.swipe = new SwipeTracker();
    this.expectedGesture = null;
    this.holdProgress = 0;
    this.fingerTip = null;
    this.handAnchors = [];
    this.w = 375;
    this.h = 812;
  }

  get active() {
    return !!this.stream;
  }

  get isReady() {
    return this.ready.face || this.ready.hand;
  }

  preload() {
    if (this.started) return;
    this.started = true;
    const usable =
      typeof Worker !== 'undefined' &&
      typeof OffscreenCanvas !== 'undefined' &&
      typeof createImageBitmap !== 'undefined';
    if (!usable) {
      this._fallbackLocal();
      return;
    }
    try {
      this.worker = new Worker(new URL('./visionWorker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }) => {
        if (data.ready) {
          this.ready[data.ready] = true;
          this.kind[data.ready] = data.kind;
        } else if (data.failed) {
          this._fallbackLocal(data.failed);
        } else {
          this._onResult(data);
        }
      };
      this.worker.onerror = (e) => this._fallbackLocal(e.message);
    } catch (e) {
      this._fallbackLocal(String(e));
    }
  }

  async _fallbackLocal() {
    if (this.where === 'luồng chính') return;
    this.where = 'luồng chính';
    this.worker?.terminate();
    this.worker = null;
    this.ready = { face: false, hand: false };
    this.busy = false;
    try {
      const { createDetector } = await import('./detector.js');
      const d = await createDetector(false, (what, kind) => {
        this.ready[what] = true;
        this.kind[what] = kind;
      });
      this.runLocal = d.run;
      await d.all;
    } catch (e) {
      this.failed = String(e?.message || e);
      if (this.stream) this.onFailure?.();
    }
  }

  async start() {
    this.preload();
    const id = ++this.seq;
    if (this.failed) throw new Error('tracking');
    if (!navigator.mediaDevices?.getUserMedia) {
      const err = new Error('NoCamera');
      err.name = 'NoCamera';
      throw err;
    }
    const portrait = innerWidth < innerHeight;
    const media = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'user',
        width: { ideal: portrait ? 480 : 640 },
        height: { ideal: portrait ? 640 : 480 },
        frameRate: { ideal: 30 },
      },
      audio: false,
    });
    if (id !== this.seq || this.failed) {
      media.getTracks().forEach((t) => t.stop());
      if (this.failed) throw new Error('tracking');
      return false;
    }
    this.stream = media;
    media.getVideoTracks()[0]?.addEventListener('ended', () => {
      if (this.stream === media) this.onFailure?.();
    });
    this.video.srcObject = media;
    this.video.style.opacity = '1';
    this.video.hidden = false;
    await this.video.play();
    return id === this.seq;
  }

  stop() {
    this.seq++;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
    this.video.hidden = true;
    this.rawFace = null;
    this.rawHands = [];
    this.handAnchors = [];
    this.fingerTip = null;
    this.expectedGesture = null;
    this.holdProgress = 0;
    this.poseFilter.reset();
    this.hold.reset();
    this.swipe.reset();
  }

  setPrompt(gestureKind) {
    if (gestureKind === this.expectedGesture) return;
    this.expectedGesture = gestureKind;
    this.hold.setNeed(gestureKind === 'chin' ? 0.48 : 0.34);
    this.hold.reset();
    this.swipe.reset();
    this.holdProgress = 0;
  }

  ms(what) {
    const arr = [...this.times[what]].sort((a, b) => a - b);
    return arr.length ? Math.round(arr[arr.length >> 1]) : null;
  }

  _onResult(r) {
    this.busy = false;
    if (r.error || !this.stream) return;
    const nowSec = performance.now() / 1000;
    const list = this.times[r.what];
    if (list && Number.isFinite(r.ms)) {
      list.push(r.ms);
      if (list.length > 50) list.shift();
    }

    const vw = this.video.videoWidth || 640;
    const vh = this.video.videoHeight || 480;
    const map = coverMap(vw, vh, this.w, this.h);

    if (r.what === 'face') {
      if (r.face) {
        this.rawFace = r.face;
        this.mappedFace = crownPose(r.face, map);
        this.faceAt = nowSec;
      }
      return;
    }

    // Hands result
    const dt = Math.min(0.2, Math.max(0.016, nowSec - this.handsAt));
    this.handsAt = nowSec;
    this.rawHands = r.hands || [];

    // Ánh xạ tọa độ lòng bàn tay & đầu ngón trỏ lên màn hình (đã soi gương)
    this.handAnchors = this.rawHands.map((h) => {
      const lm = h.lm;
      const wPt = map(lm[0].x, lm[0].y, lm[0].z || 0);
      const mPt = map(lm[9].x, lm[9].y, lm[9].z || 0);
      const tipPt = map(lm[8].x, lm[8].y, lm[8].z || 0);
      const thumbPt = map(lm[4].x, lm[4].y, lm[4].z || 0);
      const span = Math.hypot(wPt[0] - mPt[0], wPt[1] - mPt[1]);
      return {
        palmX: wPt[0] * 0.37 + mPt[0] * 0.63,
        palmY: wPt[1] * 0.37 + mPt[1] * 0.63,
        tipX: tipPt[0],
        tipY: tipPt[1],
        thumbX: thumbPt[0],
        thumbY: thumbPt[1],
        r: Math.max(16, span * 0.52),
      };
    });

    const aspect = vw / vh;

    // Pha 1: vuốt ngang 1 ngón tay + hạt sáng bám đầu ngón
    if (this.expectedGesture === 'swipe') {
      const tip = swipeFingerPoint(this.rawHands, aspect);
      if (tip) {
        const pt = map(1 - tip.x, tip.y, 0);
        this.fingerTip = { x: pt[0], y: pt[1], nx: tip.x, ny: tip.y, t: nowSec };
        const dir = this.swipe.push(tip.x, nowSec);
        if (dir !== 0) this.onSwipe?.(dir);
      } else {
        this.fingerTip = null;
        this.swipe.push(null, nowSec);
      }
      this.holdProgress = 0;
      return;
    }

    this.fingerTip = null;
    if (!this.expectedGesture) {
      this.holdProgress = 0;
      return;
    }

    const strength = matchGesture(this.expectedGesture, this.rawHands, aspect, this.rawFace);
    const { triggered, progress } = this.hold.update(strength, dt);
    this.holdProgress = progress;
    if (triggered) {
      this.hold.reset();
      this.holdProgress = 0;
      this.onGesture?.(this.expectedGesture);
    }
  }

  async _send(what) {
    if (this.busy || !this.ready[what] || this.video.readyState < 2 || !this.video.videoWidth) {
      return;
    }
    this.busy = true;
    if (!this.worker) {
      if (!this.runLocal) {
        this.busy = false;
        return;
      }
      try {
        this._onResult({ what, ...this.runLocal(what, this.video) });
      } catch (e) {
        this._onResult({ what, error: String(e) });
      }
      return;
    }
    try {
      const image = await createImageBitmap(this.video);
      if (this.worker && this.stream) {
        this.worker.postMessage({ what, image }, [image]);
      } else {
        image.close();
        this.busy = false;
      }
    } catch {
      this.busy = false;
    }
  }

  /**
   * Gọi mỗi khung hình để gửi khung hình mới tới worker và trả về pose đầu đã lọc mượt.
   */
  update(w, h, dt, { trackHands = true, gesture = null } = {}) {
    this.w = w;
    this.h = h;
    this.setPrompt(gesture);

    if (this.stream && !this.busy) {
      const wantHand = trackHands && this.ready.hand && this.turn++ % 3 !== 0;
      this._send(wantHand ? 'hand' : 'face');
    }

    const nowSec = performance.now() / 1000;
    const faceSeen = !!(this.stream && this.mappedFace && nowSec - this.faceAt < 1.1);
    const restScale = Math.min(w * 0.2, h * 0.145, 118);
    const rest = {
      x: w * 0.5,
      y: h * 0.21,
      scale: restScale,
      ex: [1, 0, 0],
      ey: [0, 1, 0],
      ez: [0, 0, 1],
      chin: h * 0.5,
      faceW: restScale * 1.7,
      faceH: restScale * 2.15,
      chinPt: [w * 0.5, h * 0.5],
      nosePt: [w * 0.5, h * 0.38],
      mouthTopPt: [w * 0.5, h * 0.43],
      mouthBotPt: [w * 0.5, h * 0.46],
      cheekL: [w * 0.5 - restScale * 0.62, h * 0.4],
      cheekR: [w * 0.5 + restScale * 0.62, h * 0.4],
    };

    const pose = this.poseFilter.push(faceSeen ? this.mappedFace : rest, dt);
    const handsFresh = this.stream && nowSec - this.handsAt < 0.35 ? this.handAnchors : [];
    const tipFresh = this.fingerTip && nowSec - this.fingerTip.t < 0.25 ? this.fingerTip : null;

    return {
      faceSeen,
      pose,
      hands: handsFresh,
      fingerTip: tipFresh,
      holdProgress: this.holdProgress,
    };
  }
}
