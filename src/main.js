// Mạch chính noel-1 nâng cấp:
// Mở đầu (Làng tuyết Hồng tuyết + video vỡ thành hạt) -> Nhập tên -> 7 pha tương tác -> Cây thông Cherry Bomb One + Lưu ảnh 1080x1920
import './style.css';
import { Effects } from './effects.js';
import { GpuScene } from './gpuScene.js';
import { Music } from './music.js';
import { HEADWEARS, PHASES, ShakeTracker, greeting, readName } from './rules.js';
import { VisionTracker } from './tracking.js';
import { Tree } from './tree.js';
import { inApp, makeCard, saveCard } from './card.js';
import { cl, eio } from './shapes2d.js';

const $ = (id) => document.getElementById(id);
const gpu = new GpuScene($('gl'));
const fx = new Effects($('fx'), $('bgCanvas'), gpu);
const music = new Music();
const movie = $('movie');
const treeCanvas = $('treeCanvas');
const treeCtx = treeCanvas.getContext('2d');

const LOOK_SEC = 1.0; // Ngắm hình ~1 giây trước khi hiện cử chỉ tiếp theo
const FALLBACK_WAIT_SEC = 8.0; // Hiện nút "Chạm để tiếp tục" sau 8 giây

const tracker = new VisionTracker($('camera'), {
  onGesture: (gesture) => onGestureMatched(gesture),
  onSwipe: (dir) => cycleHat(dir),
  onFailure: () => switchToTouch('Đã chuyển sang chơi bằng chạm.'),
});

const shakeTracker = new ShakeTracker({ target: 1.0 });
const fontsReady = Promise.all([
  document.fonts.load('40px "Cherry Bomb One"', 'MINH HIẾU PHƯƠNG'),
  document.fonts.load('700 24px "Baloo 2"', greeting),
  document.fonts.load('52px Script', 'Merry Christmas'),
]).catch(() => {});

// Trạng thái ứng dụng
let scene = 'home'; // home | movie | entry | permission | play | tree | end
let name = 'MINH HIẾU';
let hatIndex = 0; // 0: crown, 1: wreath, 2: santa, 3: bow
let phaseIdx = 0; // 0..6 tương ứng 7 pha
let subState = 'choose'; // 'choose' (Pha 1) | 'ask' (chờ cử chỉ pha hiện tại) | 'active' (đang ngắm hình) | 'shake' (Pha 4 lắc cầu)
let subSince = 0; // mốc thời gian (giây) của trạng thái con hiện tại
let phaseActiveSec = 0; // thời gian đã ngắm hiệu ứng pha hiện tại
let beardOn = false; // Pha 6 râu & má hồng giữ lại tới lúc mở quà
let beardSince = 0;
let guideBurst = null; // { kind, t } nổ bàn tay khi làm đúng cử chỉ
let touchMode = false;
let attempts = 0;

let tree = null;
let treeStartSec = 0;
let fromPose = null;
let cardPromise = null;
let pictureURL = null;

let burstAtSec = null;
let movieTimer = null;
let toastTimer = null;

// Trạng thái tương tác kéo/chạm dự phòng khi không có camera (hoặc muốn chạm trực tiếp)
let pointerDown = false;
let pointerStartX = 0;
let pointerSwiped = false;
let globeDragPos = null;
let heartTapPos = null;
let debugHold = false;

// Theo dõi hiệu năng để tự giảm tải trên máy yếu
let lastMs = performance.now();
let clockSec = 0;
let fpsFrames = 0;
let fpsAccum = 0;
let currentFps = 60;
let slowFrames = 0;
let dprCap = gpu.dprCap;

const params = new URLSearchParams(location.search);
const debugMode = params.get('debug') === '1' || params.has('thongso');

function show(next) {
  scene = next;
  $('stage').dataset.scene = next;
  for (const id of ['home', 'entry', 'permission', 'play', 'end']) {
    $(id).hidden = id !== scene;
  }
  movie.hidden = scene !== 'movie';
  $('skip').hidden = movie.hidden;
  treeCanvas.hidden = scene !== 'tree' && scene !== 'end';
  $('nextTrack').hidden = !music.playing;
  $('notice').hidden = true;
}

function toast(msg, ms = 3200) {
  clearTimeout(toastTimer);
  $('notice').textContent = msg;
  $('notice').hidden = false;
  toastTimer = setTimeout(() => {
    $('notice').hidden = true;
  }, ms);
}

// --- Điều khiển nhạc nền (bật/tắt & đổi bài) ---
$('volume').onclick = () => {
  music.setMuted(!music.muted);
  movie.muted = music.muted;
  const label = music.muted ? 'Bật tiếng' : 'Tắt tiếng';
  $('volume').setAttribute('aria-label', label);
  $('volume').title = label;
  $('volume').querySelector('use').setAttribute('href', music.muted ? '#quiet' : '#sound');
  if (!music.muted && scene === 'home') {
    music.unlock();
    music.chime(81);
  }
};

$('nextTrack').onclick = () => {
  const track = music.nextTrack();
  toast(`♪ ${track.title}`, 2600);
};

// --- Cảnh 0: Video mở đầu có tiếng & vỡ thành hạt ---
function finishIntro(skip = false) {
  if (scene !== 'movie') return;
  clearTimeout(movieTimer);
  if (skip) {
    movie.pause();
    burstAtSec = null;
  }
  show('entry');
  $('inappNote').hidden = !inApp;
  if (matchMedia('(pointer:fine)').matches) $('name').focus({ preventScroll: true });
}

$('light').onclick = () => {
  music.unlock();
  show('movie');
  burstAtSec = null;
  fx.scatter = [];
  movie.currentTime = 0;
  movie.muted = music.muted;
  movie.style.opacity = '1';
  movie.play().catch(() => finishIntro(true));
  movieTimer = setTimeout(() => finishIntro(true), 10000);
  $('skip').focus({ preventScroll: true });
};
$('skip').onclick = () => finishIntro(true);
movie.addEventListener('error', () => finishIntro(true));
movie.addEventListener('ended', () => finishIntro());
movie.addEventListener('timeupdate', () => {
  if (movie.currentTime >= 5.2) finishIntro();
});

// --- Nhập tên & xin quyền camera ---
function updateStepsUI() {
  Array.from($('steps').children).forEach((el, i) => {
    el.className = i < phaseIdx ? 'done' : i === phaseIdx ? 'active' : '';
  });
}

function updateHatUI() {
  const hw = HEADWEARS[hatIndex];
  $('hatLabel').textContent = `${hatIndex + 1}/${HEADWEARS.length} · ${hw.name}`;
  $('hatHint').textContent = touchMode ? PHASES[0].touchHint : PHASES[0].hint;
}

function cycleHat(dir) {
  if (scene !== 'play' || phaseIdx !== 0 || subState !== 'choose') return;
  hatIndex = (hatIndex + dir + HEADWEARS.length) % HEADWEARS.length;
  fx.switchHat(HEADWEARS[hatIndex].id, clockSec, false);
  updateHatUI();
  music.chime(76 + hatIndex * 2);
}

$('hatPrev').onclick = () => cycleHat(-1);
$('hatNext').onclick = () => cycleHat(1);
$('pickHat').onclick = () => {
  if (scene !== 'play' || phaseIdx !== 0) return;
  music.chime(84);
  enterPhase(1);
};

function startPlay(useTouch) {
  debugHold = false;
  touchMode = useTouch;
  show('play');
  $('stopCam').hidden = !tracker.active;
  $('nextTrack').hidden = false;
  $('wish').textContent = `${greeting} Cây thông xếp từ tên ${name}.`;
  beardOn = false;
  globeDragPos = null;
  heartTapPos = null;
  fx.anchorPos = null;
  fx.giftPos = null;
  hatIndex = 0;
  fx.switchHat(HEADWEARS[0].id, clockSec, true);
  enterPhase(0);
}

function enterPhase(idx) {
  phaseIdx = idx;
  updateStepsUI();
  const P = PHASES[idx];
  $('status').textContent = P.name;
  $('hatControls').hidden = idx !== 0;
  $('guide').hidden = true;
  $('next').hidden = true;

  if (idx === 0) {
    // Pha 1: chọn đồ đội đầu, nút "Chọn mũ này" luôn hiện
    subState = 'choose';
    subSince = clockSec;
    updateHatUI();
    music.chime(74);
    return;
  }

  // Pha 2..7: hiện bàn tay hướng dẫn & chờ cử chỉ (hoặc chạm)
  subState = 'ask';
  subSince = clockSec;
  $('guide').hidden = false;
  $('motion').textContent = touchMode ? P.touchHint : P.hint;
  $('imitate').hidden = touchMode;
  // Khi không có camera: Pha 5 chạm thẳng màn hình để thả tim; các pha khác hiện nút "Chạm để tiếp tục" ngay
  if (touchMode && idx !== 4) {
    $('next').hidden = false;
  }
  // Chuẩn bị trước cây khi vào Pha 7 để chuyển cảnh mượt
  if (idx === 6) buildTreeCanvas();
}

function activateCurrentPhase() {
  if (scene !== 'play' || subState !== 'ask') return;
  const P = PHASES[phaseIdx];
  guideBurst = { kind: P.gesture, t: 0 };
  music.chime([74, 76, 79, 81, 83, 84, 86][phaseIdx]);

  if (phaseIdx === 3) {
    // Pha 4: quả cầu tuyết tụ lại -> hiện tiếp chỉ dẫn "Lắc quả cầu"
    fx.gpu.setMainShape('globe', 'dust');
    fx.anchorPos = null;
    shakeTracker.reset();
    subState = 'shake';
    subSince = clockSec;
    phaseActiveSec = 0;
    $('guide').hidden = false;
    $('motion').textContent = touchMode ? P.touchShakeHint : P.shakeHint;
    $('imitate').hidden = true;
    $('next').hidden = true;
    return;
  }

  if (phaseIdx === 4) {
    fx.gpu.setMainShape('heart', 'globe');
    fx.anchorPos = null;
  } else if (phaseIdx === 5) {
    beardOn = true;
    beardSince = clockSec;
  } else if (phaseIdx === 6) {
    fx.gpu.setMainShape('gift', 'heart');
  }

  subState = 'active';
  subSince = clockSec;
  phaseActiveSec = 0;
  $('guide').hidden = true;
  $('next').hidden = true;
}

function onGestureMatched(gesture) {
  if (scene !== 'play' || subState !== 'ask') return;
  if (PHASES[phaseIdx]?.gesture === gesture) {
    activateCurrentPhase();
  }
}

function switchToTouch(msg) {
  tracker.stop();
  touchMode = true;
  $('stopCam').hidden = true;
  if (scene === 'permission') {
    startPlay(true);
    if (msg) toast(msg);
    return;
  }
  if (scene === 'play') {
    if (phaseIdx === 0) updateHatUI();
    else if (subState === 'ask') {
      $('motion').textContent = PHASES[phaseIdx].touchHint;
      $('imitate').hidden = true;
      if (phaseIdx !== 4) $('next').hidden = false;
    } else if (subState === 'shake') {
      $('motion').textContent = PHASES[3].touchShakeHint;
    }
    if (msg) toast(msg);
  }
}

function setPermissionUI(title, reason, showRetry, showCopy = false) {
  $('askTitle').textContent = title;
  $('reason').textContent = reason;
  $('retry').hidden = !showRetry;
  $('copy').hidden = !showCopy;
}

async function askCamera() {
  show('permission');
  if (!navigator.mediaDevices?.getUserMedia || !window.isSecureContext) {
    setPermissionUI('Chơi bằng chạm', 'Mở bằng Safari/Chrome để đội mũ Noel nhé.', false, true);
    return;
  }
  setPermissionUI('Đội mũ Noel', 'Hãy cho phép dùng camera để món đồ đội đầu bám theo bạn nhé.', false);
  attempts++;
  try {
    const ok = await tracker.start();
    if (ok && scene === 'permission') startPlay(false);
  } catch (err) {
    if (scene !== 'permission') return;
    tracker.stop();
    if (inApp) {
      setPermissionUI('Mở bằng trình duyệt', 'Mở bằng Safari/Chrome để đội mũ Noel nhé.', false, true);
    } else if (err.message === 'tracking' || err.name === 'NotFoundError' || err.name === 'NoCamera') {
      switchToTouch('Máy chưa dùng được camera. Mình chơi bằng chạm nhé!');
    } else if (attempts === 1) {
      setPermissionUI(
        'Thử lại nhé?',
        'Cho phép camera trong cài đặt trình duyệt rồi bấm thử lại, hoặc chơi bằng chạm ngay.',
        true
      );
    } else {
      switchToTouch('Mình cùng chơi bằng chạm nhé!');
    }
  }
}

async function handleEntrySubmit(useTouch) {
  const res = readName($('name').value);
  $('error').textContent = res.error || '';
  $('name').setAttribute('aria-invalid', String(!!res.error));
  if (res.error) {
    $('name').focus();
    return;
  }
  name = res.name;
  cardPromise = null;
  movie.pause();
  music.start();
  $('nextTrack').hidden = false;
  attempts = 0;
  fx.prepare();
  await fontsReady;
  if (scene !== 'entry') return;
  if (useTouch) startPlay(true);
  else askCamera();
}

$('name').oninput = () => {
  $('error').textContent = '';
  $('name').removeAttribute('aria-invalid');
};
$('form').onsubmit = (e) => {
  e.preventDefault();
  handleEntrySubmit(false);
};
$('touch').onclick = () => handleEntrySubmit(true);
$('retry').onclick = askCamera;
$('noCam').onclick = () => switchToTouch();
$('stopCam').onclick = () => switchToTouch('Đã tắt camera.');
$('next').onclick = () => {
  if (scene !== 'play') return;
  if (subState === 'ask') activateCurrentPhase();
  else if (subState === 'shake') {
    // Nút dự phòng nếu không lắc được ở Pha 4
    music.chime(82);
    subState = 'active';
    subSince = clockSec;
    $('guide').hidden = true;
    $('next').hidden = true;
  }
};

// --- Tương tác chạm/kéo trực tiếp trên sân khấu (Pha 1 vuốt, Pha 4 kéo lắc, Pha 5 chạm thả tim) ---
const stageEl = $('stage');
stageEl.addEventListener('pointerdown', (e) => {
  if (scene !== 'play' || e.target.closest('button, input, aside, dialog')) return;
  pointerDown = true;
  pointerStartX = e.clientX;
  pointerSwiped = false;

  if (phaseIdx === 0 && subState === 'choose') {
    fx.pushFingerTrail({ x: e.clientX, y: e.clientY }, clockSec);
  } else if (phaseIdx === 3 && subState === 'shake') {
    globeDragPos = { x: e.clientX, y: e.clientY };
  } else if (phaseIdx === 4) {
    heartTapPos = { x: e.clientX, y: e.clientY };
    if (subState === 'ask') activateCurrentPhase();
  }
});

stageEl.addEventListener('pointermove', (e) => {
  if (!pointerDown || scene !== 'play') return;
  if (phaseIdx === 0 && subState === 'choose') {
    fx.pushFingerTrail({ x: e.clientX, y: e.clientY }, clockSec);
    const dx = e.clientX - pointerStartX;
    if (!pointerSwiped && Math.abs(dx) > 46) {
      pointerSwiped = true;
      cycleHat(dx > 0 ? 1 : -1);
    }
  } else if (phaseIdx === 3 && subState === 'shake') {
    globeDragPos = { x: e.clientX, y: e.clientY };
  } else if (phaseIdx === 4 && subState === 'active') {
    heartTapPos = { x: e.clientX, y: e.clientY };
  }
});

const endPointer = () => {
  pointerDown = false;
  if (phaseIdx === 3) globeDragPos = null;
};
stageEl.addEventListener('pointerup', endPointer);
stageEl.addEventListener('pointercancel', endPointer);

// --- Cảnh kết: Cây thông mang tên (dùng Tree mới + đúng món đồ đội đầu đã chọn!) ---
function buildTreeCanvas() {
  const w = Math.max(1, stageEl.clientWidth || innerWidth);
  const h = Math.max(1, stageEl.clientHeight || innerHeight);
  const d = Math.min(dprCap, devicePixelRatio || 1, Math.sqrt(3.6e6 / Math.max(1, w * h)));
  treeCanvas.width = Math.round(w * d);
  treeCanvas.height = Math.round(h * d);
  treeCtx.setTransform(d, 0, 0, d, 0, 0);
  const foot = Math.max(96, Math.min(138, h * 0.16));
  tree = new Tree({
    name,
    wish: greeting,
    headwear: HEADWEARS[hatIndex].id,
    w,
    h,
    d,
    foot,
    scale: fx.perfScale,
  });
}

function startTreeFinale() {
  buildTreeCanvas();
  show('tree');
  treeCanvas.style.opacity = '0';
  treeStartSec = clockSec;
  fromPose = null;
  cardPromise = null;
  music.chime(86);
  $('status').textContent = `Cây thông của ${name}`;
}

function finishFinale() {
  if (scene === 'end') return;
  show('end');
  treeCanvas.style.opacity = '1';
  $('wish').textContent = `${greeting} Cây thông xếp từ tên ${name}.`;
  $('status').textContent = greeting;
  if (!cardPromise) {
    cardPromise = makeCard(name, greeting, HEADWEARS[hatIndex].id).catch(() => null);
  }
}

// --- Lưu ảnh 1080x1920, chia sẻ & chơi lại ---
async function copyLink() {
  const url = location.origin + location.pathname;
  try {
    await navigator.clipboard.writeText(url);
    toast('Đã sao chép đường dẫn.');
  } catch {
    prompt('Sao chép đường dẫn này', url);
  }
}
$('copy').onclick = copyLink;
$('copyEntry').onclick = copyLink;

$('shareLink').onclick = async () => {
  const url = location.origin + location.pathname;
  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    await handleSavePhoto();
    return;
  }
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Cây thông mang tên bạn', text: 'Thử đội mũ Noel và nhận cây thông mang tên bạn nhé!', url });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  copyLink();
};

async function handleSavePhoto() {
  $('download').disabled = true;
  try {
    const blob = await (cardPromise ||= makeCard(name, greeting, HEADWEARS[hatIndex].id));
    if (!blob) throw new Error('no blob');
    if (pictureURL) URL.revokeObjectURL(pictureURL);
    pictureURL = URL.createObjectURL(blob);
    const res = await saveCard(blob, name);
    if (res === 'saved') toast('Đã tải thiệp 1080×1920 về máy!');
    else if (res === 'show') {
      $('print').src = pictureURL;
      $('photo').showModal();
    }
  } catch {
    toast('Chưa tạo được ảnh. Bạn thử lại nhé.');
  }
  $('download').disabled = false;
}

$('download').onclick = handleSavePhoto;
$('direct').onclick = () => {
  if (!pictureURL) return;
  const a = document.createElement('a');
  a.href = pictureURL;
  a.download = `cay-thong-${name.toLowerCase().replace(/\s+/g, '-')}.png`;
  a.click();
};
$('close').onclick = () => $('photo').close();

$('replay').onclick = () => {
  if (pictureURL) URL.revokeObjectURL(pictureURL);
  $('print').removeAttribute('src');
  pictureURL = cardPromise = tree = fromPose = null;
  tracker.stop();
  show('entry');
  $('name').value = name;
  if (matchMedia('(pointer:fine)').matches) $('name').select();
};

// --- Bảng kiểm thử thu gọn (?debug=1 / ?thongso) ---
if (debugMode) {
  const toggle = $('debugToggle');
  const bar = $('debugBar');
  toggle.hidden = false;
  toggle.onclick = () => {
    const open = bar.hidden;
    bar.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  };

  const jumps = [
    ['Chào', () => show('home')],
    ['Tên', () => show('entry')],
    ['P1 Mũ', () => jumpPhase(0)],
    ['P2 Sao/Trăng', () => jumpPhase(1, true)],
    ['P3 Đàn tuyết', () => jumpPhase(2, true)],
    ['P4 Cầu lắc', () => jumpPhase(3, true)],
    ['P5 Tim', () => jumpPhase(4, true)],
    ['P6 Râu/Má', () => jumpPhase(5, true)],
    ['P7 Quà', () => jumpPhase(6, true)],
    ['Cây kết', () => jumpFinale(false)],
    ['Màn cuối', () => jumpFinale(true)],
  ];
  for (const [label, fn] of jumps) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'debug-btn';
    b.textContent = label;
    b.onclick = fn;
    $('debugScenes').appendChild(b);
  }
  HEADWEARS.forEach((hw, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'debug-btn';
    b.textContent = hw.name;
    b.onclick = () => {
      hatIndex = idx;
      fx.prepare();
      fx.switchHat(hw.id, clockSec, false);
      updateHatUI();
      if (scene === 'tree' || scene === 'end') buildTreeCanvas();
    };
    $('debugHats').appendChild(b);
  });
  for (const sample of ['Y', 'AN', 'HIẾU', 'PHƯƠNG', 'BẢO TRÂN', 'MINH HIẾU']) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'debug-btn';
    b.textContent = sample;
    b.onclick = async () => {
      name = sample;
      await fontsReady;
      jumpFinale(true);
    };
    $('debugNames').appendChild(b);
  }
  $('debugCopy').onclick = () => {
    navigator.clipboard?.writeText($('debugStats').textContent).then(() => toast('Đã sao chép thông số.'));
  };

  window.__noelDebug = {
    jumpPhase,
    jumpFinale,
    setHat: (i) => {
      hatIndex = i;
      fx.prepare();
      fx.switchHat(HEADWEARS[i].id, clockSec, false);
      if (scene === 'tree' || scene === 'end') buildTreeCanvas();
    },
    shakeOnce: () => {
      for (let i = 0; i < 12; i++) shakeTracker.update(i % 2 ? 0.25 : 0.75, 0.5, 0.08);
    },
    get state() {
      return {
        scene,
        phaseIdx,
        subState,
        hat: HEADWEARS[hatIndex].id,
        name,
        fps: currentFps,
        pts: gpu.activeParticleCount,
        track: music.currentTrack?.title,
      };
    },
  };
}

async function jumpPhase(idx, activate = false) {
  fx.prepare();
  await fontsReady;
  debugHold = true;
  touchMode = !tracker.active;
  show('play');
  $('stopCam').hidden = !tracker.active;
  $('nextTrack').hidden = false;
  beardOn = idx === 5 && activate;
  if (beardOn) beardSince = clockSec;
  fx.switchHat(HEADWEARS[hatIndex].id, clockSec, false);
  enterPhase(idx);
  if (activate && idx > 0) {
    activateCurrentPhase();
  }
}

async function jumpFinale(endNow) {
  fx.prepare();
  await fontsReady;
  debugHold = false;
  fx.switchHat(HEADWEARS[hatIndex].id, clockSec, false);
  startTreeFinale();
  if (endNow) {
    treeStartSec = clockSec - (tree.T.end + 1);
    finishFinale();
  }
}

// --- Vòng lặp chính 60 FPS ---
let lastPose = null;

function frame(nowMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
  lastMs = nowMs;
  clockSec += dt;

  // Tự hạ DPR nếu máy yếu bị tụt khung hình
  if (scene === 'play' || scene === 'tree') {
    if (dt > 0.024) slowFrames++;
    else slowFrames = Math.max(0, slowFrames - 0.25);
    if (slowFrames > 65 && dprCap > 1) {
      dprCap = dprCap > 1.25 ? 1.25 : 1.0;
      gpu.setDprCap(dprCap);
      fx.setPerfScale(0.65);
      if (tree) buildTreeCanvas();
      slowFrames = 0;
    }
  }

  const { w, h } = fx;
  gpu.beginFrame();
  fx.clear2D();

  // Video mở đầu + vỡ thành hạt sáng ở giây 4,0
  if (scene === 'movie') {
    const stamp = movie.currentTime;
    if (stamp >= 4.0 && burstAtSec == null) {
      burstAtSec = clockSec;
      fx.captureIntroBurst(movie);
      music.chime(88);
    }
    movie.style.opacity = String(1 - cl((stamp - 4.0) / 0.28));
    if (stamp >= 5.2) finishIntro();
  }

  if (burstAtSec != null) {
    fx.drawIntroBurst(clockSec - burstAtSec);
    if (clockSec - burstAtSec > 2.4) burstAtSec = null;
  }

  // Tuyết nền (tự bỏ ở Pha 3 đàn người tuyết!)
  const activeVisualIdx = scene === 'play' ? (subState === 'ask' ? phaseIdx - 1 : phaseIdx) : -1;
  const shakeExtra = scene === 'play' && activeVisualIdx === 3 ? shakeTracker.intensity : 0;
  fx.drawAmbientSnow(clockSec, scene, activeVisualIdx, shakeExtra);

  if (scene === 'play') {
    const activeGesture =
      subState === 'choose' ? 'swipe' : subState === 'ask' ? PHASES[phaseIdx].gesture : null;
    const loading = tracker.active && !tracker.isReady;
    if (loading && clockSec - subSince > 12) {
      switchToTouch('Nhận diện tải lâu. Mình chơi bằng chạm nhé!');
    }

    const tracked = tracker.update(w, h, dt, {
      trackHands: !loading,
      gesture: loading ? null : activeGesture,
    });
    lastPose = tracked.pose;

    // 1. Đồ đội đầu luôn bám đầu người xem (từ Pha 1 tới hết Pha 7)
    fx.drawHeadwear(tracked.pose, clockSec, loading, 1);

    // 2. Pha 1: vệt hạt sáng bám đầu ngón tay vuốt
    if (phaseIdx === 0) {
      if (tracked.fingerTip) fx.pushFingerTrail(tracked.fingerTip, clockSec);
      else fx.pushFingerTrail(null, clockSec);
      fx.drawFingerTrail(clockSec);
    }

    // 3. Hiệu ứng của từng pha 2..7
    const activeDur = clockSec - subSince;
    if (subState === 'active' || subState === 'shake') {
      phaseActiveSec += dt;
    }

    // Vẽ nền pha trước giữ mượt trong lúc hỏi cử chỉ pha kế tiếp
    const showEffectIdx = subState === 'ask' ? phaseIdx - 1 : phaseIdx;
    const effectClock = subState === 'ask' ? phaseActiveSec + activeDur : phaseActiveSec;

    if (showEffectIdx === 1) {
      fx.drawHangingStarsAndMoons(clockSec, effectClock);
    } else if (showEffectIdx === 2) {
      fx.drawSnowmanFlock(clockSec, effectClock);
    } else if (showEffectIdx === 3) {
      const globePos = fx.drawSnowGlobePhase(clockSec, effectClock, dt, {
        hands: tracked.hands,
        dragPos: globeDragPos,
        pose: tracked.pose,
        faceSeen: tracked.faceSeen,
        shakeIntensity: shakeTracker.intensity,
      });
      if (subState === 'shake') {
        const sampleX = globeDragPos ? globeDragPos.x / w : tracked.hands.length ? globePos.x / w : null;
        const sampleY = globeDragPos ? globeDragPos.y / h : tracked.hands.length ? globePos.y / h : null;
        const sh = shakeTracker.update(sampleX, sampleY, dt);
        if (sh.completed) {
          music.chime(82);
          subState = 'active';
          subSince = clockSec;
          $('guide').hidden = true;
          $('next').hidden = true;
        } else if (activeDur >= FALLBACK_WAIT_SEC && $('next').hidden) {
          $('next').hidden = false;
        }
      }
    } else if (showEffectIdx === 4) {
      fx.drawHeartPhase(clockSec, effectClock, dt, {
        hands: tracked.hands,
        tapPos: heartTapPos,
      });
    } else if (showEffectIdx === 6) {
      fx.drawGiftPhase(clockSec, effectClock);
    }

    // Pha 6 râu & má hồng giữ lại trên mặt khi hỏi cử chỉ Pha 7 (tắt khi hộp quà mở)
    if (beardOn && !(phaseIdx === 6 && subState === 'active')) {
      fx.drawBeardAndBlush(tracked.pose, clockSec, clockSec - beardSince);
    }

    // 4. Chuyển pha tự động sau khi ngắm ~1 giây (Pha 7 mở quà xong -> vào Cây thông!)
    if (subState === 'active' && !debugHold) {
      if (phaseIdx === 6 && activeDur >= 2.25) {
        startTreeFinale();
      } else if (phaseIdx >= 1 && phaseIdx <= 5 && activeDur >= LOOK_SEC) {
        enterPhase(phaseIdx + 1);
      }
    }

    // 5. Hiện nút "Chạm để tiếp tục" sau 8 giây nếu chưa làm được cử chỉ
    if (subState === 'ask' && !touchMode && activeDur >= FALLBACK_WAIT_SEC && $('next').hidden) {
      $('next').hidden = false;
    }

    // 6. Vẽ vòng bàn tay & bàn tay nét sáng vàng hướng dẫn (ở nửa dưới, không che mặt)
    if (tracked.hands.length && (subState === 'ask' || subState === 'choose')) {
      fx.drawPalms(tracked.hands);
    }

    const guideKind =
      subState === 'choose' && !touchMode
        ? 'swipe'
        : subState === 'ask' && !touchMode
          ? PHASES[phaseIdx].gesture
          : subState === 'shake' && !touchMode
            ? 'shake'
            : null;

    const handSize = Math.min(w * 0.44, h * 0.22, 165);
    const handX = w > h * 1.15 ? w * 0.18 : w * 0.5;
    const handY = phaseIdx === 0 ? h - 220 : h - 188;

    if (guideKind) {
      const k = (Math.max(0, activeDur - 0.5) % 2.4) / 2.4;
      const fold = fx.reduced
        ? 1
        : guideKind === 'swipe' || guideKind === 'shake'
          ? 0.5 + 0.5 * Math.sin(clockSec * 3.2)
          : eio(cl(k * 4)) * (1 - eio(cl((k - 0.8) / 0.2)));
      fx.drawGestureHand(
        guideKind,
        handX,
        Math.max(h * 0.56, handY),
        handSize,
        { gather: eio(cl(activeDur / 0.55)), fold, burst: 0, alpha: 0.96, hold: tracked.holdProgress },
        clockSec
      );
    } else if (guideBurst) {
      guideBurst.t += dt / 0.5;
      if (guideBurst.t >= 1) guideBurst = null;
      else {
        fx.drawGestureHand(
          guideBurst.kind,
          handX,
          Math.max(h * 0.56, handY),
          handSize,
          { gather: 1, fold: 1, burst: guideBurst.t, alpha: 1 },
          clockSec
        );
      }
    }
  } else if (scene === 'tree' || scene === 'end') {
    // Đồng bộ lại canvas cây ngay nếu kích thước khung hình đổi (kể cả khi trình duyệt tự co giãn sau tải ảnh)
    if (tree && (tree.w !== w || tree.h !== h)) {
      buildTreeCanvas();
      fromPose = null;
    }
    const treeT = clockSec - treeStartSec;
    const tt = fx.reduced ? tree.T.end : treeT;
    treeCanvas.style.opacity = String(eio(cl(treeT / 1.15)));

    // Camera tự tắt ngay khi trời Hồng tuyết che kín hình
    if (treeT < 0.85 && tracker.active) {
      const tracked = tracker.update(w, h, dt, { trackHands: false, gesture: null });
      fromPose = tracked.pose;
    } else {
      if (tracker.active && treeT > 1.25) tracker.stop();
      if (!fromPose) {
        fromPose = lastPose || {
          x: w * 0.5,
          y: h * 0.2,
          scale: Math.min(w, h) * 0.16,
          ex: [1, 0, 0],
          ey: [0, 1, 0],
          ez: [0, 0, 1],
        };
      }
    }

    tree?.draw(treeCtx, tt, gpu.available ? fromPose : null);
    if (gpu.available && tree) {
      fx.drawTreeOverlay(tree, treeT, fromPose, clockSec);
    }
    if (scene === 'tree' && tt >= tree.T.greet) {
      finishFinale();
    }
  }

  gpu.flushSparks();

  // Cập nhật FPS & thông số ?debug=1 / ?thongso
  if (debugMode) {
    fpsFrames++;
    fpsAccum += dt;
    if (fpsAccum >= 0.45) {
      currentFps = Math.round(fpsFrames / fpsAccum);
      fpsFrames = 0;
      fpsAccum = 0;
      $('debugToggle').textContent = `⚙ ${currentFps} FPS`;
      $('debugStats').textContent =
        `FPS: ${currentFps} | DPR: ${gpu.dpr.toFixed(2)} | Hạt: ${gpu.activeParticleCount}\n` +
        `Mặt: ${tracker.ms('face') ?? '-'}ms (${tracker.kind.face || '-'}) | Tay: ${tracker.ms('hand') ?? '-'}ms (${tracker.kind.hand || '-'}) · ${tracker.where}\n` +
        `Cảnh: ${scene} (Pha ${phaseIdx + 1}/${PHASES.length} · ${subState}) | Mũ: ${HEADWEARS[hatIndex].name} | Tên: ${name}`;
    }
  }

  requestAnimationFrame(frame);
}

new ResizeObserver(() => {
  if (tree && (scene === 'tree' || scene === 'end')) {
    buildTreeCanvas();
    fromPose = null;
  }
}).observe(stageEl);

window.addEventListener('pagehide', () => {
  if (tracker.active || scene === 'permission') switchToTouch();
  music.ctx?.suspend();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) music.ctx?.suspend();
  else music.ctx?.resume().catch(() => {});
});

requestAnimationFrame(frame);

// Tải ngầm video & nhận diện (bỏ qua nếu bật tiết kiệm dữ liệu)
function preload() {
  if (!navigator.connection?.saveData) tracker.preload();
  fx.prepare();
}
if ('requestIdleCallback' in window) requestIdleCallback(preload, { timeout: 900 });
else setTimeout(preload, 250);
